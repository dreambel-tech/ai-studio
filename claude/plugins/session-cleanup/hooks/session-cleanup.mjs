#!/usr/bin/env node
// session-cleanup: a SessionStart hook that gives the session what it needs to clean
// up after its work: the path of its own history, the command that lists what it left,
// and a warning when the disk is nearly full. It never blocks and never deletes
// anything. The same file ships in claude/plugins/session-cleanup,
// codex/plugins/session-cleanup, copilot/plugins/session-cleanup, and
// antigravity/plugins/session-cleanup; keep all copies identical (the tests check it).
// See ../README.md.

import { existsSync, readFileSync, statfsSync } from "node:fs";
import { dirname, join, parse as parsePath, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GB = 1024 ** 3;
// Launch configurations that may point into worktrees.
const CONFIGS = [join(".claude", "launch.json"), join(".vscode", "launch.json")];

export function lowDisk(free, minGb = Number(process.env.SESSION_CLEANUP_MIN_FREE_GB || 20)) {
  return free < minGb * GB;
}

function quote(path) {
  return `"${path}"`;
}

export function detectDialect(input) {
  if (!input || typeof input !== "object") return "standard";
  const hasStandardEvent = typeof input.hook_event_name === "string" && input.hook_event_name.length > 0;
  if (
    !hasStandardEvent &&
    (typeof input.conversationId === "string" ||
      Array.isArray(input.workspacePaths) ||
      typeof input.artifactDirectoryPath === "string" ||
      input.hookEventName === "SessionStart")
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

export function message({ transcript, cwd, script, disk, claude, dialect = "standard" }) {
  const configs = cwd ? CONFIGS.map((file) => join(cwd, file)).filter((file) => existsSync(file)) : [];
  const command = ["node", quote(script), "scan", ...(transcript ? ["--history", quote(transcript)] : []), ...configs.flatMap((file) => ["--config", quote(file)])].join(" ");
  const lines = [
    "Session cleanup: at the end of each sound unit of work (validated, merged, or abandoned on purpose), list what this session left on the computer and ask the user what to remove, before removing anything.",
    `To list it, with sizes: ${command}`,
    "Add --claim <path> for what this history cannot show, such as files a script created on its own. Show the user a short list with sizes and the total, in their language, and remove only what they pick, with the remove command the scan prints. The session-cleanup skill, if available, describes the whole routine.",
  ];
  if (claude) {
    lines.push("Worktrees in .claude/worktrees belong to Claude app sessions: offer to remove one only if its session is archived or the user confirms its work is done; the app's storage report shows which session each one belongs to.");
  }
  if (disk && lowDisk(disk.free)) {
    lines.push(`Free space is low: ${(disk.free / GB).toFixed(1)} GB of ${Math.round(disk.total / GB)} GB on ${disk.root}. Do not interrupt the current task; at the next natural break, offer an audit (the same scan with --audit), which also lists older leftovers.`);
  }
  const text = lines.join("\n");
  if (dialect === "antigravity") {
    return { injectSteps: [{ systemMessage: { systemMessage: text } }] };
  }
  if (dialect === "copilot") {
    return { additionalContext: text };
  }
  return { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } };
}

function diskOf(path) {
  try {
    const root = parsePath(resolve(path)).root;
    const fs = statfsSync(root);
    return { root, free: fs.bavail * fs.bsize, total: fs.blocks * fs.bsize };
  } catch {
    return null;
  }
}

function resolveScript() {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, "..", "scripts", "leftovers.mjs"),
    join(here, "..", "..", "scripts", "leftovers.mjs"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return resolve(candidate);
  }
  return resolve(candidates[0]);
}

function main() {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8")) || {};
  } catch {}
  const dialect = detectDialect(input);
  const cwd =
    typeof input.cwd === "string" && input.cwd
      ? input.cwd
      : Array.isArray(input.workspacePaths) && typeof input.workspacePaths[0] === "string"
        ? input.workspacePaths[0]
        : process.cwd();
  // At startup the history file may not exist yet; it will when the session scans.
  const rawTranscript =
    typeof input.transcript_path === "string" && input.transcript_path
      ? input.transcript_path
      : typeof input.transcriptPath === "string" && input.transcriptPath
        ? input.transcriptPath
        : null;
  const transcript = rawTranscript ? resolve(rawTranscript) : null;
  const script = resolveScript();
  const output = message({
    transcript,
    cwd,
    script,
    disk: diskOf(cwd),
    claude: Boolean(process.env.CLAUDE_PLUGIN_ROOT),
    dialect,
  });
  process.stdout.write(JSON.stringify(output));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch {
    // Never block or fail a session.
  }
}
