#!/usr/bin/env node
// context-gauge: a UserPromptSubmit / PreInvocation hook that tells the session, once per level,
// when its context has grown heavy. It never blocks and prints nothing below the first level
// (or {} on Antigravity PreInvocation). It reads Claude Code transcripts, Codex rollouts,
// GitHub Copilot session logs, and Antigravity transcripts alike, so the same file ships in
// claude/plugins/context-gauge, codex/plugins/context-gauge, copilot/plugins/context-gauge,
// and antigravity/plugins/context-gauge; keep all copies identical (the tests check it).
// See ../README.md.

import { openSync, readSync, fstatSync, closeSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

// Absolute levels suit large windows; small windows warn at a share of the window instead.
const LARGE_WINDOW_LEVELS = ["250000", "400000", "600000"];
const SMALL_WINDOW_LEVELS = ["60%", "80%"];
const SMALL_WINDOW = 500_000;
const LEGACY_200K_CLAUDE_RE = /^claude-(?:3(?:[.-]|$)|(?:haiku|sonnet|opus)-4(?:[.-]|$))/i;
const EXPLICIT_1M_RE = /(?:\[1m\]|[-_]1m\b)/i;
const FIRST_CHUNK = 4 * 1024 * 1024;
const MAX_CHUNK = 32 * 1024 * 1024;

// Infers a 200k window when a transcript omits context_window size:
// - Claude Code with CLAUDE_CODE_DISABLE_1M_CONTEXT=1
// - legacy 200k Claude 3 / 4 models (unless explicitly 1M)
// Current 1M models (Claude 5+, Gemini 3/4) and unknown models return null (large-window absolute levels).
export function inferWindow(model, env = process.env) {
  if (env && env.CLAUDE_CODE_DISABLE_1M_CONTEXT === "1") return 200_000;
  const m = String(model || "").trim();
  if (!m) return null;
  if (EXPLICIT_1M_RE.test(m)) return null;
  if (LEGACY_200K_CLAUDE_RE.test(m)) return 200_000;
  return null;
}

export function thresholds(window, raw = process.env.CONTEXT_GAUGE_LEVELS) {
  let specs = raw ? raw.split(",").map((value) => value.trim()).filter(Boolean) : null;
  if (!specs || !specs.length) specs = window && window < SMALL_WINDOW ? SMALL_WINDOW_LEVELS : LARGE_WINDOW_LEVELS;
  const values = specs
    .map((spec) => (spec.endsWith("%") ? (window ? (Number(spec.slice(0, -1)) / 100) * window : NaN) : Number(spec)))
    .filter((n) => Number.isFinite(n) && n > 0);
  return values.sort((a, b) => a - b);
}

function readTail(path, bytes) {
  const fd = openSync(path, "r");
  try {
    const size = fstatSync(fd).size;
    const start = Math.max(0, size - bytes);
    const buffer = Buffer.alloc(size - start);
    readSync(fd, buffer, 0, buffer.length, start);
    return { text: buffer.toString("utf8"), complete: start === 0 };
  } finally {
    closeSync(fd);
  }
}

function parse(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

export function detectDialect(input) {
  if (!input || typeof input !== "object") return "standard";
  const hasStandardEvent = typeof input.hook_event_name === "string" && input.hook_event_name.length > 0;
  if (
    !hasStandardEvent &&
    (typeof input.conversationId === "string" ||
      input.hookEventName === "PreInvocation" ||
      Array.isArray(input.workspacePaths) ||
      typeof input.artifactDirectoryPath === "string")
  ) {
    return "antigravity";
  }
  if (
    !hasStandardEvent &&
    (typeof input.sessionId === "string" ||
      typeof input.transcriptPath === "string" ||
      input.timestamp !== undefined)
  ) {
    return "copilot";
  }
  return "standard";
}

// One transcript line to { tokens, window, source }, null to keep looking, or "boundary" after a compaction.
function readLine(line) {
  // Claude Code: input + cache writes + cache reads of the last main-thread request.
  if (line.includes('"compact_boundary"') || line.includes('"isCompactSummary":true')) return "boundary";
  if (line.includes('"usage"') && line.includes('"assistant"')) {
    const entry = parse(line);
    if (!entry || entry.type !== "assistant" || entry.isSidechain) return null;
    const usage = entry.message && entry.message.usage;
    if (!usage || entry.message.model === "<synthetic>") return null;
    const tokens = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0);
    return { tokens, window: inferWindow(entry.message.model), source: "claude" };
  }
  // Codex: the last request's token count and the model's context window.
  if (line.includes('"token_count"')) {
    const entry = parse(line);
    const info = entry && entry.payload && entry.payload.type === "token_count" && entry.payload.info;
    const last = info && info.last_token_usage;
    if (!last) return null;
    return { tokens: last.total_tokens || last.input_tokens || 0, window: info.model_context_window || null, source: "codex" };
  }
  if (line.startsWith('{"timestamp"') && line.includes('"type":"compacted"')) return "boundary";
  // Antigravity: CHECKPOINT resets the window; PLANNER_RESPONSE records input + cache_read tokens.
  if (line.includes('"CHECKPOINT"')) {
    const entry = parse(line);
    if (entry && entry.type === "CHECKPOINT") return "boundary";
  }
  if (line.includes('"PLANNER_RESPONSE"') && line.includes('"input_tokens"')) {
    const entry = parse(line);
    if (!entry || entry.type !== "PLANNER_RESPONSE") return null;
    const tokens = (entry.input_tokens || 0) + (entry.cache_read_tokens || 0);
    if (tokens > 0) return { tokens, window: inferWindow(entry.model, {}), source: "antigravity" };
  }
  // GitHub Copilot: session.truncation reports current tokens and tokenLimit.
  if (line.includes('"session.compaction"')) {
    const entry = parse(line);
    if (entry && entry.type === "session.compaction") return "boundary";
  }
  if (line.includes('"session.truncation"')) {
    const entry = parse(line);
    const data = entry && entry.type === "session.truncation" && entry.data;
    if (!data || typeof data !== "object") return null;
    const tokens = data.postTruncationTokensInMessages ?? data.preTruncationTokensInMessages;
    if (Number.isFinite(tokens) && tokens > 0) {
      return { tokens, window: Number.isFinite(data.tokenLimit) && data.tokenLimit > 0 ? data.tokenLimit : null, source: "copilot" };
    }
  }
  return null;
}

// Size of the session's context at its last request, or null when unknown,
// including right after a compaction.
export function lastContext(transcriptPath) {
  for (let bytes = FIRST_CHUNK; bytes <= MAX_CHUNK; bytes *= 2) {
    const { text, complete } = readTail(transcriptPath, bytes);
    const lines = text.split("\n");
    if (!complete) lines.shift(); // first line is probably cut
    for (let i = lines.length - 1; i >= 0; i--) {
      if (!lines[i]) continue;
      const found = readLine(lines[i]);
      if (found === "boundary") return null;
      if (found) return found;
    }
    if (complete) return null;
  }
  return null;
}

export function levelOf(tokens, levels) {
  let level = 0;
  for (const threshold of levels) if (tokens >= threshold) level++;
  return level;
}

function stateFile(sessionId) {
  const dir = process.env.PLUGIN_DATA || process.env.CLAUDE_PLUGIN_DATA || join(tmpdir(), "context-gauge");
  mkdirSync(dir, { recursive: true });
  return join(dir, `${String(sessionId).replace(/[^\w.-]/g, "_")}.json`);
}

function readWarnedLevel(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8")).level || 0;
  } catch {
    return 0;
  }
}

function moveGuidance(dialect, source) {
  const host = dialect === "antigravity" || source === "antigravity"
    ? "antigravity"
    : source === "codex"
      ? "codex"
      : source === "claude" || process.env.CLAUDE_PLUGIN_ROOT
        ? "claude"
        : "generic";

  if (host === "antigravity") {
    return (
      "compacting here if the same task or thread continues (only the user can run /compact, so give it ready to copy on " +
      "one line: when a next step is already decided, write /compact <next step in full words> so it compacts and " +
      "continues immediately without needing a separate 'continue' message; otherwise give bare /compact), or a fresh " +
      "session from a relay brief if the topic changes or the session was already compacted twice (in Antigravity, offer " +
      "to start the fresh conversation directly in this project with the relay brief via the conversations skill and link it). "
    );
  }
  if (host === "codex") {
    return (
      "compacting here if the same task or thread continues (only the user can run the bare /compact command with no " +
      "arguments, so give /compact on one line; compacting does not resume the work, so say once that a short message " +
      "such as 'continue' picks it up), or a fresh session via /new and a relay brief if the topic changes or the session " +
      "was already compacted twice. "
    );
  }
  if (host === "claude") {
    return (
      "compacting here if the same task or thread continues (only the user can run /compact, so give it ready to copy on " +
      "one line with one clear focus sentence in full words naming where the work stands and the next step already " +
      "decided, e.g. /compact <focus>, or bare /compact if no next step is agreed; compacting does not resume the work, " +
      "so say once that a short message such as 'continue' picks it up), or a fresh session via /clear and a relay brief " +
      "if the topic changes or the session was already compacted twice. "
    );
  }
  return (
    "compacting here if the same task or thread continues (only the user can run the compaction command, so give it " +
    "ready to copy on one line; if it takes instructions for the summary, add one clear line in full words naming where " +
    "the work stands and the next step the user already decided, otherwise give the bare command; compacting does not " +
    "resume the work, so say once that a short message such as 'continue' picks it up), or a fresh session from a relay " +
    "brief if the topic changes or the session was already compacted twice. "
  );
}

export function message({ tokens, window, source }, level, notifyUser, dialect = "standard") {
  const size = `about ${Math.round(tokens / 1000)}k tokens` + (window ? `, ${Math.floor((tokens / window) * 100)}% of the window` : "");
  const name = level === 1 ? "heavy" : "very heavy";
  const notice = `Context: ${size} (${name}). Compacting or a fresh session would cost much less per step.`;
  const context =
    `Context gauge: this session's context is ${size} (${name}). ` +
    "Every step now re-reads all of it. Do not interrupt the current task for this. " +
    "At the next natural break (a batch delivered, a pull request opened, a report sent), offer one move, once: " +
    moveGuidance(dialect, source) +
    "Put the offer in the agent tool's next-step box or suggestion buttons if it has them and add nothing to your text; " +
    "otherwise put it on the last line of your report after a blank line, in a sentence or two in the user's language " +
    "besides the command. No heading, no bold, no explanation of this note. The session-relay skill, if available, " +
    "describes the choice and the brief. If the user prefers to continue as is, continue.";
  if (dialect === "antigravity") {
    const injectSteps = [{ systemMessage: { systemMessage: context } }];
    if (notifyUser) injectSteps.push({ systemMessage: { systemMessage: "", metadata: { user_markdown: notice } } });
    return { injectSteps };
  }
  if (dialect === "copilot") {
    const output = { additionalContext: context };
    if (notifyUser) output.systemMessage = notice;
    return output;
  }
  const output = { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: context } };
  if (notifyUser) output.systemMessage = notice;
  return output;
}

function main() {
  const input = parse(readFileSync(0, "utf8"));
  if (!input) return;
  const dialect = detectDialect(input);
  const silent = () => {
    if (dialect === "antigravity") process.stdout.write("{}");
  };

  const sessionId = input.session_id || input.sessionId || input.conversationId;
  const transcriptPath = input.transcript_path || input.transcriptPath;
  if (!transcriptPath || !sessionId) return silent();

  let context;
  try {
    context = lastContext(transcriptPath);
  } catch {
    return silent();
  }
  if (!context) return silent();

  const levels = thresholds(context.window);
  const level = levelOf(context.tokens, levels);
  const file = stateFile(sessionId);
  const warned = readWarnedLevel(file);

  // After a compaction, lower the mark so the next climb warns again. The 25% margin
  // keeps small dips around a threshold from repeating the same warning.
  const released = levelOf(context.tokens * 1.25, levels);
  if (released < warned) writeFileSync(file, JSON.stringify({ level: released }));
  if (level === 0 || level <= warned) return silent();

  writeFileSync(file, JSON.stringify({ level }));
  process.stdout.write(JSON.stringify(message(context, level, process.env.CONTEXT_GAUGE_NOTIFY_USER === "1", dialect)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch {
    // Never block or fail a session.
  }
}
