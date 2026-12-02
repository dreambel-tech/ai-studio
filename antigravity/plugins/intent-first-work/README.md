# intent-first-work for Antigravity

A native Antigravity plugin that pairs the [`intent-first-work`](../../../skills/intent-first-work/)
skill with a silent-by-default, event-driven lifecycle hook. It ships the exact same hook script and
skill as the [Claude Code](../../../claude/plugins/intent-first-work/),
[Codex](../../../codex/plugins/intent-first-work/), and
[GitHub Copilot](../../../copilot/plugins/intent-first-work/) plugins.

## What it does

- **0 tokens at `SessionStart`:** no permanent instruction tax on clear, routine tasks.
- **`PreInvocation`:** deduplicates once per user turn (`lastUserInput` + step count), so mid-turn
  tool-result invocations exit immediately with `{}`. On clear follow-ups, routine commands, pure
  questions, and clean specs, stays silent. On ambiguous, structural, sweeping ("all fields",
  "real-time"), or symptom-only prompts, injects a concise `systemMessage` nudge calibrated to the
  active model and effort level (e.g. `gemini-4-hydrogen` / `flash` / `-low` → `guided`;
  `gemini-4-neon` → `standard`; `gemini-4-neon-high` / `gemini-4-carbon` → `minimal`; override via
  `INTENT_FIRST_PROFILE=guided|standard|minimal|off`).
- **`PreToolUse` + `PostInvocation`:** `PreToolUse` is matched strictly to edit/write tools
  (`edit_file`, `write_file`, `write_to_file`, `replace_file_content`, `multi_replace_file_content`)
  and always returns `{"decision": "allow"}` (never blocks). Because Antigravity's `PreToolUse`
  contract does not accept injected context directly, unread local decisions, scoped
  `AGENTS.md`/`GEMINI.md`/`CLAUDE.md` files, shared blast-radius warnings, external consumers, tests,
  and recent git history are queued in `PLUGIN_DATA` and immediately injected by `PostInvocation`
  via `injectSteps` right after the edit tool completes — before the agent moves on or finishes its
  turn. Deduplicates once per file per session and resets after Antigravity `CHECKPOINT` compaction.

Because Antigravity installs a plugin as a self-contained directory, this plugin bundles its own
identical copies of the skill and hook; the test suite enforces parity.

## Install

Copy or install the plugin folder into your Antigravity plugins directory (`~/.gemini/config/plugins/`
globally, or `.agents/plugins/` for a single workspace):

```bash
agy plugin install ./antigravity/plugins/intent-first-work
```

Or copy directly:

```bash
cp -r antigravity/plugins/intent-first-work ~/.gemini/config/plugins/
```

Requirement: `node` and `git` on your `PATH`.

**When this plugin is active, do not also copy `instructions/intent-first-work.md` into `GEMINI.md`
or `AGENTS.md`.**

## Settings

| Variable | Default | Effect |
| --- | --- | --- |
| `INTENT_FIRST_PROFILE` | auto | Force `guided`, `standard`, `minimal`, or `off`. |
| `INTENT_FIRST_LOG` | unset | `1` appends metadata-only telemetry (never prompts or paths) to `$PLUGIN_DATA/telemetry.jsonl`. |

## Tests

```bash
node --test
```

Run from the repository root.
