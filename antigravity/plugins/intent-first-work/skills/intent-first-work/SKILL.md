---
name: intent-first-work
description: Frame complex, ambiguous, inherited, or cross-cutting tasks before executing so the result serves the user's real goal and stays coherent with the existing system. Load only when upfront framing is warranted (new features, refactors, unclear bugs, architectural trade-offs, handed-over work) — never for clear, local edits.
---

# Intent-first work

Most costly agent failures are not coding mistakes. They come from acting before understanding:
solving the literal wording instead of the real goal, throwing isolated code at a symptom instead
of fitting into the system, or reporting done from a narrow check that missed what mattered.

**Proportionality comes first.** A clear, local edit needs none of this: do it cleanly and check
it. Use this skill only when the task is ambiguous, structural, inherited, or carries real
trade-offs.

## 1. Understand the real intent

State in one sentence what the person wants to obtain and why — not the mechanical action they
named.

- **Separate goal from proposed means.** If the requested approach works against the real goal
  (an XY problem), say so before implementing it.
- **Read the implicit bar.** Past decisions, notes, and neighbouring work show the project's
  standards (taste, simplicity, safety, accessibility, performance).
- **Sort unknowns cleanly:**
  - answerable by reading or running → find out, do not ask;
  - decidable within existing rules → decide, and state it briefly;
  - only the person can judge (goal, product choice, real trade-off) → ask early, in two lines, to
    whoever can answer fastest, with one worked example per effect (today → after). More analysis
    does not settle a product decision.
- **When two sources disagree, the disagreement is the finding.** A ticket often copies one page of
  a spec that another page contradicts. Put both readings side by side with their concrete
  consequence and ask; do not let the existing code, or the ticket's literal wording, arbitrate.
  A page describing behaviour outweighs a list or settings page, and a value found in one place
  only, carrying a neighbour's description, is probably a copy error: say so in the question.

## 2. Anchor in the existing system

Understand why the system is shaped the way it is before changing it.

- **Meaning before form.** Read local decisions, rules, and sibling implementations before
  inventing a new pattern or abstraction.
- **Root cause over quick patches.** Do not throw code, flags, or special cases at a request just
  to make a check pass. Treat the real cause, and check sibling paths for copies of the same rule
  before adding another one so the codebase stays coherent.
- **Tests describe what the code does, not what it should do.** Trace an existing test to its
  origin before treating it as a rule; when it contradicts the ticket, spec, or requested
  correction, the test is what changes — and the report says so.
- **Respect existing behaviour and consumers.** Before replacing, wrapping, or removing code,
  check who depends on it and what behaviour exists for a reason. Treat surprises as possibly
  intentional until history or code proves otherwise.

## 3. Pause with a 4-line brief when warranted

When the task is ambiguous, structural, inherited, or touches a real trade-off, come back before
executing — light, direct, no ceremony:

- **Goal:** one sentence (what the user wants and why).
- **System coherence:** key existing patterns, decisions, or consumers that bound the work.
- **Out of scope:** what you will deliberately not touch.
- **Questions (0–2 max):** only decisions you cannot make yourself — one line each, with your
  recommended default in **bold**. When recommending a structural option, pair it with the
  simplest reversible alternative.

If a single interpretation clearly fits and is easy to reverse, skip the pause: state your
assumption in one line and proceed. In an unattended run, write the brief, take your named
defaults, and note them in the result.

## 4. Execute and verify against the goal

- Hold both the goal and system coherence while implementing. Never trade away a stated primary
  criterion (latency, privacy, accuracy) for a secondary optimization (file size, style, brevity)
  without flagging it as a decision first.
- Before saying done, check the outcome against the real goal — not only that a narrow test or
  build passed. Test real failure modes across the full runtime chain (edge inputs, cancellation,
  repeated calls, downstream load/render errors, fail-closed fallbacks) rather than constants or
  synthetic proxies, and run new tests on the base too: one that also passes without the change
  proves nothing.
- For performance or quality claims, measure A/B on the **same real inputs** (inspecting any
  user-supplied samples first, with warm-up and median/P95) rather than comparing numbers across
  different runs or inputs.
- **"No impact on X" is a claim, not a default.** Before writing it, trace the changed value (flag,
  tag, parameter, threshold) to every place that reads it. Until then, write "impact on X not
  checked".
- Report concisely: distinguish verified facts from assumptions or proxy tests, name which
  conditions and sources you checked — or did not — when a conclusion depends on them, and mention
  existing behaviour only if something was changed, dropped, or put at risk.

## With the other skills

- `meaning-first-design`: the same reflex for interfaces.
- `dreambel-deliver-with-evidence`: root-cause proof and verification levels for complex changes.
- `code-coherence-guardrails`: naming, convention checks, and anti-loop discipline during reviews.
