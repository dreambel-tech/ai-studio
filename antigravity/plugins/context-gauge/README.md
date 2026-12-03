# context-gauge for Antigravity

A native Antigravity plugin that tells the session, once per level, when its context has grown
heavy, so the agent can offer `/compact` or a fresh session from a relay brief at the next natural
break. It ships the exact same hook script as the
[Claude Code](../../../claude/plugins/context-gauge/),
[Codex](../../../codex/plugins/context-gauge/), and
[GitHub Copilot](../../../copilot/plugins/context-gauge/) plugins.

## What it does

Before each model invocation (`PreInvocation`), the hook reads the latest `PLANNER_RESPONSE` entry
in Antigravity's `transcriptPath` (`input_tokens + cache_read_tokens`). When the context crosses a
level for the first time, it injects a short `systemMessage` via `injectSteps` asking the agent not
to interrupt the current task and to offer one move at the next natural break: `/compact` if the
same thread continues, or a fresh session from a relay brief if the topic changes or the session
was already compacted twice.

Levels:

- for 1M windows (current Gemini 4 and Claude 5.x models in Antigravity): 250k (heavy), then 400k
  and 600k tokens (very heavy) — warning well before Antigravity's automatic `CHECKPOINT` compaction
  (observed around ~500k tokens);
- for legacy 200k-capped models: 60% (120k, heavy) and 80% (160k, very heavy), inferred
  automatically from the model ID;
- configurable via `CONTEXT_GAUGE_LEVELS`.

### Antigravity context capabilities

- **`/context`** (CLI): live token breakdown grid, Checkpoint buffer, and tracked files.
- **`/compact [next step]`**: compacts into a `CHECKPOINT` summary; when given next-step
  instructions, Antigravity **continues immediately** without needing a separate `continue` message.
- **`/rewind`**: rolls back to an earlier checkpoint if compaction ever drops a constraint.
- **Fresh session**: Antigravity can launch a new conversation directly in the same project
  (`$ANTIGRAVITY_PROJECT_ID`) with the relay brief via its built-in `conversations` API
  (`CreateConversation`) and link to it.

The [`session-relay`](../../../skills/session-relay/) skill describes how the agent assesses the
session and writes the brief. Each level warns once (tracked per `conversationId` in `PLUGIN_DATA`);
after an Antigravity `CHECKPOINT` compaction brings the context back down, the levels can warn
again. The hook never blocks and returns `{}` below the first level.

## Install

```bash
agy plugin install ./antigravity/plugins/context-gauge
```

Or copy directly into `~/.gemini/config/plugins/` (global) or `.agents/plugins/` (workspace):

```bash
cp -r antigravity/plugins/context-gauge ~/.gemini/config/plugins/
```

Requirement: `node` on your `PATH` (any maintained version).

## Settings

| Variable | Default | Effect |
| --- | --- | --- |
| `CONTEXT_GAUGE_LEVELS` | `250000,400000,600000` | Comma-separated token thresholds (e.g. `150000,300000`). |
| `CONTEXT_GAUGE_NOTIFY_USER` | unset | `1` also renders a one-line inline notice for the user via `metadata.user_markdown`. |

## Limitations

- The Antigravity transcript schema is an internal log format. If it changes, the gauge stays
  silent (`{}`) rather than reporting wrong numbers.

## Tests

```bash
node --test
```

Run from the repository root. The tests cover Antigravity `PLANNER_RESPONSE` token counts and
`CHECKPOINT` compaction boundaries, and check parity across all plugin copies of `context-gauge.mjs`.
