import { join } from "node:path";
import { markdownFiles, readMarkdown } from "./markdown-files.js";

export interface ReferenceEntry {
    /** The name the entry points to, trimmed. */
    target: string;
    /** The `type` of an entry written as an object, e.g. "ally". */
    kind?: string;
}

const TARGET_FIELDS = ["character", "name", "target"];

/** A string, a list of strings, or a list of objects naming their target in `character`, `name` or `target`. */
export function referenceEntries(value: unknown): ReferenceEntry[] {
    if (typeof value === "string" && value.trim()) {
        return [{ target: value.trim() }];
    }

    if (!Array.isArray(value)) {
        return [];
    }

    const entries: ReferenceEntry[] = [];
    for (const item of value) {
        if (typeof item === "string" && item.trim()) {
            entries.push({ target: item.trim() });
            continue;
        }

        if (!isPlainObject(item)) {
            continue;
        }

        const target = TARGET_FIELDS
            .map((field) => item[field])
            .find((candidate): candidate is string => typeof candidate === "string" && candidate.trim().length > 0);
        if (!target) {
            continue;
        }

        const entry: ReferenceEntry = { target: target.trim() };
        if (typeof item.type === "string" && item.type.trim()) {
            entry.kind = item.type.trim();
        }

        entries.push(entry);
    }

    return entries;
}

/** The names a frontmatter field points to; see `referenceEntries`. */
export function referenceValues(value: unknown): string[] {
    return referenceEntries(value).map((entry) => entry.target);
}

/** The form in which a reference and a key are compared: trimmed and lower-case. */
export function normalizedReference(value: string): string {
    return value.trim().toLowerCase();
}

/** The normalized values of `field` across the `.md` files directly inside `folder`. */
export async function collectKeyValues(projectDir: string, folder: string, field: string): Promise<Set<string>> {
    const values = new Set<string>();

    for (const file of await markdownFiles(join(projectDir, folder))) {
        const { data } = await readMarkdown(projectDir, `${folder}/${file}`);
        const value = data[field];
        if (typeof value === "string" && value.trim()) {
            values.add(normalizedReference(value));
        }
    }

    return values;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}
