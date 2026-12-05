import { readdir, readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { parseFrontmatter } from "./parse.js";

export interface MarkdownFile {
    data: Record<string, unknown>;
    body: string;
}

/** Names of the `.md` files directly inside `dir`, sorted; none when the folder is missing. */
export async function markdownFiles(dir: string): Promise<string[]> {
    try {
        const entries = await readdir(dir);
        return entries.filter((entry) => extname(entry) === ".md").sort();
    } catch {
        return [];
    }
}

/** Frontmatter and body of a project file given by its project-relative path; frontmatter that is not a mapping reads as empty. */
export async function readMarkdown(projectDir: string, path: string): Promise<MarkdownFile> {
    const content = await readFile(join(projectDir, path), "utf-8");
    const { data, body } = parseFrontmatter(content);
    const isMapping = data !== null && typeof data === "object" && !Array.isArray(data);
    return { data: isMapping ? data : {}, body };
}

/** A positive chapter number written as a number or as digits, otherwise null. */
export function chapterNumber(value: unknown): number | null {
    if (typeof value === "number" && Number.isInteger(value) && value > 0) {
        return value;
    }

    if (typeof value === "string" && /^\d+$/.test(value.trim())) {
        return Number.parseInt(value.trim(), 10);
    }

    return null;
}
