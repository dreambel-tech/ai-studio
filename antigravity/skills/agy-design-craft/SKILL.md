---
name: agy-design-craft
description: >-
  Antigravity product-design, frontend, and Figma mockup craft skill.
  Use whenever designing, redesigning, critiquing, or mocking up websites, landing pages,
  apps, screens, or Figma boards — covering product-level UX thinking before pixels,
  anti-slop visual discipline (synthesizing Google Gemini's gemini-frontend-design),
  complete desktop + mobile before/after mockups, and visual verification.
---

# Antigravity Design Craft

Design craft skill tailored for Antigravity, built to push every UI, frontend, and Figma mockup
past "bare minimum" into senior product-design quality.

> **Scope & precedence**: When working inside a project with its own studio or brand skill
> (such as `meaning-first-design` or a project art direction), that skill owns the brand identity,
> palette, metaphor, and voice. This skill governs **product-design rigor, anti-slop visual
> discipline, mockup completeness, and visual verification** alongside it.

---

## 1. Product Thinking Before Pixels (Never the Bare Minimum)

Before opening Figma or editing CSS, map the **real human situations** the task creates.
Swapping a label or dropping a button in place is never enough.

1. **Trace every user journey affected by the change**:
   - **Cross-device friction**: e.g., a visitor reading a mobile-app page on desktop (`> 980px`) needs a clean path to their phone (such as a build-time local SVG QR code, hidden on mobile).
   - **Existing users & migrations**: never pretend earlier users do not exist (e.g., beta testers migrating to a store release). Check repo docs for technical facts (signing keys, data retention, settings continuity) and write the real transition path.
   - **Dead structural space**: inspect the existing layout for empty columns or quiet areas that can carry real guidance (e.g., numbered getting-started steps in an empty FAQ side column).
   - **Hidden secondary surfaces**: audit *every* place where the old state still lives — floating scroll bars, secondary pages, legal pages, Open Graph / link-share metadata, and analytics event dimensions (`surface`, placement).
2. **Verify external brand & legal rules in full**:
   - Read the actual guidelines before placing third-party marks (store badges: exact localized artwork per language, clear space >= 1/4 height, minimum legibility height, never recolor/crop, never shorten a trademark name, include *all* required trademark attributions such as both Google Play and Android, and never embed store badges in non-clickable share images).
   - Never use a brand name where the UI speaks in action verbs (prefer `Install` / `Installer` over bare `Google Play` in navigation buttons).
3. **Surface open decisions explicitly**:
   - Never guess unresolved product/technical questions silently. List them upfront with a sensible default and mark unconfirmed copy `[TO CONFIRM]` / `[À CONFIRMER]` until validated.

---

## 2. Anti-Slop Visual Craft

Synthesized from Google Gemini's `gemini-frontend-design` (full text in
[references/gemini-frontend-design.md](./references/gemini-frontend-design.md)):

### Layout & Opening Screen
- **Match opening format to purpose**: dashboards, docs, tools, news, and blogs open directly
  into live content (no `100vh` marketing banner). Hero-led pages earn bold display scale.
- **Abandon the `50/50` split hero reflex**: do not trap `<h1>` in a cramped left column beside
  a right-hand media box by default. Let the headline and primary visual command the viewport.
- **First screen on mobile (`375px`) matters first**: make sure the core promise and primary
  action are visible on the opening phone screen — never bury the main CTA 700 px below a demo.
- **Respect existing craft**: when updating an existing site, preserve its real CSS rhythm,
  restraint, and spacing rather than inventing new chrome or wrappers.

### Typography Discipline
- **At most 2 font families** (use `font-variant-numeric: tabular-nums` instead of adding a 3rd
  monospace font for numbers/timers unless building a code or terminal tool).
- **At most 3 body font-size steps** below the hero (hero `<h1>` and navbar brand wordmark
  exempt). Keep all body paragraphs and lists at one consistent body scale.
- **Sentence case** for UI labels and table headers (avoid tracked-out `ALL CAPS` kickers),
  body prose `<= 65ch`, tight display tracking (`-0.02em` to `-0.055em`), zero `< 13px` text
  above the fold.

### Color, Surfaces & Restraint (Zero UI Clutter)
- **Explore beyond default reflexes**: unless the project palette dictates warm beige/cream
  or dark slate/neon, derive color from the subject's real materials and environment.
- **Zero decorative non-interactive pills, chips, or badges**: never drop a row of rounded
  feature pills (`Free`, `No account`, `No ads`, `Android 8+`) under a CTA. Convey facts with
  clean typographic hierarchy or restrained metadata dividers (`·`).
- **Zero pre-heading eyebrows/kickers** unless the existing design system explicitly uses them;
  start sections cleanly with `<h1>` / `<h2>`.
- **Zero nested card-in-card cages**: never wrap a light box inside a dark card inside a dark
  section just to hold a button or badge. Use whitespace, `1px` hairlines, or surface shifts.
- **At most one primary CTA per section**: avoid button walls or competing badges/buttons on
  the same screen.
- **Zero decorative numbering** (`01`, `02`, `[ 01 / 04 ]`) unless steps are a genuine sequence,
  and zero fake telemetry (`LIVE` dots, `SCROLL` cues).

### Copy & Motion
- **Direct, human copy**: lead with user benefit and concrete verbs; cut SaaS filler, stacked
  adjectives, and em-dashes (`—`) in generated copy.
- **Calibrated motion**: crisp ease-out (`140ms–240ms`, `cubic-bezier(0.22, 1, 0.36, 1)` or the
  project's spring tokens), explicit animated properties (never `transition: all`), no idle
  infinite loops, full `@media (prefers-reduced-motion: reduce)` support.

---

## 3. Design Mockup & Figma Board Standard

When asked for mockups (Figma or visual boards), **never deliver a bare-minimum desktop-only
Hero + Footer strip**. Deliver a complete, decision-ready review set:

1. **Board 0 — Overview & Decisions**:
   - *What I inspected* (exact files, commits, ADRs, brand guidelines).
   - *How to read the boards* (labels like `New`, `Changed`, `Removed` explained as board
     markers, not UI elements).
   - *Brand / platform rules followed* (explicit checklist).
   - *Board index* + **Open questions with default answers**.
2. **One board per affected section — Always `Before` vs `Proposed`**:
   - Left: exact current state rendered with the real site proportions/tokens.
   - Right: proposed state with a concise **"What changes"** summary at the top.
   - Never skip major affected sections (e.g., FAQ / onboarding, navigation, footer).
3. **Always include Mobile (`375px`) alongside Desktop (`1280px` / `1440px`)**:
   - Project both viewports on the same board so layout shifts, fold visibility, and responsive
     differences (like hiding a desktop QR code on mobile) are immediately visible.
4. **Show localized variants when assets or copy change** (e.g., FR vs EN store badges).
5. **Include an "Elsewhere on the site" board**:
   - Document every smaller surface cleanly: floating nav, secondary pages, legal copy diffs,
     OG/share preview, and analytics changes.

---

## 4. Pre-Delivery Gate

Before presenting code or mockups to the user:

- [ ] **Product completeness**: cross-device needs, existing-user migration, dead space turned
      useful, secondary surfaces audited, external brand/legal rules verified.
- [ ] **Anti-slop check**: zero decorative pill clouds, zero nested card-in-card cages, zero
      `50/50` split hero reflex, consistent body type scale, zero em-dashes in generated copy,
      explicit CSS transitions + reduced motion.
- [ ] **Multi-viewport visual inspection**: inspect actual rendered screenshots of desktop
      (opening fold + scrolled sections) AND mobile (`375px` / `390×844`) — never infer visual
      quality from code or DOM measurements alone.
- [ ] **Mockup completeness** (when in Figma): Overview + Open questions, Before/After per
      section, Mobile `375px` included, localized variants shown, secondary surfaces covered.

---

## 5. Living References

- [references/gemini-frontend-design.md](./references/gemini-frontend-design.md) — Google Gemini's
  `gemini-frontend-design` v1.0.0 reference (Apache-2.0).
- [references/lessons-log.md](./references/lessons-log.md) — Dated log of real design critiques
  and concrete blind spots uncovered in review. Grow this log whenever a review surfaces a new
  blind spot.
