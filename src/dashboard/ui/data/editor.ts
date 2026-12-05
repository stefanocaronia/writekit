import { isLive } from "./embedded.ts";

/** What a link to a file in the author's editor is built from: the page's `data-project-dir` and `data-editor`. */
export interface EditorSettings
{
    live: boolean;
    /** The project's absolute folder, on a live page only. */
    projectDir: string | undefined;
    /** `vscode`, `cursor` or `none`. */
    editor: string | undefined;
}

const SCHEMES: Record<string, string> = {
    vscode: "vscode",
    cursor: "cursor",
};

/**
 * The link that opens a project file (project-relative, e.g. `manuscript/01-arrival.md`) in the author's editor, at `line` when given;
 * null on the static copy, when the editor is `none` or when the page does not say where the project is.
 */
export function editorLink(path: string, line?: number): string | null
{
    // Outside a browser (a test rendering to a string) there is no page to read the settings from.
    if (typeof document === "undefined") {
        return null;
    }

    const root = document.documentElement.dataset;
    return editorLinkFor({ live: isLive(), projectDir: root.projectDir, editor: root.editor }, path, line);
}

/** `editorLink` for given settings: `vscode://file/<absolute path>:<line>`, path segments URL-encoded, a drive letter kept. */
export function editorLinkFor(settings: EditorSettings, path: string, line?: number): string | null
{
    const scheme = settings.editor ? SCHEMES[settings.editor] : undefined;

    if (!settings.live || !scheme || !settings.projectDir) {
        return null;
    }

    const absolute = `${settings.projectDir.replace(/\\/g, "/").replace(/\/+$/, "")}/${path.replace(/\\/g, "/").replace(/^\/+/, "")}`;
    const segments = absolute.split("/").filter((segment) => segment.length > 0);
    const encoded = segments.map((segment, index) => index === 0 && /^[A-Za-z]:$/.test(segment) ? segment : encodeURIComponent(segment));
    const position = line !== undefined && Number.isInteger(line) && line > 0 ? `:${line}` : "";

    return `${scheme}://file/${encoded.join("/")}${position}`;
}
