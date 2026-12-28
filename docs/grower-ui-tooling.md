# Grower web UI tooling
This setup is for the Vite/React/Tailwind grower app only. It does not change any
screen, the Expo app or mascot, or the server. Use Node 24.15+ for Context Mode.

## shadcn/ui
Run `cd grower && npm ci`, then `npm exec -- shadcn --version` (pinned CLI:
4.24.1). `components.json` uses the existing aliases and Tailwind entry point.
Do not rerun `init` over the approved palette. Inspect community registry source,
dependency and license before installing; do not bulk-import the directory.

Starter primitives, adapted from the official New York registry:
- [Table](https://ui.shadcn.com/docs/components/table): stock and order rows.
- [Badge](https://ui.shadcn.com/docs/components/badge): order/stock status.
- [Skeleton](https://ui.shadcn.com/docs/components/skeleton): loading rows; pulse respects reduced-motion preferences.

These are available in `grower/src/components/ui` and not yet wired into app screens.
For Expo, borrow the patterns rather than importing DOM primitives. For the
portfolio, consider the [Accordion](https://ui.shadcn.com/docs/components/accordion)
only as a reference for grouped technical details.

## Agent tooling
Start a new Codex session in this repository to expose the project-local
`grill-me` and `grilling` skills (use them deliberately for design reviews).
They originate from [mattpocock/skills](https://github.com/mattpocock/skills/tree/a4351dd7ce7ab86cc94a183efb05abaccbae2470/skills/productivity).

Run `./scripts/codex-context-mode.sh --install` once in your checkout,
then `./scripts/codex-context-mode.sh` when you want the Context Mode MCP.
Use `./scripts/codex-context-mode.sh mcp get swabhimaan_context` to check
that only `ctx_search` is exposed. The tool data stays in a gitignored local folder.
This mode has no automatic indexing: a fresh index may have no matching sources.
No global hooks, shell execution, index, upgrade, or purge tools are enabled
in this Codex configuration. Do not index secrets or customer data.

GraphiQL is not part of this setup. No GraphQL endpoint is configured here.
