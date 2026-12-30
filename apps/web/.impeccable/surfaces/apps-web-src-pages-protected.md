---
version: 1
slug: "apps-web-src-pages-protected"
primary_target: "apps/web/src/pages/protected"
related_targets: ["apps/web/src/pages/protected/projects","apps/web/src/pages/protected/git","apps/web/src/pages/protected/todos"]
---

# Surface brief — DevEye authenticated app (apps/web)

## Scope and visitor mode

Whole authenticated app: dashboard, projects, per-project git/history/todos, plus the token layer they render with. Mode: Operate. P0 replacement of the broken "paper & ink" token vocabulary (used in markup, defined nowhere) with a real token system on the existing shadcn slots.

## Audience, job, constraints

Individual developer running local projects; daily-use operator surface; jobs: scan workspace state at a glance, reach any project's git/todos fast. Binding: WCAG AA contrast, full keyboard operability. Must not change: routes, data behavior, copy claims, the query/confirm error components' behavior.

## Chosen direction (user-pinned)

Dark-first "charcoal & signal" world on shadcn token slots, per the user's explicit answers after the 2026-11-13 critique (snapshot 2026-11-13T08-30-26Z): deep charcoal/near-black background, slightly lighter gray surfaces, electric violet/indigo accent, clean modern technical type (Inter), subtle understated borders, green/amber/red status colors. Light mode becomes the secondary variant. The paper/ink/draft vocabulary is retired everywhere.

## Direction contract

THESIS: a precise dark operator console where the violet accent is a signal, not a wash — the category-default white shadcn dashboard is refused; the surface reads as one instrument panel the developer leaves open all day.

OWN-WORLD: charcoal oklch ground (~0.16 L, faint violet cast), surfaces one step lighter, 1px white-at-8% hairlines, electric violet (~oklch 0.62 0.21 293) as the only saturated voice — primary actions, active nav, focus; success green / warning amber / destructive red reserved strictly for state. Inter throughout; headings carry weight hierarchy, no separate display face.

STORY: this is my machine's console; everything shown is current truth; the accent tells me where the system is listening.

FIRST VIEWPORT: unchanged dashboard structure — sidebar (workspace nav, violet-tinted active item), header (agent status, theme, logout), page title block, overview stat row, recent-projects list. Primary action (Add project) stays top-right of the projects section.

FORM: user-pinned direction; no concept-seed roll. seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Memorable moment

The violet accent answering the keyboard: focus rings, active nav, and primary actions all speak the same electric voice on charcoal.

## Unresolved decisions

None blocking phase 1; P1 items (search honesty, agent-offline banner, quick actions, edit/delete reachability) are later phases and out of scope here.
