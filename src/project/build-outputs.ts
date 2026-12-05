import { readdir, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import type { Chapter } from "./parse.js";

export interface BuildOutput {
    /** File extension: html, epub, pdf, docx or md. */
    format: string;
    path: string;
    builtAt: string;
    sizeBytes: number;
    /** Chapters whose file changed after this output was built. */
    chaptersBehind: number;
    /** True when a chapter, config.yaml or style.yaml is newer than the output. */
    stale: boolean;
}

const BUILD_FOLDER = "build";
const OUTPUT_FORMATS = new Set(["html", "epub", "pdf", "docx", "md"]);
const SETTINGS_FILES = ["config.yaml", "style.yaml"];

/** The book files directly inside `build/`, by name; none when the folder is missing. */
export async function loadBuildOutputs(projectDir: string, chapters: Chapter[]): Promise<BuildOutput[]> {
    let entries;
    try {
        entries = await readdir(join(projectDir, BUILD_FOLDER), { withFileTypes: true });
    } catch {
        return [];
    }

    const chapterTimes = await modifiedTimes(projectDir, chapters.map((chapter) => chapter.path));
    const settingsTimes = await modifiedTimes(projectDir, SETTINGS_FILES);
    const outputs: BuildOutput[] = [];

    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        const format = extname(entry.name).slice(1).toLowerCase();
        if (!entry.isFile() || !OUTPUT_FORMATS.has(format)) {
            continue;
        }

        const path = `${BUILD_FOLDER}/${entry.name}`;
        const output = await stat(join(projectDir, path));
        const chaptersBehind = chapterTimes.filter((time) => time > output.mtimeMs).length;
        outputs.push({
            format,
            path,
            builtAt: output.mtime.toISOString(),
            sizeBytes: output.size,
            chaptersBehind,
            stale: chaptersBehind > 0 || settingsTimes.some((time) => time > output.mtimeMs),
        });
    }

    return outputs;
}

/** Modification times in milliseconds of the files that exist among `paths`. */
async function modifiedTimes(projectDir: string, paths: string[]): Promise<number[]> {
    const times: number[] = [];

    for (const path of paths) {
        try {
            times.push((await stat(join(projectDir, path))).mtimeMs);
        } catch {
            // A missing file cannot be newer than the output.
        }
    }

    return times;
}
