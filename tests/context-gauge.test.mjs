// Run from the repository root with: node --test
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, appendFileSync, readFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COPIES = {
  claude: join(ROOT, "claude", "plugins", "context-gauge", "hooks", "context-gauge.mjs"),
  codex: join(ROOT, "codex", "plugins", "context-gauge", "hooks", "context-gauge.mjs"),
  copilot: join(ROOT, "copilot", "plugins", "context-gauge", "com.github.copilot", "hooks", "context-gauge.mjs"),
  antigravity: join(ROOT, "antigravity", "plugins", "context-gauge", "hooks", "context-gauge.mjs"),
};

// An Antigravity transcript line for a request of `tokens` context (uncached + cached).
function antigravityTurn(tokens) {
  return JSON.stringify({
    step_index: 1,
    source: "MODEL",
    type: "PLANNER_RESPONSE",
    model: "gemini-4-neon-high",
    input_tokens: 1000,
    cache_read_tokens: tokens - 1000,
    output_tokens: 120,
  });
}

// A Copilot CLI session-state line reporting token count and window.
function copilotTurn(tokens, limit = 128_000) {
  return JSON.stringify({
    type: "session.truncation",
    data: {
      tokenLimit: limit,
      preTruncationTokensInMessages: tokens,
      postTruncationTokensInMessages: tokens,
      tokensRemovedDuringTruncation: 0,
    },
    timestamp: "2026-12-02T22:00:00.000Z",
  });
}

// A Claude Code transcript line for a request of `tokens` context.
function claudeTurn(tokens, extra = {}) {
  return JSON.stringify({
    type: "assistant",
    message: {
      model: "claude-test",
      usage: { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: tokens - 1010, output_tokens: 50 },
    },
    ...extra,
  });
}

// A Codex rollout line for a request of `tokens` context in a `window` context window.
function codexTurn(tokens, window = 258_400) {
  return JSON.stringify({
    timestamp: "2026-10-19T13:36:03.856Z",
    ordinal: 1,
    type: "event_msg",
    payload: {
      type: "token_count",
      info: {
        total_token_usage: { input_tokens: tokens * 3, total_tokens: tokens * 3 },
        last_token_usage: { input_tokens: tokens - 100, cached_input_tokens: tokens - 2000, output_tokens: 100, total_tokens: tokens },
        model_context_window: window,
      },
    },
  });
}

const temporary = [];
after(() => temporary.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function tempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  temporary.push(dir);
  return dir;
}

function setup(script) {
  const dir = tempDir("context-gauge-test-");
  const transcript = join(dir, "session.jsonl");
  writeFileSync(transcript, JSON.stringify({ type: "user", message: { content: "hello" } }) + "\n");
  const data = join(dir, "data");
  const run = (env = {}, stdin) => {
    const result = spawnSync("node", [script], {
      input: stdin ?? JSON.stringify({ session_id: "s1", transcript_path: transcript, hook_event_name: "UserPromptSubmit" }),
      env: { ...process.env, PLUGIN_DATA: "", CLAUDE_PLUGIN_DATA: data, CONTEXT_GAUGE_LEVELS: "", CONTEXT_GAUGE_NOTIFY_USER: "", ...env },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout ? JSON.parse(result.stdout) : null;
  };
  const add = (line) => appendFileSync(transcript, line + "\n");
  return { run, add };
}

test("the Claude, Codex, Copilot, and Antigravity plugins ship the same script", () => {
  const canonical = readFileSync(COPIES.claude, "utf8");
  for (const [name, file] of Object.entries(COPIES)) {
    assert.equal(readFileSync(file, "utf8"), canonical, `${name} copy of context-gauge.mjs`);
  }
});

test("the Copilot and Antigravity context-gauge manifests and hooks.json are valid", () => {
  const marketplace = JSON.parse(readFileSync(join(ROOT, ".github", "plugin", "marketplace.json"), "utf8"));
  assert.equal(marketplace.plugins.find((p) => p.name === "context-gauge").source, "./copilot/plugins/context-gauge");

  const copManifest = JSON.parse(readFileSync(join(ROOT, "copilot", "plugins", "context-gauge", "plugin.json"), "utf8"));
  assert.equal(copManifest.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  assert.equal(copManifest.name, "context-gauge");
  const copHooks = JSON.parse(readFileSync(join(ROOT, "copilot", "plugins", "context-gauge", "com.github.copilot", "hooks", "hooks.json"), "utf8"));
  assert.equal(copHooks.version, 1);
  assert.ok(copHooks.hooks.userPromptSubmitted[0].bash.includes("context-gauge.mjs"));
  assert.ok(copHooks.hooks.userPromptSubmitted[0].powershell.includes("context-gauge.mjs"));

  const agyManifest = JSON.parse(readFileSync(join(ROOT, "antigravity", "plugins", "context-gauge", "plugin.json"), "utf8"));
  assert.equal(agyManifest.name, "context-gauge");
  const agyHooks = JSON.parse(readFileSync(join(ROOT, "antigravity", "plugins", "context-gauge", "hooks.json"), "utf8"));
  assert.ok(agyHooks["context-gauge"].PreInvocation[0].command.includes("context-gauge.mjs"));
});

for (const [name, script] of Object.entries(COPIES)) {
  test(`${name}: stays silent below the first level`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(120_000));
    assert.equal(run(), null);
  });

  test(`${name}: warns once per level, for the model only by default`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(300_000));
    const first = run();
    assert.match(first.hookSpecificOutput.additionalContext, /about 300k tokens \(heavy\)/);
    assert.equal(first.hookSpecificOutput.hookEventName, "UserPromptSubmit");
    assert.equal(first.systemMessage, undefined);
    add(claudeTurn(320_000));
    assert.equal(run(), null);
    add(claudeTurn(450_000));
    assert.match(run().hookSpecificOutput.additionalContext, /about 450k tokens \(very heavy\)/);
    add(claudeTurn(460_000));
    assert.equal(run(), null);
  });

  test(`${name}: shows a notice to the user when asked to`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(260_000));
    assert.match(run({ CONTEXT_GAUGE_NOTIFY_USER: "1" }).systemMessage, /^Context: about 260k tokens \(heavy\)/);
  });

  test(`${name}: warns again after a compaction brings the context back down`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(300_000));
    assert.ok(run());
    add(JSON.stringify({ type: "system", subtype: "compact_boundary" }));
    assert.equal(run(), null);
    add(claudeTurn(90_000));
    assert.equal(run(), null);
    add(claudeTurn(280_000));
    assert.ok(run());
  });

  test(`${name}: does not repeat a warning for a small dip around a threshold`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(255_000));
    assert.ok(run());
    add(claudeTurn(240_000));
    assert.equal(run(), null);
    add(claudeTurn(270_000));
    assert.equal(run(), null);
  });

  test(`${name}: ignores sub-agent and synthetic entries`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(100_000));
    add(claudeTurn(700_000, { isSidechain: true }));
    add(JSON.stringify({ type: "assistant", message: { model: "<synthetic>", usage: { input_tokens: 900_000 } } }));
    assert.equal(run(), null);
  });

  test(`${name}: reads Codex rollouts and warns at a share of a small window`, () => {
    const { run, add } = setup(script);
    add(codexTurn(140_000));
    assert.equal(run(), null);
    add(codexTurn(160_000));
    assert.match(run().hookSpecificOutput.additionalContext, /about 160k tokens, 61% of the window \(heavy\)/);
    add(codexTurn(210_000));
    assert.match(run().hookSpecificOutput.additionalContext, /81% of the window \(very heavy\)/);
  });

  test(`${name}: treats a Codex compaction as a boundary`, () => {
    const { run, add } = setup(script);
    add(codexTurn(170_000));
    assert.ok(run());
    add(JSON.stringify({ timestamp: "2026-10-19T14:00:00.000Z", ordinal: 2, type: "compacted", payload: {} }));
    assert.equal(run(), null);
    add(codexTurn(40_000));
    assert.equal(run(), null);
    add(codexTurn(165_000));
    assert.ok(run());
  });

  test(`${name}: uses absolute levels for a large Codex window`, () => {
    const { run, add } = setup(script);
    add(codexTurn(300_000, 1_000_000));
    assert.match(run().hookSpecificOutput.additionalContext, /about 300k tokens, 30% of the window \(heavy\)/);
  });

  test(`${name}: honours custom levels, absolute or relative`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(150_000));
    assert.ok(run({ CONTEXT_GAUGE_LEVELS: "100000, 200000" }));
    const codex = setup(script);
    codex.add(codexTurn(110_000));
    assert.ok(codex.run({ CONTEXT_GAUGE_LEVELS: "40%" }));
  });

  test(`${name}: finds the last usage behind a very large line`, () => {
    const { run, add } = setup(script);
    add(claudeTurn(300_000));
    add(JSON.stringify({ type: "user", message: { content: "x".repeat(6 * 1024 * 1024) } }));
    assert.ok(run());
  });

  test(`${name}: keeps its state in PLUGIN_DATA when the tool provides it`, () => {
    const { run, add } = setup(script);
    const data = tempDir("context-gauge-data-");
    add(claudeTurn(300_000));
    assert.ok(run({ PLUGIN_DATA: data }));
    assert.deepEqual(JSON.parse(readFileSync(join(data, "s1.json"), "utf8")), { level: 1 });
  });

  test(`${name}: never fails on bad input`, () => {
    const { run } = setup(script);
    assert.equal(run({}, "not json"), null);
    assert.equal(run({}, JSON.stringify({ session_id: "s2", transcript_path: "/does/not/exist.jsonl" })), null);
    assert.equal(run({}, ""), null);
  });
}

test("antigravity: reads PLANNER_RESPONSE tokens, resets on CHECKPOINT, and outputs injectSteps or {}", () => {
  const dir = tempDir("context-gauge-agy-");
  const transcript = join(dir, "transcript.jsonl");
  const data = join(dir, "data");
  writeFileSync(transcript, antigravityTurn(120_000) + "\n");
  const payload = JSON.stringify({
    conversationId: "conv-agy-1",
    transcriptPath: transcript,
    hookEventName: "PreInvocation",
    workspacePaths: [ROOT],
  });
  const invoke = (env = {}) => {
    const res = spawnSync("node", [COPIES.antigravity], {
      input: payload,
      env: { ...process.env, PLUGIN_DATA: data, CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "", CONTEXT_GAUGE_NOTIFY_USER: "", ...env },
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
    return JSON.parse(res.stdout);
  };

  // Below threshold -> empty JSON object (required by Antigravity hook contract).
  assert.deepEqual(invoke(), {});

  // Crosses level 1 -> injectSteps with systemMessage + optional user_markdown.
  appendFileSync(transcript, antigravityTurn(280_000) + "\n");
  const warned = invoke({ CONTEXT_GAUGE_NOTIFY_USER: "1" });
  assert.equal(warned.injectSteps.length, 2);
  assert.match(warned.injectSteps[0].systemMessage.systemMessage, /about 280k tokens \(heavy\)/);
  assert.match(warned.injectSteps[1].systemMessage.metadata.user_markdown, /^Context: about 280k tokens \(heavy\)/);

  // Deduplicated on subsequent PreInvocation at same level.
  assert.deepEqual(invoke(), {});

  // CHECKPOINT acts as a compaction boundary; after dropping and climbing again, warns again.
  appendFileSync(transcript, JSON.stringify({ step_index: 5, source: "SYSTEM", type: "CHECKPOINT", content: "summary" }) + "\n");
  assert.deepEqual(invoke(), {});
  appendFileSync(transcript, antigravityTurn(40_000) + "\n");
  assert.deepEqual(invoke(), {});
  appendFileSync(transcript, antigravityTurn(270_000) + "\n");
  const warnedAgain = invoke();
  assert.match(warnedAgain.injectSteps[0].systemMessage.systemMessage, /about 270k tokens \(heavy\)/);
  assert.match(warnedAgain.injectSteps[0].systemMessage.systemMessage, /continues immediately/);
  assert.match(warnedAgain.injectSteps[0].systemMessage.systemMessage, /conversations skill/);
});

test("infers 200k window on legacy Claude 4 models or CLAUDE_CODE_DISABLE_1M_CONTEXT=1, and tailors harness guidance", () => {
  // 1. Legacy 200k Claude model warns at 60% (120k) instead of waiting for 250k.
  const dir = tempDir("context-gauge-200k-");
  const legacyTranscript = join(dir, "legacy.jsonl");
  writeFileSync(
    legacyTranscript,
    JSON.stringify({
      type: "assistant",
      message: { model: "claude-haiku-4-5-20251001", usage: { input_tokens: 1000, cache_read_input_tokens: 129_000 } },
    }) + "\n",
  );
  const resLegacy = spawnSync("node", [COPIES.claude], {
    input: JSON.stringify({ session_id: "s-legacy", transcript_path: legacyTranscript, hook_event_name: "UserPromptSubmit" }),
    env: { ...process.env, PLUGIN_DATA: join(dir, "d1"), CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "", CLAUDE_CODE_DISABLE_1M_CONTEXT: "" },
    encoding: "utf8",
  });
  assert.equal(resLegacy.status, 0, resLegacy.stderr);
  const legacyOut = JSON.parse(resLegacy.stdout);
  assert.match(legacyOut.hookSpecificOutput.additionalContext, /about 130k tokens, 65% of the window \(heavy\)/);
  assert.match(legacyOut.hookSpecificOutput.additionalContext, /\/compact <focus>/);
  assert.match(legacyOut.hookSpecificOutput.additionalContext, /\/clear/);

  // 2. CLAUDE_CODE_DISABLE_1M_CONTEXT=1 switches a 1M model (claude-opus-5-5) to 200k thresholds.
  const disabled1m = join(dir, "disabled1m.jsonl");
  writeFileSync(
    disabled1m,
    JSON.stringify({
      type: "assistant",
      message: { model: "claude-opus-5-5", usage: { input_tokens: 1000, cache_read_input_tokens: 129_000 } },
    }) + "\n",
  );
  const resDefault = spawnSync("node", [COPIES.claude], {
    input: JSON.stringify({ session_id: "s-1m-on", transcript_path: disabled1m, hook_event_name: "UserPromptSubmit" }),
    env: { ...process.env, PLUGIN_DATA: join(dir, "d2"), CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "", CLAUDE_CODE_DISABLE_1M_CONTEXT: "" },
    encoding: "utf8",
  });
  assert.equal(resDefault.stdout, "");

  const resDisabled = spawnSync("node", [COPIES.claude], {
    input: JSON.stringify({ session_id: "s-1m-off", transcript_path: disabled1m, hook_event_name: "UserPromptSubmit" }),
    env: { ...process.env, PLUGIN_DATA: join(dir, "d3"), CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "", CLAUDE_CODE_DISABLE_1M_CONTEXT: "1" },
    encoding: "utf8",
  });
  assert.match(JSON.parse(resDisabled.stdout).hookSpecificOutput.additionalContext, /65% of the window \(heavy\)/);

  // 3. Codex guidance specifies bare /compact and /new.
  const codexTranscript = join(dir, "codex.jsonl");
  writeFileSync(codexTranscript, codexTurn(170_000, 272_000) + "\n");
  const resCodex = spawnSync("node", [COPIES.codex], {
    input: JSON.stringify({ session_id: "s-codex-msg", transcript_path: codexTranscript, hook_event_name: "UserPromptSubmit" }),
    env: { ...process.env, PLUGIN_DATA: join(dir, "d4"), CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "" },
    encoding: "utf8",
  });
  const codexCtx = JSON.parse(resCodex.stdout).hookSpecificOutput.additionalContext;
  assert.match(codexCtx, /bare \/compact command with no arguments/);
  assert.match(codexCtx, /via \/new/);
});

test("copilot: reads session.truncation tokens and outputs camelCase additionalContext for CLI", () => {
  const dir = tempDir("context-gauge-cop-");
  const transcript = join(dir, "session.jsonl");
  const data = join(dir, "data");
  writeFileSync(transcript, copilotTurn(50_000, 128_000) + "\n");
  const invoke = (payload, env = {}) => {
    const res = spawnSync("node", [COPIES.copilot], {
      input: JSON.stringify(payload),
      env: { ...process.env, PLUGIN_DATA: data, CLAUDE_PLUGIN_DATA: "", CONTEXT_GAUGE_LEVELS: "", CONTEXT_GAUGE_NOTIFY_USER: "", ...env },
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
    return res.stdout ? JSON.parse(res.stdout) : null;
  };

  assert.equal(invoke({ sessionId: "cop-1", transcriptPath: transcript, timestamp: Date.now() }), null);

  // 80k / 128k = 62% >= 60% small-window threshold.
  appendFileSync(transcript, copilotTurn(80_000, 128_000) + "\n");
  const out = invoke({ sessionId: "cop-1", transcriptPath: transcript, timestamp: Date.now() });
  assert.equal(out.hookSpecificOutput, undefined);
  assert.match(out.additionalContext, /about 80k tokens, 62% of the window \(heavy\)/);
});
