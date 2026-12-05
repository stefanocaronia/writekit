import type { BuildOutput } from "../../data/index.ts";
import { outputAddress, outputFileName } from "../manuscript/index.ts";

/** How the "Open" link of an output behaves. */
export interface OutputLink
{
    href: string;
    /** HTML and PDF open in a new tab, which the browser shows; any other format downloads under its own name. */
    target: "tab" | "download";
    fileName: string;
}

// The formats a browser shows by itself.
const SHOWN_IN_BROWSER = new Set(["html", "pdf"]);

/** Where an output opens: the live server's file, or the file next to the static copy's folder. */
export function outputLink(output: BuildOutput, live: boolean): OutputLink
{
    return {
        href: outputAddress(output, live),
        target: SHOWN_IN_BROWSER.has(output.format.toLowerCase()) ? "tab" : "download",
        fileName: outputFileName(output),
    };
}

/** Each configured format with whether an output of it exists in `build/`, in the configured order. */
export function configuredFormats(formats: string[], builds: BuildOutput[]): { format: string; built: boolean }[]
{
    const built = new Set(builds.map((output) => output.format.toLowerCase()));
    return formats.map((format) => ({ format, built: built.has(format.toLowerCase()) }));
}
