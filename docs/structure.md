# Structure

writekit is a TypeScript CLI (`wk`, `writekit`) and a Node API, compiled from `src/` to `dist/`. The build also copies the data folders `src/themes`, `src/types` and `src/agents` into `dist/`.

## Top level

| Folder / file | What it holds |
|---|---|
| `src/` | All the shipped code and data, see below. |
| `test/` | Vitest suites. `global-setup.ts` clears `sandbox/`, where the tests create their projects. |
| `scripts/` | Maintainer tools: `preflight-layout.mjs` checks PDF/DOCX page size, margins and headers against the print presets; `layout-review.mjs` renders pages for a visual review. |
| `docs/` | Docs for users and contributors: `examples.md` (publishing recipes), this file. |
| `assets/` | Images used by the README. |
| `.github/` | CI and npm publish workflows, issue and discussion templates. |
| `PLUGINS.md` | The plugin API, shipped in the npm package. |
| `sandbox/`, `tmp/`, `dist/` | Generated, gitignored. |

## `src/`

| Folder | What it holds | Depends on |
|---|---|---|
| `cli.ts` | Commander entry point: registers the commands. | `commands/` |
| `index.ts` | Public Node API (`import … from "writekit"`). | `project/`, `formats/`, `check/`, `snapshot/`, `support/`, `commands/` |
| `commands/` | One file per CLI command (`init`, `add`, `build`, `check`, `translate`…). Thin: parse options, call `project/`, `formats/` and `check/`, print. | `project/`, `formats/`, `check/`, `support/` |
| `check/` | The validator behind `wk check` (`checkProject`, also run by `wk build`, `wk watch` and the snapshot): structure, schemas, references, timeline, drafts; returns structured issues. | `project/`, `formats/`, `support/` |
| `snapshot/` | The whole project as one JSON-serialisable object (`loadProjectSnapshot`) for readers such as the dashboard and the Node API: `index.ts` + `navigation.ts`; it re-exports the data loaders of `project/`. Other modules import it only through its `index.ts`. | `project/`, `check/`, `support/` |
| `project/` | The project's data: parsing config, chapters and frontmatter (`parse.ts`), schemas, project types and `TypePlugin` loading, the data loaders (`outline.ts`, `timeline.ts`, `collections.ts`, `references.ts`, `build-outputs.ts`, `stats.ts`, `markdown-files.ts`), reports, changelog (`changelog.ts`, also `compareWithLastBuild` for the changes as data), translation, the generated `AGENTS.md` and docs. | `support/` |
| `formats/` | One builder per output format (`html`, `epub`, `pdf`, `docx`, `md`), the format registry for plugins, print presets. | `project/`, `support/` |
| `support/` | Shared utilities with no knowledge of commands: file system, i18n, markdown, typography, themes, images, slugs, word counting, the writekit version, text normalization, plugin package discovery, terminal UI. | — |
| `types/<type>/type.yaml` | Data definition of each builtin project type: folders, files, schemas, sample files, typography, features. | — |
| `themes/<theme>/` | Builtin themes: `theme.yaml`, `html.css`, `epub.css`. | — |
| `agents/` | Instructions written into a user's project for AI agents: `instructions.md` plus one file per type. | — |

## Where new code goes

- A new command: a file in `src/commands/`, registered in `cli.ts`, documented in the README.
- A new output format: a builder in `src/formats/`, registered in `format-registry.ts`.
- Behaviour for one project type: its `type.yaml` first; code only through a `TypePlugin` hook, never a type check in the core.
- A helper used by more than one area: `src/support/`.
- A new validation rule goes in `src/check/`; data the dashboard needs goes through `src/snapshot/`.
- New public functions: exported from `src/index.ts` and listed in the README's Node.js API section.
