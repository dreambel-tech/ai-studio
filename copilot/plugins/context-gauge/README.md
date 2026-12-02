# context-gauge for GitHub Copilot

A GitHub Copilot [Agent Plugin 1.0](https://agent-plugins.org) (for **VS Code** and **GitHub
Copilot CLI**) that tells the session, once per level, when its context has grown heavy, so the
agent can offer a compaction or a fresh session at the next natural break. It ships the exact same
hook script as the [Claude Code](../../../claude/plugins/context-gauge/),
[Codex](../../../codex/plugins/context-gauge/), and
[Antigravity](../../../antigravity/plugins/context-gauge/) plugins.

## What it does

On every prompt you send, a `userPromptSubmitted` (`UserPromptSubmit`) hook inspects the session
transcript for the latest context token count (`session.truncation` events containing
`postTruncationTokensInMessages` and `tokenLimit`). When the context crosses a level for the first
time, it adds a short note to the model's context asking it not to interrupt the current task and
to offer one move at the next natural break: compacting if the same thread continues, or a fresh
session from a relay brief if the topic changes or the session was already compacted twice.

Levels:

- for a context window under 500k tokens: 60% (heavy) and 80% (very heavy) of the window;
- for larger windows: 250k (heavy), then 400k and 600k tokens (very heavy).

The [`session-relay`](../../../skills/session-relay/) skill describes how the agent assesses the
session and writes the brief. Each level warns once; after compaction brings the context back down,
the levels can warn again. The hook never blocks and prints nothing below the first level.

## Install (VS Code & GitHub Copilot CLI)

```bash
copilot plugin marketplace add dreambel-tech/ai-studio
copilot plugin install context-gauge@ai-studio
```

VS Code automatically discovers plugins installed via the Copilot CLI (you can also manage them via
*Chat: Open Customizations* with `chat.plugins.enabled`).

Requirement: `node` on your `PATH` (any maintained version).

## Settings

| Variable | Default | Effect |
| --- | --- | --- |
| `CONTEXT_GAUGE_LEVELS` | see above | Comma-separated levels, in tokens (`150000`) or as a share of the window (`60%`). |
| `CONTEXT_GAUGE_NOTIFY_USER` | unset | `1` also includes a one-line `systemMessage` notice when a level is crossed. |

## Limitations

- **VS Code transcript availability:** Copilot CLI session transcripts (`~/.copilot/session-state/*.jsonl`)
  record `session.truncation` with `postTruncationTokensInMessages` and `tokenLimit`, whereas VS Code's
  `GitHub.copilot-chat/transcripts/*.jsonl` currently logs messages and tool requests without token
  counts. When a transcript contains no token metrics (or omits `transcript_path`), the gauge stays
  completely silent rather than guessing; if you rely on VS Code alone, pair it with
  [`instructions/session-relay.md`](../../../instructions/session-relay.md) in `AGENTS.md`.
- The transcript format is not a documented stable API; if it changes, the gauge goes silent rather
  than wrong.

## Tests

```bash
node --test
```

Run from the repository root. The tests cover all four transcript formats and enforce parity across
all plugin copies of `context-gauge.mjs`.
