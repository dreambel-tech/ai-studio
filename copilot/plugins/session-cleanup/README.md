# session-cleanup for GitHub Copilot

A GitHub Copilot [Agent Plugin 1.0](https://agent-plugins.org) (for **VS Code** and **GitHub
Copilot CLI**) that gives each session what it needs to clean up after its own work: the path of
its transcript (when provided by the host) and the command that lists what it left on the computer,
with sizes. It ships the exact same hook and `leftovers.mjs` script as the
[Claude Code](../../../claude/plugins/session-cleanup/),
[Codex](../../../codex/plugins/session-cleanup/), and
[Antigravity](../../../antigravity/plugins/session-cleanup/) plugins.

## What it does

When a session starts, a `sessionStart` (`SessionStart`) hook adds a short note to the model's
context: the scan command of the [`session-cleanup`](../../../skills/session-cleanup/) skill, ready
to run with this session's transcript as `--history` (when supplied by VS Code or Copilot CLI) and
the project's launch configurations (`.vscode/launch.json`, `.claude/launch.json`) as `--config`,
plus the routine: at the end of each sound unit of work, list what the session left, show the user
a short list with sizes, and remove only what they pick. When the disk has less than 20 GB free, it
also asks the session to offer an audit at the next natural break.

`leftovers.mjs` reads GitHub Copilot JSONL transcripts (`session.start`, `tool.execution_start`,
and `assistant.message` tool requests) alongside Claude Code, Codex, and Antigravity histories.

The hook never deletes anything and never blocks. The script checks each item again before
removing it, and only on the user's answer.

## Install (VS Code & GitHub Copilot CLI)

```bash
copilot plugin marketplace add dreambel-tech/ai-studio
copilot plugin install session-cleanup@ai-studio
```

VS Code automatically discovers plugins installed via the Copilot CLI (you can also manage them via
*Chat: Open Customizations* with `chat.plugins.enabled`). Install the
[`session-cleanup`](../../../skills/session-cleanup/) skill (`npx skills add dreambel-tech/ai-studio --skill session-cleanup`)
for the full routine.

Requirement: `node` and `git` on your `PATH`.

## Settings

| Variable | Default | Effect |
| --- | --- | --- |
| `SESSION_CLEANUP_MIN_FREE_GB` | `20` | Below this much free space, the note asks for an audit. |

## Limitations

- The Copilot transcript format is not a documented stable API. If it changes or if a host omits
  `transcript_path`, `leftovers.mjs` still scans worktrees, merged branches, temporary browser
  folders, and explicitly `--claim`ed paths cleanly.

## Tests

```bash
node --test
```

Run from the repository root. The tests check parity across all copies of the hook and script.
