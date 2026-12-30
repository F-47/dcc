---
target: authenticated app
total_score: 22
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 4
target_identity: "file:apps\\web\\src\\pages\\protected"
timestamp: 2026-11-13T08-30-26Z
slug: apps-web-src-pages-protected
---
# Design Critique — DevEye Authenticated App

Method: dual-agent (A: design review · B: detector + browser evidence)

## Design Health Score: 22/40 — Acceptable

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Health polls every 5s, but everything else is manual "Refresh"; 3 of 4 overview stats are permanent "—" |
| 2 | Match System / Real World | 3 | Dev vocabulary is native; delete copy says "cannot be undone" for a registration-only removal — misleading |
| 3 | User Control and Freedom | 3 | Dialogs all cancellable; pending-state guards careful. No undo anywhere |
| 4 | Consistency and Standards | 2 | Two token vocabularies in flight; loading states differ page to page |
| 5 | Error Prevention | 2 | Search filters only the visible page; stale pagination offsets |
| 6 | Recognition Rather Than Recall | 2 | Icon-only actions: sr-only labels but no tooltips; no breadcrumb on top-level pages |
| 7 | Flexibility and Efficiency | 2 | Zero shortcuts, no palette, no copy-affordance — big gap for a "Command Center" |
| 8 | Aesthetic and Minimalist Design | 2 | Overview is 75% em-dashes; a constant string shipped as a KPI card |
| 9 | Error Recovery | 3 | QueryErrorState is the best-designed component in the app |
| 10 | Help and Documentation | 1 | Nothing explains what registering a project does to the machine |

Applicable maximum: 40 (all ten heuristics scored; none n/a).

## Design Specificity Verdict

Aspirational identity, half-wired — currently category-interchangeable (generic shadcn dashboard at runtime).

The "paper & ink" token vocabulary (bg-paper, bg-paper-subtle, bg-paper-deep, border-paper-line, text-ink, text-ink-soft, font-draft) is used across siderbar.tsx, dashboard-layout.tsx, project-layout.tsx, header.tsx, empty-state.tsx, confirm-remove-dialog.tsx, overview-card.tsx, stack-badges.tsx, projects.tsx, git.tsx, single-project.tsx — but defined nowhere (verified: zero matches for paper/ink/draft in src/index.css). Tailwind 4 silently generates nothing for unknown utilities: bg-paper renders transparent, text-ink-soft renders full-contrast, font-draft renders as plain Inter. The intended identity silently degrades to stock shadcn.

Deterministic scan: `impeccable detect --json src/pages src/components` → exit 0, zero findings. No false positives. Browser evidence: dashboard captured at .impeccable/critique/browser-evidence.png (dev server on 5173; 3000 is the agent backend). Confirms generic dark shadcn surface, sidebar active state = font weight only, 3 of 4 overview cards "—" while agent badge says Connected. Zero console errors.

## Overall Impression

Engineering care is visible (pending-state guards, real error messages, aria attributes). But the first screen greets the user with three em-dashes and two dead buttons, and the one design language the codebase reaches for doesn't exist at runtime. Biggest opportunity: finish the identity already started (register paper/ink tokens) and make the dashboard tell the truth.

## What's Working

1. query-error-state.tsx — API-derived messages via describeApiError, Retry + contextual Back, typographic signature (ghosted ERROR wordmark + DevEye footer).
2. ConfirmRemoveDialog and call sites — confirm disables while pending, onOpenChange refuses to close mid-deletion (projects-section.tsx); tone-on-tone destructive variant (bg-destructive/10) reads "dangerous but calm".
3. StackBadges — per-value badges with per-category icons plus quiet placeholders; honest about unknowns.
4. Todos completion toggle carries aria-label, aria-pressed, aria-busy, disabled:cursor-wait (todos.tsx).

## Priority Issues

### [P0] The design-token layer is a fiction — the authored language never renders
- What: paper/ink/draft utilities used in 11+ files, defined nowhere in src/index.css.
- Why: sidebar surface distinction, all soft-text hierarchy, and empty-state tint silently don't exist; the app renders as stock shadcn. Every design decision is being made against a fiction.
- Fix: Register the family in @theme inline (--color-paper, --color-paper-subtle, --color-ink, --color-ink-soft, --color-paper-line, --font-draft, both modes) and audit contrast — or delete the vocabulary and converge on existing muted tokens. Pick one vocabulary; the codebase carries two and renders neither.
- Command: $impeccable document, then token pass via $impeccable polish / manual CSS.

### [P1] Search lies on the Projects page
- What: projects.tsx fetches 12/page but filteredProjects filters only those 12 client-side; search for a project on page 2+ shows "No projects found".
- Why: the app asserts a falsehood about the user's own data.
- Fix: pass search to the server (debounced) and render "N of M projects match".
- Command: $impeccable harden.

### [P1] Quick actions sells dead buttons
- What: quick-actions-section.tsx — "New terminal" and "Workspace settings" cards have hover styling and zero handlers; only "Add project" works.
- Why: dishonest affordance teaches users surfaces can't be trusted; paid every session.
- Fix: remove dead cards, or render as explicit roadmap items (muted, "Coming soon", no hover). Better: contextual per recent project.
- Command: $impeccable distill.

### [P1] Project edit/delete unreachable for most projects
- What: edit/delete exist only in dashboard projects.slice(0, 6); /projects cards and single-project.tsx have no affordance.
- Why: a project outside the recent 6 cannot be renamed, re-pathed, or removed from anywhere.
- Fix: overflow menu on /projects cards + "Project settings / Remove" in the project header.
- Command: $impeccable polish.

### [P1] Agent disconnect has no surface treatment
- What: disconnect = 8px dot color change (agent-status.tsx); pages then fail one query at a time. agent-connection.tsx is unstyled off-token (bg-gray-900, text-gray-500).
- Why: highest-stakes event in a local-first trust product gets the least-designed moment; existential once live process logs ship.
- Fix: dismissible global banner ("Agent offline — data may be stale. Restart the agent, then Retry") + restyle agent-connection.tsx on the token system + "last seen N min ago" on stale data.
- Command: $impeccable harden.

## P2 backlog
- Three different loading-state designs (bare text vs skeletons vs nothing); ui/skeleton.tsx used by one page. One list-skeleton + one card-skeleton everywhere.
- git.tsx line 114: status.files.slice(0, 5) with no "+N more" while the stat card says "12 changed" — the number and the list disagree.
- --ring at /50 opacity on light bg likely fails WCAG 3:1 non-text contrast (binding requirement); stop stacking ring-3 with /50.
- Sidebar hidden lg:flex with no narrow-viewport replacement — navigation vanishes below lg.
- Delete copy "This action cannot be undone" for a registration-only removal; should say "Your files on disk are not affected."
- Git page title "Git overview" repeats three times on one screen.
- Content measure differs: dashboard main has no max-width, project layout uses mx-auto.

## Persona Red Flags

Alex (impatient power user): 3 hops to any Git status; zero shortcuts/palette/copy-on-click for branch names, hashes, paths; manual "Refresh Git" with no freshness timestamp; first scan lands on two dead quick-action cards.

Sam (keyboard / screen-reader): below lg all navigation vanishes; focus rings (ring-ring/50 on light bg) likely under 3:1; projects search input placeholder-only, no label; truncated paths disclose via title (mouse-only); icon actions have sr-only labels but no tooltips.

Riley (stress tester): search lie for matches on page 2+; deleting last item on a page leaves stale offset ("Showing 13–0 of 12"); 200-char project path wraps PageIntro header unclamped; agent offline → every page errors independently with no shared cause.

## Minor Observations

- Typo: git-histroy.tsx / GitHistroy (also in router.tsx).
- Two empty-state systems coexist: ui/empty.tsx (unused) and components/empty-state.tsx (used).
- Dashboard header left slot empty — no breadcrumb on top-level pages.
- Logout sits one tab-stop from AgentStatus at equal weight — destructive-ish action deserves distance or a menu.
- agent-connection.tsx retry button is the only rounded-lg px-5 py-3 button in the app — off-scale.
- AgentStatus dot is color-only status (mitigated by text label).
- ProjectForm auto-fills name from folder basename but silently overwrites a typed name.

## Questions to Consider

1. If the agent dies mid-session, does the UI know? What would "real-time is the point" do in that moment?
2. Is the 75%-em-dash Overview an honest "not yet", or teaching users to ignore it?
3. Where is the command line of the Command Center? One palette/shortcut feature collapses the 3-hop Git path to 1.
