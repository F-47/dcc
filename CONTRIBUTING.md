# Contributing to DevEye

Bug reports, ideas and pull requests are welcome.

## Before you start

- **Bug or idea:** [open an issue](https://github.com/F-47/deveye/issues). For a bug, add your DevEye version, your operating system and the steps to reproduce it. Check [KNOWN-ISSUES.md](KNOWN-ISSUES.md) first.
- **Security problem:** don't open an issue. Follow the [security policy](.github/SECURITY.md).
- **Larger change:** open an issue before writing code, so we can agree on it first. Some things are [out of scope](README.md#out-of-scope).

## Set up

Follow [Getting started](README.md#getting-started) in the README. The folder structure and code conventions are in [AGENTS.md](AGENTS.md); they apply to people and AI tools alike.

## Check your change

Run the checks for the part you changed:

| Part  | Commands                                                                                                                            |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Web   | `pnpm -C apps/web exec tsc -b`, `pnpm lint:web`, `pnpm -C apps/web test`                                                            |
| Agent | `pnpm -C apps/agent exec tsc --noEmit`, `pnpm -C apps/agent lint`, `pnpm -C apps/agent test`, `pnpm -C apps/agent test:integration` |

After changing `packages/shared`, run `pnpm build:shared` first. Add a test for a bug you fix, and format the files you changed with `pnpm exec prettier --write <files>`.

## Open a pull request

- Keep it to one feature or fix, ideally 200–400 changed lines and never over 500. Put moves and renames in their own pull request.
- Use [conventional commits](https://www.conventionalcommits.org) with the scope `api`, `web` or both: `fix(web): keep the drawer open`.
- Say what changed, why, and how you tested it. Add a screenshot if it changes how something looks.
- The `web`, `agent` and `browser` checks must pass before it can be merged.

By contributing, you agree that your work is released under the [MIT License](LICENSE).
