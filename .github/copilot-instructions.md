# Copilot instructions

## Project map (keep it current)
- Before exploring the codebase, read `docs/ARCHITECTURE.md` (module map, layers, key flows) and, if needed, `docs/dependency-graph.mmd`. Only open source files relevant to the task.
- Whenever you add, move, rename or delete a component, hook, store, service or domain module, or change its exports/responsibility/dependencies, update `docs/ARCHITECTURE.md` in the same change.
- After changes to imports or file structure, run `bun run graph` to regenerate `docs/dependency-graph.mmd` and `bun run graph:check` to verify no cycles and that `src/domain` stays pure.
- Run `bun test` after logic changes.
