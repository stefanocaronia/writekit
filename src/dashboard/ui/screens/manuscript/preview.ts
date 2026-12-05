import type { BuildOutput } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";

/** The view of the preview card that shows the book as HTML; the other views are named by their output's path. */
export const BOOK_VIEW = "book";

const BOOK_PREVIEW_URL = "/preview/book.html";
const BUILD_FILES_URL = "/files/build/";
// The static dashboard is build/dashboard/index.html: the outputs sit one folder up.
const STATIC_BUILD_FOLDER = "../";
const HTML_FORMAT = "html";

/** Where the book frame reads from. */
export interface BookSource
{
    live: boolean;
    /** The server's preview version; changing it reloads the frame. */
    version: number;
    builds: BuildOutput[];
    /** The selected chapter's anchor in the book. */
    anchor: string | undefined;
}

/** The outputs that get their own view: every build output but the HTML one, which the book view shows. */
export function outputViews(builds: BuildOutput[]): BuildOutput[]
{
    return builds.filter((output) => output.format !== HTML_FORMAT);
}

/** The view to show: the chosen one while its output exists, else the book. */
export function currentView(chosen: string, builds: BuildOutput[]): string
{
    return outputViews(builds).some((output) => output.path === chosen) ? chosen : BOOK_VIEW;
}

/** The HTML output of the last build, if any. */
export function htmlOutput(builds: BuildOutput[]): BuildOutput | undefined
{
    return builds.find((output) => output.format === HTML_FORMAT);
}

/** The output's file name, "salt-road.pdf". */
export function outputFileName(output: BuildOutput): string
{
    return output.path.slice(output.path.lastIndexOf("/") + 1);
}

/** The address of a build output: served by the live server, or next to the static dashboard's folder. */
export function outputAddress(output: BuildOutput, live: boolean): string
{
    const name = encodeURIComponent(outputFileName(output));
    return live ? `${BUILD_FILES_URL}${name}` : `${STATIC_BUILD_FOLDER}${name}`;
}

/**
 * The book frame's address with the chapter as fragment: the live preview at its version, or the last HTML build in the
 * static copy; null when the static copy has no HTML build.
 */
export function bookFrameSource({ live, version, builds, anchor }: BookSource): string | null
{
    const fragment = anchor ? `#${encodeURIComponent(anchor)}` : "";

    if (live) {
        return `${BOOK_PREVIEW_URL}?v=${version}${fragment}`;
    }

    const html = htmlOutput(builds);
    return html ? `${outputAddress(html, false)}${fragment}` : null;
}

/** The line under the toolbar when an output is older than the project; null when it is current. */
export function staleLine(output: BuildOutput, translator: Translator): string | null
{
    if (output.chaptersBehind > 0) {
        return translator.translate("manuscript.staleChapters", { count: output.chaptersBehind });
    }

    return output.stale ? translator.translate("manuscript.staleBook") : null;
}
