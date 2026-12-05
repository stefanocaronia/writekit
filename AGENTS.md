# writekit — notes for coding agents

The code follows Stefano's shared guidelines in `F:\sviluppo\shared\coding`: `README.md` first, then `principles.md`, `patterns.md` and `languages/typescript.md`. This file keeps only what is writekit's own.

- **Structure**: [docs/structure.md](docs/structure.md) says what each folder holds and where new code goes.
- **Plugins**: [PLUGINS.md](PLUGINS.md) is the contract for type, format and preset plugins; change it in the same change as the API.
- **Layers**: `support` ← `project` ← `formats` ← `check`, `snapshot` ← `dashboard` ← `commands`. A lower layer never imports a higher one; the dashboard UI (`src/dashboard/ui`) imports only the snapshot's types.
- **Core stays type-agnostic**: no `config.type === "…"` in the core. Type-specific behaviour lives in `src/types/<type>/type.yaml` (data) or in a `TypePlugin` hook.
- **Released software**: `main` is what the next npm release ships. Every fix gets a test; `npm run build` and `npm test` must pass. CI runs them on Linux, Windows and macOS for every push and pull request to `main`; Dependabot proposes dependency updates weekly.
- **Release**: bump `version` in `package.json` (the CLI reads it from there), commit, tag `vX.Y.Z` and push the tag. The `Publish to npm` workflow checks that the tag equals the version, builds, tests and publishes with npm's Trusted Publisher, no token. Each release gets its notes on GitHub (`gh release create vX.Y.Z --verify-tag`), written for who uses writekit: what is new, what changed, how to update; never the list of commits.
- **Issues**: labels are by kind (`bug`, `enhancement`, `question`…), status (`needs info`, `confirmed`, `regression`, `breaking`), `format: *`, `type: *` and `area: *`. Questions go to Discussions.
- **Local git**: the checkout on F: needs `git -c safe.directory=F:/sviluppo/npm/write-kit` (or a global `safe.directory` entry).

## Exceptions to the shared guidelines

The code predates the guidelines. Until a refactoring is decided, new code follows the existing layout:

- The older modules (`commands/`, `project/`, `formats/`, `support/`) are folders without an `index.ts`; new modules have one (`check/`, `snapshot/`, `dashboard/`). `src/index.ts` is the public Node API.
- No formatter or linter is configured yet; keep the existing style (4 spaces, double quotes, semicolons).
- `PLAN.md` (roadmap, Italian) and `MANUAL-TEST-CHECKLIST.md` are local-only and gitignored.
- `src/dashboard/` is new and follows the shared guidelines fully: an `index.ts` per module folder, kebab-case files, braces on their own line for functions and types, `.ts` extensions in the UI's imports.
