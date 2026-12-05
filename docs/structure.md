# Structure

writekit is a TypeScript CLI (`wk`, `writekit`) and a Node API, compiled from `src/` to `dist/`. `npm run build` runs `scripts/build.mjs`: the root `tsc`, a type check of the dashboard UI (`tsconfig.ui.json`), a copy of the data folders `src/themes`, `src/types`, `src/agents` and `src/dashboard/locales` into `dist/`, and the esbuild bundle of the dashboard UI into `dist/dashboard/ui/app.js` and `app.css`.

## Top level

| Folder / file | What it holds |
|---|---|
| `src/` | All the shipped code and data, see below. |
| `test/` | Vitest suites. `global-setup.ts` clears `sandbox/`, where the tests create their projects; `fixtures/` holds hand-written data such as dashboard snapshots. |
| `scripts/` | `build.mjs` (the build, see above) and maintainer tools: `preflight-layout.mjs` checks PDF/DOCX page size, margins and headers against the print presets; `layout-review.mjs` renders pages for a visual review. |
| `docs/` | Docs for users and contributors: `examples.md` (publishing recipes), `dashboard-translations.md` (how to translate the dashboard), this file. |
| `assets/` | Images used by the README. |
| `.github/` | CI and npm publish workflows, issue and discussion templates. |
| `PLUGINS.md` | The plugin API, shipped in the npm package. |
| `sandbox/`, `tmp/`, `dist/` | Generated, gitignored. |

## `src/`

Layers, from the bottom: `support` ← `project` ← `formats` ← `check`, `snapshot` ← `dashboard` ← `commands`. A lower layer never imports a higher one.

| Folder | What it holds | Depends on |
|---|---|---|
| `cli.ts` | Commander entry point: registers the commands. | `commands/` |
| `index.ts` | Public Node API (`import … from "writekit"`). | `project/`, `formats/`, `check/`, `snapshot/`, `support/`, `commands/` |
| `commands/` | One file per CLI command (`init`, `add`, `build`, `check`, `translate`…). Thin: parse options, call `project/`, `formats/`, `check/` and `dashboard/`, print. | `project/`, `formats/`, `check/`, `dashboard/`, `support/` |
| `check/` | The validator behind `wk check` (`checkProject`, also run by `wk build`, `wk watch` and the snapshot): structure, schemas, references, timeline, drafts; returns structured issues. | `project/`, `formats/`, `support/` |
| `snapshot/` | The whole project as one JSON-serialisable object (`loadProjectSnapshot`) for readers such as the dashboard and the Node API: `index.ts` + `navigation.ts` (notes come with their frontmatter and body); it re-exports the data loaders of `project/`. Other modules import it only through its `index.ts`. | `project/`, `formats/` (chapter anchors, the book's setup), `check/`, `support/` |
| `dashboard/` | The dashboard page. Node side: `index.ts` (public API, `renderDashboardPage`), `page.ts`, which turns a `ProjectSnapshot` into one self-contained HTML document with the built UI and every translation inlined, and `translations.ts`, which reads the shipped translations and merges a project's own `locales/dashboard.<code>.json`. `locales/` holds one i18next JSON file per language (`en.json` is the reference), data a translator edits, see [dashboard-translations.md](dashboard-translations.md). `ui/` is the browser code (Preact + TSX), bundled by esbuild and type-checked by `tsconfig.ui.json`, never by the root `tsc`: `main.tsx` (entry), `app.tsx` (shell and hash routing), `data/` (the embedded snapshot, live updates including the `build` status, `editor.ts` for the "open in editor" links built from the live page's `data-project-dir` and `data-editor`), `i18n/` (the translator with plurals and the English fallback, the choice of language, the context the components read it from), `navigation/` (sidebar, routes, language picker, `entry-links.ts` which finds the collection entry a name stands for and its `#/collection/<folder>/<entry>` link), `screens/<screen>/` (one folder per screen; `manuscript/` frames the server's book preview, or in the static copy the last HTML build, at the chapter `#/manuscript/<anchor>` names; `collection/` is the one screen for every collection folder: the entry list with presence strips, the selected entry's card, appearances, relationships and sheet; `statistics/` the project in figures, its pure calculations in `figures.ts`; `builds/` the outputs, the configured formats, the last build the server ran and the changes since; `notes/` the notes of `notes/`, the one `#/notes/<name>` names, and the files of `reference/`), `components/` (icon set, cards, chips, badges, buttons, the filter field and the empty state screens share…), `format/` (numbers, durations, dates, names, in the chosen language with `Intl`; `text.ts` for matching text without case or accents), `styles/` (`tokens.css` and one CSS file per component or screen, in logical properties so the page mirrors right to left). The UI imports only the snapshot's types; every visible text is a key of `locales/en.json`. `server/` is the local server behind `wk dashboard` (`startDashboardServer`): it listens on 127.0.0.1 only, refuses a foreign `Host` or `Origin`, serves the page, the snapshot as JSON and as Server-Sent Events, the book's preview (`/preview/book.html`, rendered in memory, sandboxed by a Content-Security-Policy) the build outputs (`/files/build/<name>`, only names `loadBuildOutputs` lists) and the cover image (`/files/cover`, only the one the snapshot's `book.cover` names), and runs `wk build` as a child process; `snapshot-feed.ts` keeps the last good snapshot and pushes it with the named events such as `preview`, `book-preview.ts` renders the book on the first request after a change, `build-files.ts` streams a build output, `cover-file.ts` the cover image, `build-runner.ts` runs one build at a time and publishes its status as the `build` event. `process/` starts, finds and stops that server as a detached process: the state file `.writekit/dashboard.json`, the ping, opening the browser. Follows the shared guidelines fully. | `snapshot/`, `formats/` (the HTML book), `project/` (the watcher, the `dashboard.editor` setting), `support/` (types only in `ui/`) |
| `project/` | The project's data: parsing config, chapters and frontmatter (`parse.ts`), schemas, project types and `TypePlugin` loading, the data loaders (`planning-documents.ts` for the type's files and the other files of `outline/`, `outline.ts`, `timeline.ts`, `collections.ts`, `references.ts`, `build-outputs.ts`, `stats.ts`, `markdown-files.ts`, `reference-material.ts` for the files of `reference/`), reports, changelog (`changelog.ts`, also `compareWithLastBuild` for the changes as data), translation (`translation.ts`; `translation-progress.ts` for the translations of a project as data), the generated `AGENTS.md` and docs, and `watcher.ts` (`watchProject`: the folders to watch, ignore rules, debounce and one-run-at-a-time lock shared by `wk watch` and the dashboard server). | `support/` |
| `formats/` | One builder per output format (`html`, `epub`, `pdf`, `docx`, `md`), the format registry for plugins, print presets, and `book-inputs.ts`, which loads what every format builds from (config, chapters, theme, type, contributors, back cover, cover) for `wk build` and the in-memory HTML preview (`renderProjectHtml`), and `book-details.ts`, the book's setup as `wk build` resolves it (cover, typography, theme, print preset, formats, available extensions) for the snapshot. | `project/`, `support/` |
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
- A new text in the dashboard: a key in `src/dashboard/locales/en.json` and in every other language file, read with `useTranslator()`; never a literal in a component (a test renders the screens in a marked pseudo-language to catch one).
- A new dashboard screen: a folder `src/dashboard/ui/screens/<screen>/` with an `index.ts`, its CSS in `src/dashboard/ui/styles/<screen>.css` imported from `styles/index.css`, and its route in `app.tsx`. Shared pieces go in `components/` or `format/`.
- New public functions: exported from `src/index.ts` and listed in the README's Node.js API section.
