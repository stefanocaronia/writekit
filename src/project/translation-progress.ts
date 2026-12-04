import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { dirExists, fileExists } from "../support/fs-utils.js";
import { loadChapters } from "./parse.js";
import {
    countTranslationStatuses,
    getTranslationStatus,
    glossaryProgress,
    loadGlossary,
    loadTranslationConfig,
    resolveSourceDir,
    type FileStatus,
    type GlossaryProgress,
} from "./translation.js";

export type TranslationFileState = "translated" | "untranslated" | "outdated" | "missing-source";

/** One translation project and how far it has come, from the same logic as `wk translate status` and `wk translate glossary`. */
export interface TranslationProgress {
    /** Project-relative folder, e.g. "translations/en". */
    directory: string;
    language: string;
    files: { total: number; translated: number; untranslated: number; outdated: number; missingSource: number };
    /** Per file, in manuscript order; `path` is relative to the translation project, e.g. "manuscript/01-arrival.md". */
    items: { path: string; status: TranslationFileState; title: string }[];
    /** Null when the translation has no readable translation-glossary.yaml. */
    glossary: GlossaryProgress | null;
}

/** What a translation project says about the project it translates. */
export interface TranslationSource {
    sourceProject: string;
    sourceLanguage: string;
    targetLanguage: string;
}

/** Where `wk translate init` creates translation projects by default. */
const TRANSLATIONS_FOLDER = "translations";
const GLOSSARY_FILE = "translation-glossary.yaml";

const fileStates: Record<FileStatus["status"], TranslationFileState> = {
    translated: "translated",
    untranslated: "untranslated",
    outdated: "outdated",
    source_missing: "missing-source",
};

/** The translation projects inside `translations/`, by folder name; one that cannot be read is left out. */
export async function loadTranslations(projectDir: string): Promise<TranslationProgress[]> {
    const folder = join(projectDir, TRANSLATIONS_FOLDER);

    if (!(await dirExists(folder))) {
        return [];
    }

    const entries = await readdir(folder, { withFileTypes: true });
    const translations: TranslationProgress[] = [];

    for (const entry of entries.filter((candidate) => candidate.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
        try {
            translations.push(await translationProgress(projectDir, `${TRANSLATIONS_FOLDER}/${entry.name}`));
        } catch {
            // Not a translation project, or a broken one: `wk translate status` inside it says why.
        }
    }

    return translations;
}

/** The source of this project when it is itself a translation (it has translation.yaml), else null. */
export async function loadTranslationSource(projectDir: string): Promise<TranslationSource | null> {
    if (!(await fileExists(join(projectDir, "translation.yaml")))) {
        return null;
    }

    const config = await loadTranslationConfig(projectDir);
    return {
        sourceProject: textOf(config.source_project),
        sourceLanguage: textOf(config.source_language),
        targetLanguage: textOf(config.target_language),
    };
}

async function translationProgress(projectDir: string, directory: string): Promise<TranslationProgress> {
    const targetDir = join(projectDir, ...directory.split("/"));
    const config = await loadTranslationConfig(targetDir);
    const statuses = await getTranslationStatus(targetDir, resolveSourceDir(targetDir, config));
    const counts = countTranslationStatuses(statuses);

    return {
        directory,
        language: textOf(config.target_language),
        files: {
            total: statuses.length,
            translated: counts.translated,
            untranslated: counts.untranslated,
            outdated: counts.outdated,
            missingSource: counts.source_missing,
        },
        items: await manuscriptItems(targetDir, statuses),
        glossary: await glossaryOf(targetDir),
    };
}

/** The files in the order the translated book has them, titled from their frontmatter; files the book does not load come last. */
async function manuscriptItems(targetDir: string, statuses: FileStatus[]): Promise<TranslationProgress["items"]> {
    const chapters = await loadChapters(targetDir);
    const position = new Map(chapters.map((chapter, index) => [chapter.path, index]));
    const titles = new Map(chapters.map((chapter) => [chapter.path, chapter.title]));
    const ordered = [...statuses].sort((a, b) => (position.get(a.relPath) ?? chapters.length) - (position.get(b.relPath) ?? chapters.length));

    return ordered.map((fileStatus) => ({
        path: fileStatus.relPath,
        status: fileStates[fileStatus.status],
        title: titles.get(fileStatus.relPath) || fileName(fileStatus.relPath),
    }));
}

async function glossaryOf(targetDir: string): Promise<GlossaryProgress | null> {
    if (!(await fileExists(join(targetDir, GLOSSARY_FILE)))) {
        return null;
    }

    try {
        return glossaryProgress(await loadGlossary(targetDir));
    } catch {
        return null;
    }
}

function fileName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1).replace(/\.md$/, "");
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value : "";
}
