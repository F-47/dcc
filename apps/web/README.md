# DCC web

The React app of [Developer Command Center](../../README.md), which has the setup steps and commands.

- `src/pages/`: one file per page; routes are in `src/router.tsx`
- `src/features/`: components and helpers, one folder per feature
- `src/services/`: API calls and their TanStack Query hooks
- `src/components/`: app-wide pieces only: layouts, loading and error states, shadcn/ui

In development, Vite forwards `/api` to the agent (see `vite.config.ts`). `pnpm build` writes to `dist`, which the agent serves.

The folder rules are in [AGENTS.md](../../AGENTS.md), the design in [DESIGN.md](DESIGN.md) and the product goals in [PRODUCT.md](PRODUCT.md).
