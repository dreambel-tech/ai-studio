# Design Lessons Log

Real design critiques and the concrete blind spots they uncovered. Re-read before major
redesigns, launch pages, or Figma mockup sessions.

---

## #001 — Mobile App Store Launch & Figma Review Boards

### What went wrong
1. **Bare-minimum product thinking**: treated a major store launch as a copy-and-CTA swap
   instead of mapping the real human situations the launch creates:
   - Missed a **desktop-only QR code (`> 980px`, generated locally at build time)** for visitors
     reading a mobile-app page on a computer who want to open the store listing on their phone.
   - Missed a **thank-you & migration path for existing beta users** (distinguishing closed
     store-test automatic updates vs sideloaded APK uninstall required by different signing keys).
   - Left an **empty FAQ side column** unused instead of placing concise numbered getting-started
     steps beside the questions.
   - Missed required secondary trademark attribution (`Android` alongside `Google Play`), and
     used a brand noun (`Google Play`) instead of an action verb (`Install` / `Installer`) in
     navigation buttons.
   - Did not track click placement (`surface`) in download analytics even when the schema
     already supported it.
2. **Generic AI UI reflexes**:
   - Added a row of **4 decorative SaaS pills** (`Free`, `No account`, `No ads`, `Android 8+`)
     under a CTA instead of clean typographic hierarchy.
   - Left the primary hero CTA **below a 700 px demo**, pushing it completely off the first
     mobile screen (`375px`).
   - Built a **nested card-in-card cage** (light cartouche inside a dark card inside a dark
     section) and a **`50/50` split hero** — both explicit anti-patterns called out in
     `gemini-frontend-design`.
3. **Incomplete Figma presentation**:
   - Built only desktop Hero + Footer variations (`1440px`), with **no `375px` mobile projection**,
     **no Before/After comparison**, **no FAQ/onboarding board**, **no secondary-surfaces board**,
     and **no Overview / Open Questions board**.

### Standard adopted from this lesson
- Always map **all launch/feature user journeys** (desktop-to-mobile handoff, existing-user
  migration, empty-space utility, legal/brand rules, secondary surfaces, analytics placement)
  before designing a single element.
- Keep the existing site's CSS restraint: zero decorative pill clouds, zero nested card cages,
  primary CTA visible on the **first `375px` mobile screen**.
- Every Figma mockup package includes: **Overview + Open Questions**, **Before/After per
  affected section**, **Desktop (`1280px`) + Mobile (`375px`)**, **localized asset variants**,
  and an **"Elsewhere on the site"** summary board.
