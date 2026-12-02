// Run from the repository root with: node --test
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const plugin = (tool) => join(ROOT, tool, "plugins", "session-cleanup");
const HOOKS = {
  claude: join(plugin("claude"), "hooks", "session-cleanup.mjs"),
  codex: join(plugin("codex"), "hooks", "session-cleanup.mjs"),
  copilot: join(plugin("copilot"), "com.github.copilot", "hooks", "session-cleanup.mjs"),
  antigravity: join(plugin("antigravity"), "hooks", "session-cleanup.mjs"),
};
const SKILL_SCRIPT = join(ROOT, "skills", "session-cleanup", "scripts", "leftovers.mjs");

const temporary = [];
after(() => temporary.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function project() {
  const dir = mkdtempSync(join(tmpdir(), "session-cleanup-hook-"));
  temporary.push(dir);
  return dir;
}

function run(hook, input, env = {}) {
  const result = spawnSync(process.execPath, [hook], {
    input: typeof input === "string" ? input : JSON.stringify(input),
    env: { ...process.env, CLAUDE_PLUGIN_ROOT: "", SESSION_CLEANUP_MIN_FREE_GB: "0", ...env },
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : null;
}

const context = (output) => output.hookSpecificOutput.additionalContext;

test("the Claude, Codex, Copilot, and Antigravity plugins ship the same hook, and the same script as the skill", () => {
  const canonicalHook = readFileSync(HOOKS.claude, "utf8");
  const canonicalScript = readFileSync(SKILL_SCRIPT, "utf8");
  for (const [tool, hook] of Object.entries(HOOKS)) {
    assert.equal(readFileSync(hook, "utf8"), canonicalHook, `${tool} copy of session-cleanup.mjs`);
    assert.equal(readFileSync(join(plugin(tool), "scripts", "leftovers.mjs"), "utf8"), canonicalScript, `${tool} copy of leftovers.mjs`);
  }
});

test("the Copilot and Antigravity session-cleanup manifests and hooks.json are valid", () => {
  const marketplace = JSON.parse(readFileSync(join(ROOT, ".github", "plugin", "marketplace.json"), "utf8"));
  assert.equal(marketplace.plugins.find((p) => p.name === "session-cleanup").source, "./copilot/plugins/session-cleanup");

  const copManifest = JSON.parse(readFileSync(join(plugin("copilot"), "plugin.json"), "utf8"));
  assert.equal(copManifest.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  assert.equal(copManifest.name, "session-cleanup");
  const copHooks = JSON.parse(readFileSync(join(plugin("copilot"), "com.github.copilot", "hooks", "hooks.json"), "utf8"));
  assert.equal(copHooks.version, 1);
  assert.ok(copHooks.hooks.sessionStart[0].bash.includes("session-cleanup.mjs"));
  assert.ok(copHooks.hooks.sessionStart[0].powershell.includes("session-cleanup.mjs"));

  const agyManifest = JSON.parse(readFileSync(join(plugin("antigravity"), "plugin.json"), "utf8"));
  assert.equal(agyManifest.name, "session-cleanup");
  const agyHooks = JSON.parse(readFileSync(join(plugin("antigravity"), "hooks.json"), "utf8"));
  assert.ok(agyHooks["session-cleanup"].SessionStart[0].command.includes("session-cleanup.mjs"));
});

for (const [tool, hook] of Object.entries(HOOKS)) {
  test(`${tool}: gives the scan command with the session's history`, () => {
    const cwd = project();
    const transcript = join(cwd, "session.jsonl");
    const output = run(hook, { session_id: "s1", transcript_path: transcript, cwd, hook_event_name: "SessionStart", source: "startup" });
    assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
    const script = join(plugin(tool), "scripts", "leftovers.mjs");
    assert.ok(context(output).includes(`node "${script}" scan --history "${transcript}"`), context(output));
    assert.match(context(output), /ask the user what to remove, before removing anything/);
    assert.doesNotMatch(context(output), /Free space is low/);
    assert.doesNotMatch(context(output), /Claude app sessions/);
  });

  test(`${tool}: adds the launch configurations of the project`, () => {
    const cwd = project();
    mkdirSync(join(cwd, ".claude"));
    writeFileSync(join(cwd, ".claude", "launch.json"), "{}");
    const output = run(hook, { transcript_path: join(cwd, "s.jsonl"), cwd });
    assert.ok(context(output).includes(`--config "${join(cwd, ".claude", "launch.json")}"`), context(output));
  });

  test(`${tool}: warns when the disk is nearly full`, () => {
    const output = run(hook, { transcript_path: "s.jsonl", cwd: project() }, { SESSION_CLEANUP_MIN_FREE_GB: "100000000" });
    assert.match(context(output), /Free space is low: [\d.]+ GB of \d+ GB/);
  });

  test(`${tool}: never fails, even on bad input`, () => {
    const output = run(hook, "not json");
    assert.match(context(output), /scan/);
    assert.doesNotMatch(context(output), /--history/);
  });
}

test("in Claude Code, the note says that app worktrees belong to sessions", () => {
  const output = run(HOOKS.claude, { transcript_path: "s.jsonl", cwd: project() }, { CLAUDE_PLUGIN_ROOT: plugin("claude") });
  assert.match(context(output), /Worktrees in \.claude\/worktrees belong to Claude app sessions/);
});

test("copilot CLI camelCase SessionStart returns top-level additionalContext and resolves ../../scripts/leftovers.mjs", () => {
  const cwd = project();
  const transcript = join(cwd, "copilot.jsonl");
  const output = run(HOOKS.copilot, { sessionId: "cop-s1", timestamp: Date.now(), cwd, transcriptPath: transcript });
  assert.equal(output.hookSpecificOutput, undefined);
  const script = join(plugin("copilot"), "scripts", "leftovers.mjs");
  assert.ok(output.additionalContext.includes(`node "${script}" scan --history "${transcript}"`), output.additionalContext);
});

test("antigravity SessionStart returns injectSteps and reads workspacePaths + transcriptPath", () => {
  const cwd = project();
  const transcript = join(cwd, "transcript.jsonl");
  const output = run(HOOKS.antigravity, {
    conversationId: "conv-1",
    workspacePaths: [cwd],
    transcriptPath: transcript,
    hookEventName: "SessionStart",
  });
  const text = output.injectSteps[0].systemMessage.systemMessage;
  const script = join(plugin("antigravity"), "scripts", "leftovers.mjs");
  assert.ok(text.includes(`node "${script}" scan --history "${transcript}"`), text);
});
