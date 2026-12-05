import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dashboardEditor } from "../project/parse.js";
import type { ProjectSnapshot } from "../snapshot/index.js";
import { loadDashboardTranslations } from "./translations.js";

export interface DashboardPageOptions
{
    /** True when a server will push updates; false for the static copy written by `wk build`. */
    live: boolean;
    /**
     * The project folder: its `locales/dashboard.<code>.json` files improve or add translations. On a live page it is also written
     * on `<html>`, with the editor of `dashboard.editor`, for the "open in editor" links; the static copy never carries it.
     */
    projectDir?: string;
}

const UNTITLED_PROJECT = "Untitled project";
const SNAPSHOT_ELEMENT_ID = "writekit-snapshot";
const LOCALES_ELEMENT_ID = "writekit-locales";

/** The dashboard as one self-contained HTML document: styles, script, the snapshot and every translation inline, no external URL. */
export async function renderDashboardPage(snapshot: ProjectSnapshot, options: DashboardPageOptions): Promise<string>
{
    const bundle = await readBundle();
    const translations = await loadDashboardTranslations(options.projectDir);
    const title = `${snapshot.project.title || UNTITLED_PROJECT} — writekit`;

    return [
        "<!doctype html>",
        `<html lang="en" data-live="${options.live ? "true" : "false"}"${editorAttributes(snapshot, options)}>`,
        "<head>",
        "<meta charset=\"utf-8\">",
        "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
        `<title>${escapeHtml(title)}</title>`,
        `<style>${closingTagsEscaped(bundle.style, "style")}</style>`,
        "</head>",
        "<body>",
        "<div id=\"app\"></div>",
        `<script type="application/json" id="${SNAPSHOT_ELEMENT_ID}">${embeddedJson(snapshot)}</script>`,
        `<script type="application/json" id="${LOCALES_ELEMENT_ID}">${embeddedJson(translations)}</script>`,
        `<script>${closingTagsEscaped(bundle.script, "script")}</script>`,
        "</body>",
        "</html>",
        "",
    ].join("\n");
}

/** `data-project-dir` and `data-editor` on a live page with a project folder; nothing on the static copy, which may be shared. */
function editorAttributes(snapshot: ProjectSnapshot, options: DashboardPageOptions): string
{
    if (!options.live || !options.projectDir) {
        return "";
    }

    return ` data-project-dir="${escapeHtml(options.projectDir)}" data-editor="${dashboardEditor(snapshot.book?.config)}"`;
}

/** The built UI next to this compiled file: dist/dashboard/ui/app.js and app.css. */
async function readBundle(): Promise<{ script: string; style: string }>
{
    const scriptPath = fileURLToPath(new URL("./ui/app.js", import.meta.url));
    const stylePath = fileURLToPath(new URL("./ui/app.css", import.meta.url));

    try {
        return {
            script: await readFile(scriptPath, "utf-8"),
            style: await readFile(stylePath, "utf-8"),
        };
    } catch {
        throw new Error(`The dashboard UI is not built: ${scriptPath} or ${stylePath} is missing. Run \`npm run build\` in the writekit package.`);
    }
}

/** JSON that no content can turn into markup: `<`, `>`, `&`, U+2028 and U+2029 become `\uXXXX` escapes. */
function embeddedJson(value: unknown): string
{
    return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

function escapeHtml(text: string): string
{
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Bundled code inlined in a `<script>` or `<style>` must not contain its closing tag. */
function closingTagsEscaped(code: string, tag: "script" | "style"): string
{
    return code.replace(new RegExp(`</(${tag})`, "gi"), "<\\/$1");
}
