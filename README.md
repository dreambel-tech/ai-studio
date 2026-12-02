# ai-studio

Dreambel Tech's toolkit for working with AI agents: skills and instructions that work with any
agent tool, plus thin adapters for the tools that can do more.

## Layout

```
skills/             Agent Skills (SKILL.md), for any agent tool
instructions/       Lines to add to your agent instruction files (AGENTS.md, CLAUDE.md)
claude/plugins/     Claude Code plugins
claude/statusline/  Claude Code status line
codex/              Codex adapters
copilot/            GitHub Copilot adapters (Agent Plugins 1.0)
antigravity/        Antigravity plugins and Antigravity-only skills
tests/              Tests for the scripts in skills/ and in the adapters
```

The shared parts, `skills/` and `instructions/`, name no agent tool. Each tool folder only adds
what that tool makes possible, such as an exact context count or a one-step install. Everything in
the shared parts works without the adapters.

## Skills

<!-- agents-skills:index:start -->
| Skill | Description |
| --- | --- |
| [code-coherence-guardrails](skills/code-coherence-guardrails/) | Guardrails for coherent code and architecture reviews. |
| [dreambel-deliver-with-evidence](skills/dreambel-deliver-with-evidence/) | Evidence-first delivery for complex changes |
| [intent-first-work](skills/intent-first-work/) | Frame complex or ambiguous tasks around real user intent and system coherence |
| [meaning-first-design](skills/meaning-first-design/) | Avoid generic AI-looking interfaces by letting the meaning of the project drive every design choice |
| [react-scss-architecture](skills/react-scss-architecture/) | React architecture with strict TypeScript and global SCSS |
| [session-cleanup](skills/session-cleanup/) | Clean up after each unit of work: list what the session left, with sizes, remove only what you pick |
| [session-relay](skills/session-relay/) | Keep long sessions affordable: assess their weight, offer to compact or start fresh, write the relay brief |
<!-- agents-skills:index:end -->

Each skill is a folder with a `SKILL.md`, following the [Agent Skills](https://agentskills.io)
standard. Install one or all skills into any compatible agent tool (Claude Code, Codex, Cursor,
OpenCode, Antigravity, Windsurf, Cline, etc.) in one command:

```bash
npx skills add dreambel-tech/ai-studio
npx skills add dreambel-tech/ai-studio --skill intent-first-work
```

You can also copy a folder directly into `.agents/skills/`, or install them as a Claude Code or
Codex plugin below.

## Instructions

| File | Purpose |
| --- | --- |
| [session-relay.md](instructions/session-relay.md) | Makes every session assess its own weight at natural breaks. |
| [session-cleanup.md](instructions/session-cleanup.md) | Makes every session clean up what it left behind at the end of each unit of work. |
| [intent-first-work.md](instructions/intent-first-work.md) | Keeps tasks anchored in real user intent, system coherence, and goal-based verification without ceremony on clear edits. |

## Claude Code

| Plugin | What it does |
| --- | --- |
| `studio-skills` | Every skill in `skills/`, as Claude Code skills. |
| [intent-first-work](claude/plugins/intent-first-work/) | Silent-by-default intent framing and unread local context before edits, calibrated to model capability and reasoning effort. |
| [agent-skills-bridge](claude/plugins/agent-skills-bridge/) | Links a project's `.claude/skills` to its `.agents/skills`, so Claude Code sees the same skills as other agent tools. |
| [context-gauge](claude/plugins/context-gauge/) | Tells the session once per level when its context grows heavy, so it can offer a fresh session. |
| [session-cleanup](claude/plugins/session-cleanup/) | Gives each session its history and the command that lists what it left, with sizes, so it can offer a cleanup. |

In the terminal, the [context-line](claude/statusline/) status line also shows the context size in
the footer, dim while the session is light and coloured once it is heavy. A plugin cannot set a
status line, so it goes in your settings.

Install a plugin in one step (Claude Code 2.1.275 or later):

```
/plugin install studio-skills --marketplace dreambel-tech/ai-studio
/plugin install intent-first-work --marketplace dreambel-tech/ai-studio
/plugin install context-gauge --marketplace dreambel-tech/ai-studio
/plugin install session-cleanup --marketplace dreambel-tech/ai-studio
```

Or add the marketplace once, then install any plugin from it:

```
/plugin marketplace add dreambel-tech/ai-studio
/plugin install agent-skills-bridge@ai-studio
```

## Codex

Codex reads the standard `SKILL.md` format, so the skills in `skills/` need no adapter: copy them
into `~/.agents/skills/` or a project's `.agents/skills/`.

| Plugin | What it does |
| --- | --- |
| [context-gauge](codex/plugins/context-gauge/) | Tells the session once per level when its context grows heavy, so it can offer a fresh session. |
| [intent-first-work](codex/plugins/intent-first-work/) | Silent-by-default intent framing and unread local context before edits, calibrated to model capability and reasoning effort. |
| [session-cleanup](codex/plugins/session-cleanup/) | Gives each session its rollout and the command that lists what it left, with sizes, so it can offer a cleanup. |

```bash
codex plugin marketplace add dreambel-tech/ai-studio
codex plugin add context-gauge@ai-studio
codex plugin add intent-first-work@ai-studio
codex plugin add session-cleanup@ai-studio
```

Codex reads its own marketplace, [`.agents/plugins/marketplace.json`](.agents/plugins/marketplace.json),
before the Claude Code one, so each tool only sees the plugins written for it.

## GitHub Copilot

GitHub Copilot supports [Agent Skills](https://agentskills.io) natively (`.github/skills/`,
`.agents/skills/`, `~/.copilot/skills/`) and reads `AGENTS.md` (root and nested folders) across VS
Code, JetBrains, Visual Studio, and GitHub.com — so you do not need to duplicate instructions into
`.github/copilot-instructions.md`.

For **VS Code** and **GitHub Copilot CLI**, install the Agent Plugin 1.0 packages with hooks from
[`.github/plugin/marketplace.json`](.github/plugin/marketplace.json):

| Plugin | What it does |
| --- | --- |
| [intent-first-work](copilot/plugins/intent-first-work/) | Silent-by-default intent framing, shared blast-radius warnings, and unread local context before edits (`userPromptSubmitted` + `preToolUse`). |
| [context-gauge](copilot/plugins/context-gauge/) | Tells the session once per level when its context grows heavy, so it can offer a fresh session from a relay brief (`userPromptSubmitted`). |
| [session-cleanup](copilot/plugins/session-cleanup/) | Gives each session its transcript and the command that lists what it left, with sizes, so it can offer a cleanup (`sessionStart`). |

```bash
copilot plugin marketplace add dreambel-tech/ai-studio
copilot plugin install intent-first-work@ai-studio
copilot plugin install context-gauge@ai-studio
copilot plugin install session-cleanup@ai-studio
```

VS Code automatically discovers plugins installed via the Copilot CLI. In JetBrains or Visual
Studio (where plugin hooks are not yet executed natively), use
[`instructions/intent-first-work.md`](instructions/intent-first-work.md) in `AGENTS.md`.

## Antigravity

Antigravity reads the standard `SKILL.md` format from `~/.gemini/config/skills/` (global) or
`.agents/skills/` (workspace), and native plugins from `~/.gemini/config/plugins/` (global) or
`.agents/plugins/` (workspace).

### Plugins

| Plugin | What it does |
| --- | --- |
| [intent-first-work](antigravity/plugins/intent-first-work/) | Silent-by-default intent framing, shared blast-radius warnings, and unread local context around edits (`PreInvocation` + `PreToolUse` + `PostInvocation`). |
| [context-gauge](antigravity/plugins/context-gauge/) | Reads Antigravity `PLANNER_RESPONSE` token counts and warns once per level (`PreInvocation`), resetting after `CHECKPOINT` compaction. |
| [session-cleanup](antigravity/plugins/session-cleanup/) | Gives each session its `transcriptPath` and the command that lists what it left, with sizes (`SessionStart`). |

Install a plugin with the Antigravity CLI (or copy its folder into `~/.gemini/config/plugins/`):

```bash
agy plugin install ./antigravity/plugins/intent-first-work
agy plugin install ./antigravity/plugins/context-gauge
agy plugin install ./antigravity/plugins/session-cleanup
```

### Antigravity-only skills

The shared skills in `skills/` work as-is; Antigravity-only skills live under `antigravity/skills/`
so other tools do not pull them automatically.

| Skill | What it does |
| --- | --- |
| [agy-design-craft](antigravity/skills/agy-design-craft/) | Product-design rigor, anti-slop visual craft (synthesizing Google Gemini's `gemini-frontend-design`), desktop + mobile Figma mockup completeness, and visual verification. |

Copy the skill folder into your Antigravity user skills directory:

```bash
cp -r antigravity/skills/agy-design-craft ~/.gemini/config/skills/
```

## Tests

```bash
node --test
```

The `agent-skills-bridge` plugin has its own shell test suites, described in its README.

## History

This repository brings together two earlier repositories, with their full history:

- `dreambel-tech/agents-skills`, now in `skills/`;
- `GuenoleK/agent-skills-bridge`, now in `claude/plugins/agent-skills-bridge/`.

## License

[MIT](LICENSE) © 2026 Dreambel Tech. The `agent-skills-bridge` plugin keeps its own
[MIT license](claude/plugins/agent-skills-bridge/LICENSE) © 2026 Guénolé Kikabou.
