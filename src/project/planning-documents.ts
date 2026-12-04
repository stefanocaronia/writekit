import { readFile, stat } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { parse as parseYaml } from "yaml";
import { frontmatter } from "../support/fs-utils.js";
import { countWords } from "../support/words.js";
import { markdownFiles } from "./markdown-files.js";
import { parseFrontmatter } from "./parse.js";
import type { ProjectType } from "./project-type.js";

const OUTLINE_FOLDER = "outline";

export type PlanningDocumentState = "ok" | "sample" | "missing" | "invalid";

export interface PlanningDocument {
    /** Project-relative path, e.g. "synopsis.md", "outline/plot.md", "style.yaml". */
    path: string;
    /** File name without extension, first letter capital: "Synopsis", "Plot", "Style". */
    name: string;
    format: "markdown" | "yaml";
    /**
     * ok: readable and written by the author; sample: still the text writekit created with the project;
     * missing: declared by the type but not on disk; invalid: on disk but cannot be parsed (YAML only).
     */
    state: PlanningDocumentState;
    /** Words of the Markdown body; 0 for YAML and for missing files. */
    words: number;
    /** ISO time of the last change; null when missing. */
    modifiedAt: string | null;
    /** Markdown: the frontmatter. YAML: the parsed content when it is a mapping, else {}. */
    data: Record<string, unknown>;
    /** Markdown body without the frontmatter; "" for YAML. */
    body: string;
}

/**
 * The documents a writer plans the work with: the type's `files` in their order, then the other `.md` files of `outline/`
 * by name. Never throws for a bad file: it is listed as `missing` or `invalid`.
 */
export async function loadPlanningDocuments(projectDir: string, typeDef: ProjectType): Promise<PlanningDocument[]> {
    const declared = typeDef.files ?? [];
    const extra = (await markdownFiles(join(projectDir, OUTLINE_FOLDER)))
        .map((file) => `${OUTLINE_FOLDER}/${file}`)
        .filter((path) => !declared.includes(path));
    const documents: PlanningDocument[] = [];

    for (const path of [...declared, ...extra]) {
        documents.push(await loadPlanningDocument(projectDir, path, sampleText(typeDef, path)));
    }

    return documents;
}

async function loadPlanningDocument(projectDir: string, path: string, sample: string | null): Promise<PlanningDocument> {
    const format = isYaml(path) ? "yaml" : "markdown";
    const document: PlanningDocument = { path, name: documentName(path), format, state: "missing", words: 0, modifiedAt: null, data: {}, body: "" };
    let content: string;

    try {
        const fullPath = join(projectDir, path);
        content = await readFile(fullPath, "utf-8");
        document.modifiedAt = (await stat(fullPath)).mtime.toISOString();
    } catch {
        return document;
    }

    const isSample = sample !== null && normalized(content) === normalized(sample);
    document.state = isSample ? "sample" : "ok";

    if (format === "yaml") {
        try {
            document.data = mapping(plainJson(parseYaml(content)));
        } catch {
            document.state = "invalid";
        }

        return document;
    }

    const { data, body } = parseFrontmatter(content);
    document.data = mapping(plainJson(data));
    document.body = body;
    document.words = countWords(body);
    return document;
}

/** The text `wk init` writes for `path`, or null when the type has no sample for it. */
function sampleText(typeDef: ProjectType, path: string): string | null {
    const sample = typeDef.sample_files?.[path];

    if (!sample) {
        return null;
    }

    return sample.frontmatter ? frontmatter(sample.frontmatter, sample.body) : sample.body;
}

function normalized(text: string): string {
    return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim();
}

function isYaml(path: string): boolean {
    const extension = extname(path).toLowerCase();
    return extension === ".yaml" || extension === ".yml";
}

function documentName(path: string): string {
    const name = basename(path, extname(path));
    return name.charAt(0).toUpperCase() + name.slice(1);
}

function mapping(value: unknown): Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

/** `value` with only JSON values: dates become ISO strings, numbers that JSON cannot hold (.inf, .nan) become null. */
function plainJson(value: unknown): unknown {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }

    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }

    if (typeof value === "bigint") {
        return Number(value);
    }

    if (Array.isArray(value)) {
        return value.map(plainJson);
    }

    if (value !== null && typeof value === "object") {
        const result: Record<string, unknown> = {};

        for (const [key, child] of Object.entries(value)) {
            if (child !== undefined) {
                result[key] = plainJson(child);
            }
        }

        return result;
    }

    return value === undefined ? null : value;
}
