---
name: dcc (Developer Command Center)
description: Dark-first charcoal operator console with one electric violet signal voice
colors:
  signal-violet: "oklch(0.62 0.21 293)"
  signal-violet-deep: "oklch(0.48 0.21 293)"
  charcoal-ground: "oklch(0.165 0.012 280)"
  raised-graphite: "oklch(0.215 0.014 280)"
  graphite-raised-hover: "oklch(0.30 0.045 293)"
  ink-white: "oklch(0.96 0.006 280)"
  soft-ink: "oklch(0.70 0.022 280)"
  hairline: "oklch(1 0 0 / 8%)"
  status-green: "oklch(0.72 0.17 155)"
  status-amber: "oklch(0.80 0.16 85)"
  status-red: "oklch(0.65 0.20 25)"
typography:
  display:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
  body:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  compact:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
  label:
    fontFamily: "Inter Variable, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    letterSpacing: "0.1em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.signal-violet}"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.lg}"
    height: "32px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.lg}"
    height: "32px"
  card:
    backgroundColor: "{colors.raised-graphite}"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.xl}"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.ink-white}"
    rounded: "{rounded.lg}"
    height: "32px"
---

# Design System: dcc (Developer Command Center)

## Overview

**Creative North Star: "The Charcoal Console"**

dcc is the developer's instrument panel for their own machine: a dark-first operator surface meant to stay open all day. The ground is deep charcoal with a faint violet cast; surfaces lift one step at a time (ground → raised card → popover). A single saturated voice — electric violet — is a **signal**, never a wash: it marks primary actions, the active navigation item, and keyboard focus, and nothing else. Everything is separated by 1px hairlines rather than shadows; hierarchy comes from lightness steps and type weight, not decoration.

Light mode exists as a secondary variant (violet-tinted paper ground, deeper violet for the same roles) and follows the identical role map.

**Key Characteristics:**

- Dark-first (`.dark` is the default theme; light is opt-in)
- One accent, three jobs: primary actions, active nav, focus
- Depth by lightness steps and hairlines, not drop shadows
- Status colors (green/amber/red) exist only for state
- Inter Variable throughout; hierarchy is weight-driven

## Colors

One saturated voice on a charcoal ground; everything else is neutral lightness steps plus three reserved state colors.

### Primary

- **Signal Violet** (`oklch(0.62 0.21 293)` dark / `oklch(0.48 0.21 293)` light): primary buttons, active sidebar navigation, focus rings, the selected toggle. Its rarity is the message: violet says "the system is listening here."

### Neutral

- **Charcoal Ground** (`oklch(0.165 0.012 280)` dark): app background. Light variant `oklch(0.985 0.004 290)`.
- **Raised Graphite** (`oklch(0.215 0.014 280)`): cards, sections, inputs' container surfaces. Light variant: white.
- **Ink White** (`oklch(0.96 0.006 280)`): primary text and icons.
- **Soft Ink** (`oklch(0.70 0.022 280)`): secondary text, labels, timestamps. Contrast ≥ 4.5:1 on both grounds.
- **Hairline** (`oklch(1 0 0 / 8%)` dark): all borders and dividers. Light variant `oklch(0.90 0.01 290)`.

### Status

- **Status Green** (`oklch(0.72 0.17 155)`), **Status Amber** (`oklch(0.80 0.16 85)`), **Status Red** (`oklch(0.65 0.20 25)`): process state, agent connection, validation. Reserved strictly for state; never decorative.

### Violet Family (identity tones)

All tile classes live in `src/utils/tone.ts`; never write them inline.

- **Identity Tones** (`TONES`, from `--chart-1`…`--chart-5`: violet 293, indigo 275, blue 255, magenta 320, slate-blue 260): rendered only as small icon tiles (`bg-chart-n/15 text-chart-n border-chart-n/25`). Never on text, buttons, or backgrounds. No page-level gradients or glows.
  - **Projects:** `getProjectTone(project.id)` gives each project a stable tone. It is used on the dashboard row, the project card and the project sidebar, so a project keeps its colour everywhere.
  - **Stat tiles** (`OverviewCard`, Projects `StatCard`): neutral facts step through `TONES[0..3]` in order.
- **State Tones** (`STATE_TONES`: success / warning / destructive / neutral): a stat tile or chip uses these instead when its value _is_ state, for example a clean or dirty working tree, completed or overdue todos, or staged, not staged and conflict file groups. Overdue falls back to neutral at 0.
- **Violet accents:** page-intro icons are `text-primary`, and the empty-state icon is `text-primary/60`. Commit hashes sit on `bg-accent text-accent-foreground` chips.
- **Violet hover:** row hovers use `bg-accent/40–50`, and icon buttons hover to `text-primary` on `bg-primary/10`. The rest state stays neutral.

### Named Rules

**The Signal Rule.** Violet appears on ≤10% of any screen — primary action, active nav item, focus ring. Two violet elements must never sit adjacent; if a second element wants violet, it wants emphasis, and emphasis comes from weight and lightness instead.

**The Hairline Rule.** Every separation is a 1px border from the hairline token. No colored border-left accents, no dividers stronger than the hairline.

**The State-Color Rule.** Green, amber, and red appear only when the machine's state has actually changed. A badge is never red because red "looks urgent."

## Typography

**Display Font:** Inter Variable (self-hosted via @fontsource-variable; no separate display face — `--font-heading` resolves to the same family)
**Body Font:** Inter Variable

**Character:** One technical workhorse family; hierarchy is carried entirely by weight (400/500/600/700), size steps, and tracking. Section labels use uppercase + wide tracking (`text-xs font-medium tracking-widest`).

### Hierarchy

- **Display** (700, 1.5rem, tracking -0.01em): page titles (`PageIntro` h1)
- **Title** (600, 1.125rem): section headings, card titles, dialog titles
- **Body** (400, 0.875rem): list content, descriptions; measure capped with `max-w-[52ch]` on long prose
- **Compact** (500, 0.8rem): `sm` button variant and other small controls
- **Label** (500, 0.75rem, uppercase, +0.1em tracking): sidebar group labels ("WORKSPACE"), eyebrow-free section markers
- **Data** (mono, code elements): commit hashes, pairing codes — the only places monospace appears

### Named Rules

**The Weight-Is-Hierarchy Rule.** Emphasis comes from weight or size, never color or gradient. No display serif, no secondary accent face.

## Layout

Fixed-height app shell (`h-dvh`, `overflow-hidden`): a 256px sidebar (`hidden lg:flex` — navigation vanishes below `lg`, a known gap), a 56px header, a scrollable main region, and a 28px status bar (`--status-bar-height`) across the bottom. The header holds the breadcrumb and terminal toggle; the status bar holds the agent status, Git account, the user's own command buttons, open in editor and theme as small ghost buttons with tooltips. Main content uses an 8px-based vertical rhythm with `space-y-4` page sections and `space-y-4` inside sections; section padding is `p-4`/`p-5`. A section with its own heading has 32px above it (`pt-4` on top of the page's `space-y-4`) and 16px between the heading and its content; cards stay 16px apart, with no lines between sections. Buttons beside a page title line up with the bottom of the header row (`sm:items-end`), on every page. The dashboard main region has no max-width; project pages center with `mx-auto` (drift to reconcile).

## Elevation & Depth

Flat by lightness steps. Depth is conveyed by ground → card → popover lightness (0.165 → 0.215 → 0.23 in dark), never by shadows at rest. `shadow-sm`/`shadow-lg` survive only inside overlays (dropdowns, toasts) and the error-state icon tile. No zero-offset colored halos.

### Named Rules

**The Flat-At-Rest Rule.** Surfaces are flat until they float. If a resting element has a shadow, the element is an overlay — or the shadow is a defect.

## Shapes

Rounded-lg (10px) is the control radius (buttons, inputs, nav items); rounded-xl (14px) is the surface radius (cards, sections, dialogs); pills (999px) are for small controls and badges only. Dashed hairline borders mark non-interactive voids (empty states). No clip-path silhouettes, no multi-vertex masks.

## Components

### Buttons

- **Shape:** rounded-lg (10px); heights 32px default (28px `lg`… sizes: h-8 default, h-6/h-7/h-9 steps)
- **Primary:** Signal Violet fill, Ink White text; hover darkens to `bg-primary/80`
- **Outline:** transparent on ground, hairline border; hover tints `bg-muted`
- **Ghost:** no fill, hover `bg-muted`
- **Destructive:** tone-on-tone — `bg-destructive/10 text-destructive`, hover `/20`. Never a solid red slab.
- **Focus:** 3px full-opacity violet ring (`focus-visible:ring-3 ring-ring`); ring is never opacity-reduced

### Inputs / Fields

- **Style:** transparent fill, hairline border, rounded-lg; `dark:bg-input/30` (white/12%) fill in dark
- **Focus:** border shifts to violet + 3px violet ring; errors shift to red with `role="alert"` field text below

### Cards / Containers

- **Corner Style:** rounded-xl (14px)
- **Background:** Raised Graphite on Charcoal Ground; inner dividers are hairlines (`divide-y divide-border`)
- **Border:** 1px hairline; dashed variant for empty states
- **Internal Padding:** p-4 (cards) / p-5 (rich sections)

### Navigation

- **Style:** 256px sidebar, labeled groups (uppercase micro-labels)
- **Active:** violet-tinted fill `bg-sidebar-accent` (`oklch(0.30 0.05 293)`) + foreground text + font-medium; no left bars
- **Hover:** `bg-sidebar-accent/60`; inactive text is Soft Ink

### Badges / Stack Chips

- **Style:** h-5 pills, rounded-4xl; secondary variant (`bg-secondary text-secondary-foreground`) for detected stack values; outline variant otherwise. Per-value badges with per-category icons.

### EmptyState / QueryErrorState (signature patterns)

- **EmptyState:** dashed hairline rounded-xl void, muted icon, 1.25rem/700 title, 52ch description, single violet action
- **QueryErrorState:** full-screen radial destructive-tinted ground, ghosted 4.5rem mono `ERROR` wordmark at 30% opacity behind a card-tile alert icon, API-derived message, Retry (outline) + contextual Back actions, `dcc · DEVELOPER COMMAND CENTER` footer

## Do's and Don'ts

### Do:

- **Do** reach for violet only when marking action, activity, or focus — and check the Signal Rule budget.
- **Do** separate with hairlines (`border-border`, `divide-border`) and step lightness for hierarchy.
- **Do** express state with the status tokens (`--success`, `--warning`, `--destructive`) and only for real state.
- **Do** keep focus rings full-opacity violet at 3px — AA non-text contrast is binding.

### Don't:

- **Don't** introduce a hue outside the violet family (293 ± ~40°) for accent or identity.
- **Don't** use gradient text, hard offset shadows, or colored border-left accents above 1px.
- **Don't** apply status colors decoratively or as badges-for-attention.
- **Don't** reduce ring opacity (`ring-ring/50` is retired — it failed 3:1 on light ground).
- **Don't** hardcode raw grays (`bg-gray-900`, `text-gray-500`): every color routes through a semantic token.
- **Don't** ship a new surface without the dark mode verified first; dark is the default world.
