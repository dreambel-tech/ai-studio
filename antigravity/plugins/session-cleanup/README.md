# session-cleanup for Antigravity

A native Antigravity plugin that gives each session what it needs to clean up after its own work:
the path of its transcript and the command that lists what it left on the computer, with sizes. It
ships the exact same hook and `leftovers.mjs` script as the
[Claude Code](../../../claude/plugins/session-cleanup/),
[Codex](../../../codex/plugins/session-cleanup/), and
[GitHub Copilot](../../../copilot/plugins/session-cleanup/) plugins.

## What it does

When a session starts, a `SessionStart` hook injects a short `systemMessage` via `injectSteps`: the
scan command of the [`session-cleanup`](../../../skills/session-cleanup/) skill, ready to run with
this session's `transcriptPath` as `--history` and the project's launch configurations
(`.vscode/launch.json`, `.claude/launch.json`) as `--config`, plus the routine: at the end of each
sound unit of work, list what the session left, show the user a short list with sizes, and remove
only what they pick. When the disk has less than 20 GB free, it also asks the session to offer an
audit at the next natural break.

`leftovers.mjs` reads Antigravity's `transcript.jsonl` (`created_at` timestamps and
`PLANNER_RESPONSE` `tool_calls`, including `write_file`, `edit_file`, `run_command`, etc.)
alongside Claude Code, Codex, and GitHub Copilot histories.

The hook never deletes anything and never blocks. The script checks each item again before
removing it, and only on the user's answer.

## Install

```bash
agy plugin install ./antigravity/plugins/session-cleanup
```

Or copy directly into `~/.gemini/config/plugins/` (global) or `.agents/plugins/` (workspace):

```bash
cp -r antigravity/plugins/session-cleanup ~/.gemini/config/plugins/
```

Install the [`session-cleanup`](../../../skills/session-cleanup/) skill
(`npx skills add dreambel-tech/ai-studio --skill session-cleanup`) for the full routine.

Requirement: `node` and `git` on your `PATH`.

## Settings

| Variable | Default | Effect |
| --- | --- | --- |
| `SESSION_CLEANUP_MIN_FREE_GB` | `20` | Below this much free space, the note asks for an audit. |

## Limitations

- The Antigravity transcript schema is an internal log format. If it changes, the script finds fewer
  items from the transcript rather than reporting wrong ones, and still scans worktrees, merged
  branches, temporary browser folders, and `--claim`ed paths cleanly.

## Tests

```bash
node --test
```

Run from the repository root. The tests check parity across all copies of the hook and script.
