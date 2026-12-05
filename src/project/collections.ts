import { basename, join } from "node:path";
import { loadChapters } from "./parse.js";
import type { FrontmatterSchema, ProjectType } from "./project-type.js";
import { countWords } from "../support/words.js";
import { chapterNumber, markdownFiles, readMarkdown, type MarkdownFile } from "./markdown-files.js";
import { collectKeyValues, normalizedReference, referenceEntries } from "./references.js";

export interface CollectionSection {
    heading: string;
    words: number;
}

export interface CollectionReference {
    field: string;
    label: string;
    target: string;
    /** The `type` of a relationship entry written as an object, e.g. "ally". */
    kind?: string;
    /** Whether an entry with that key exists in one of the target folders. */
    resolved: boolean;
}

export interface CollectionAppearance {
    /** File that names this entry, e.g. "manuscript/07-low-tide.md". */
    path: string;
    chapter: number | null;
    field: string;
}

export interface CollectionEntry {
    path: string;
    /** Value of the folder's key field, or the file name without extension. */
    key: string;
    data: Record<string, unknown>;
    /** The Markdown under the frontmatter, as written. */
    body: string;
    words: number;
    sections: CollectionSection[];
    references: CollectionReference[];
    appearsIn: CollectionAppearance[];
}

export interface Collection {
    folder: string;
    label: string;
    icon: string | null;
    keyField: string | null;
    entries: CollectionEntry[];
}

const MANUSCRIPT_FOLDER = "manuscript";
const OUTLINE_FOLDER = "outline/chapters";
const NOT_COLLECTIONS = new Set([MANUSCRIPT_FOLDER, OUTLINE_FOLDER]);
const SECTION_HEADING = /^## (.+)$/;
const SUBHEADING_MARKS = /^#{3,}\s+/;

/**
 * Every folder of the type's schemas except the manuscript and the outline chapters, in the type's order.
 * A declared folder that does not exist gives an empty collection.
 */
export async function loadCollections(projectDir: string, typeDef: ProjectType): Promise<Collection[]> {
    const keyValues = new Map<string, Set<string>>();
    const keysOf = async (folder: string): Promise<Set<string>> => {
        let values = keyValues.get(folder);
        if (!values) {
            const key = typeDef.schemas[folder]?.key;
            values = key ? await collectKeyValues(projectDir, folder, key) : new Set<string>();
            keyValues.set(folder, values);
        }
        return values;
    };

    const collections: Collection[] = [];
    for (const [folder, schema] of Object.entries(typeDef.schemas)) {
        if (NOT_COLLECTIONS.has(folder)) {
            continue;
        }

        const entries: CollectionEntry[] = [];
        for (const file of await markdownFiles(join(projectDir, folder))) {
            const path = `${folder}/${file}`;
            const markdown = await readMarkdown(projectDir, path);
            entries.push(await collectionEntry(path, markdown, schema, keysOf));
        }

        collections.push({
            folder,
            label: schema.label ?? folderLabel(folder),
            icon: schema.icon ?? null,
            keyField: schema.key ?? null,
            entries,
        });
    }

    addAppearances(collections, await referringFiles(projectDir, typeDef));
    return collections;
}

/** A file that may name collection entries: a manuscript chapter or an outline chapter. */
interface ReferringFile {
    path: string;
    chapter: number | null;
    data: Record<string, unknown>;
    schema: FrontmatterSchema;
}

async function collectionEntry(
    path: string,
    { data, body }: MarkdownFile,
    schema: FrontmatterSchema,
    keysOf: (folder: string) => Promise<Set<string>>,
): Promise<CollectionEntry> {
    const references: CollectionReference[] = [];

    for (const [field, target] of Object.entries(schema.references ?? {})) {
        const known = await Promise.all(target.to.map(keysOf));
        for (const entry of referenceEntries(data[field])) {
            const reference: CollectionReference = {
                field,
                label: target.label,
                target: entry.target,
                resolved: known.some((values) => values.has(normalizedReference(entry.target))),
            };
            if (entry.kind !== undefined) {
                reference.kind = entry.kind;
            }
            references.push(reference);
        }
    }

    return {
        path,
        key: entryKey(path, data, schema.key),
        data,
        body,
        words: countWords(body),
        sections: bodySections(body),
        references,
        appearsIn: [],
    };
}

function entryKey(path: string, data: Record<string, unknown>, keyField: string | undefined): string {
    const value = keyField ? data[keyField] : undefined;
    return typeof value === "string" && value.trim() ? value.trim() : basename(path, ".md");
}

/** The `## ` headings of `body`, each with the words written under it up to the next one. */
function bodySections(body: string): CollectionSection[] {
    const sections: CollectionSection[] = [];

    for (const line of body.split(/\r?\n/)) {
        const heading = line.match(SECTION_HEADING);
        if (heading) {
            sections.push({ heading: heading[1].trim(), words: 0 });
            continue;
        }

        const current = sections[sections.length - 1];
        if (current) {
            current.words += countWords(line.replace(SUBHEADING_MARKS, ""));
        }
    }

    return sections;
}

function folderLabel(folder: string): string {
    const name = folder.split("/").pop() ?? folder;
    return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Manuscript chapters (inside parts too, section files excluded) and outline chapters whose schema declares references. */
async function referringFiles(projectDir: string, typeDef: ProjectType): Promise<ReferringFile[]> {
    const files: ReferringFile[] = [];
    const manuscriptSchema = typeDef.schemas[MANUSCRIPT_FOLDER];
    const outlineSchema = typeDef.schemas[OUTLINE_FOLDER];

    if (manuscriptSchema?.references) {
        for (const chapter of await loadChapters(projectDir)) {
            if (chapter.sectionKind) {
                continue;
            }

            const { data } = await readMarkdown(projectDir, chapter.path);
            files.push({ path: chapter.path, chapter: chapterNumber(chapter.number), data, schema: manuscriptSchema });
        }
    }

    if (outlineSchema?.references) {
        for (const file of await markdownFiles(join(projectDir, OUTLINE_FOLDER))) {
            const path = `${OUTLINE_FOLDER}/${file}`;
            const { data } = await readMarkdown(projectDir, path);
            files.push({ path, chapter: chapterNumber(data.chapter), data, schema: outlineSchema });
        }
    }

    return files;
}

/** Fills `appearsIn` of the entries whose key a referring file names; only folders with a key field can be named. */
function addAppearances(collections: Collection[], files: ReferringFile[]): void {
    const entriesByKey = new Map<string, Map<string, CollectionEntry[]>>();
    for (const collection of collections) {
        const index = new Map<string, CollectionEntry[]>();
        for (const entry of collection.entries) {
            const value = collection.keyField ? entry.data[collection.keyField] : undefined;
            if (typeof value !== "string" || !value.trim()) {
                continue;
            }

            const key = normalizedReference(value);
            index.set(key, [...(index.get(key) ?? []), entry]);
        }
        entriesByKey.set(collection.folder, index);
    }

    for (const file of files) {
        for (const [field, target] of Object.entries(file.schema.references ?? {})) {
            for (const value of referenceEntries(file.data[field])) {
                const key = normalizedReference(value.target);
                for (const folder of target.to) {
                    for (const entry of entriesByKey.get(folder)?.get(key) ?? []) {
                        const known = entry.appearsIn.some((appearance) => appearance.path === file.path && appearance.field === field);
                        if (!known) {
                            entry.appearsIn.push({ path: file.path, chapter: file.chapter, field });
                        }
                    }
                }
            }
        }
    }
}
