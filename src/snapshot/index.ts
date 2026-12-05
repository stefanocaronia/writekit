import { readFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { parseDocument } from "yaml";
import { fileExists } from "../support/fs-utils.js";
import { countWords } from "../support/words.js";
import { writekitVersion } from "../support/version.js";
import { loadChapters, type Chapter } from "../project/parse.js";
import { loadType, hasType, type ProjectType } from "../project/project-type.js";
import { computeStats, chapterStats, type ChapterStats, type ProjectStats } from "../project/stats.js";
import { compareWithLastBuild, type BuildChanges } from "../project/changelog.js";
import type { CheckIssue } from "../project/schema.js";
import { checkProject } from "../check/index.js";
import { markdownFiles, readMarkdown } from "../project/markdown-files.js";
import { loadOutlineChapters, type OutlineChapter } from "../project/outline.js";
import { loadTimeline, eventChapterNumber, type TimelineEvent } from "../project/timeline.js";
import { loadPlanningDocuments, type PlanningDocument } from "../project/planning-documents.js";
import { loadCollections, type Collection } from "../project/collections.js";
import { loadBuildOutputs, type BuildOutput } from "../project/build-outputs.js";
import { loadReferenceMaterial, type ProjectFile } from "../project/reference-material.js";
import { loadTranslations, loadTranslationSource, type TranslationProgress, type TranslationSource } from "../project/translation-progress.js";
import { chapterAnchor } from "../formats/html.js";
import { loadBookDetails, type BookDetails, type BookExtension } from "../formats/book-details.js";
import { buildNavigation, type NavigationItem } from "./navigation.js";

export { loadOutlineChapters, type OutlineChapter } from "../project/outline.js";
export { loadTimeline, type TimelineEvent } from "../project/timeline.js";
export { loadPlanningDocuments, type PlanningDocument, type PlanningDocumentState } from "../project/planning-documents.js";
export { referenceEntries, referenceValues, normalizedReference, collectKeyValues, type ReferenceEntry } from "../project/references.js";
export {
    loadCollections,
    type Collection,
    type CollectionEntry,
    type CollectionSection,
    type CollectionReference,
    type CollectionAppearance,
} from "../project/collections.js";
export { loadBuildOutputs, type BuildOutput } from "../project/build-outputs.js";
export { buildNavigation, type NavigationItem, type NavigationKind, type NavigationCounts } from "./navigation.js";
export { compareWithLastBuild, type BuildChanges, type ChangedChapter, type UpdatedChapter } from "../project/changelog.js";
export { loadReferenceMaterial } from "../project/reference-material.js";
export { loadTranslations, loadTranslationSource } from "../project/translation-progress.js";
export { loadBookDetails } from "../formats/book-details.js";

/** A file listed by the snapshot but not read, such as the reference material. */
export type SnapshotFile = ProjectFile;
/** How the book is set up: config, cover, typography, theme, print preset, formats and the extensions available. */
export type SnapshotBook = BookDetails;
/** A type, format, preset or theme available to the project. */
export type SnapshotPlugin = BookExtension;
/** A translation project inside `translations/` and its progress. */
export type SnapshotTranslation = TranslationProgress;
/** The project this one translates, when it is a translation. */
export type SnapshotTranslationSource = TranslationSource;

export interface SnapshotChapter extends ChapterStats {
    pov?: string;
    /** 1-based number of the chapter's part, when the manuscript has parts. */
    partNumber?: number;
    /** The id of the chapter's section in the HTML book, e.g. `chapter-3`. */
    anchor: string;
    /** The chapter's frontmatter as written. */
    frontmatter: Record<string, unknown>;
    /** Issues whose `file` is this chapter. */
    issues: number;
}

export interface SnapshotOutlineChapter extends OutlineChapter {
    /** A manuscript chapter with this number exists. */
    written: boolean;
}

export interface SnapshotTimelineEvent extends TimelineEvent {
    /** 1-based position in timeline.yaml. */
    position: number;
    /** The chapter the event names, parsed with the validator's rule; null when empty or not a number. */
    chapterNumber: number | null;
}

export interface SnapshotNote {
    path: string;
    title: string;
    words: number;
    /** The note's frontmatter as written; empty when it has none. */
    frontmatter: Record<string, unknown>;
    /** The Markdown under any frontmatter. */
    body: string;
    modifiedAt: string;
}

export interface SnapshotProject {
    title: string;
    subtitle?: string;
    authors: string[];
    type: string;
    /** The type definition's `name`, e.g. "Novel". */
    typeLabel: string;
    language: string;
    theme: string;
    /** The configured print preset, or the type's default. */
    printPreset: string | null;
}

/** Everything a reader such as the dashboard shows about a project, JSON-serialisable. */
export interface ProjectSnapshot {
    generatedAt: string;
    writekitVersion: string;
    project: SnapshotProject;
    navigation: NavigationItem[];
    /** The planning documents: the type's files, then the other files of outline/. */
    documents: PlanningDocument[];
    chapters: SnapshotChapter[];
    outline: SnapshotOutlineChapter[];
    collections: Collection[];
    timeline: SnapshotTimelineEvent[];
    notes: SnapshotNote[];
    /** The files directly inside reference/, listed only; empty when the type has no such folder. */
    reference: SnapshotFile[];
    /** Null when config.yaml cannot be read. */
    book: SnapshotBook | null;
    /** The translation projects inside translations/. */
    translations: SnapshotTranslation[];
    /** Set when this project is itself a translation (it has translation.yaml). */
    translationOf: SnapshotTranslationSource | null;
    stats: ProjectStats | null;
    check: { errors: number; warnings: number; issues: CheckIssue[] };
    builds: BuildOutput[];
    /** Changes since the last build; null before the first one. */
    changes: BuildChanges | null;
}

const DEFAULT_TYPE = "novel";
const DEFAULT_THEME = "default";
const NOTES_FOLDER = "notes";

/**
 * Reads the whole project into one snapshot without writing anything.
 * A broken project still gives a snapshot: `check` says what is wrong and every other part falls back to an empty value.
 * Throws only when `projectDir` has no config.yaml.
 */
export async function loadProjectSnapshot(projectDir: string): Promise<ProjectSnapshot> {
    if (!(await fileExists(join(projectDir, "config.yaml")))) {
        throw new Error(`No config.yaml found in ${projectDir}`);
    }

    const config = await readConfig(projectDir);
    const typeName = stringField(config, "type") || DEFAULT_TYPE;
    const typeDef = await projectType(typeName, projectDir);
    const check = await checkSummary(projectDir);

    const chapters = await attempt(() => loadChapters(projectDir), []);
    const writtenNumbers = new Set(chapters.filter((chapter) => !chapter.sectionKind).map((chapter) => chapter.number));
    const outline = (await attempt(() => loadOutlineChapters(projectDir), []))
        .map((chapter) => ({ ...chapter, written: writtenNumbers.has(chapter.chapter) }));
    const collections = await attempt(() => loadCollections(projectDir, typeDef), []);
    const timeline = snapshotTimeline(await attempt(() => loadTimeline(projectDir), []));
    const documents = await attempt(() => loadPlanningDocuments(projectDir, typeDef), []);
    const notes = await attempt(() => loadNotes(projectDir), []);
    const builds = await attempt(() => loadBuildOutputs(projectDir, chapters), []);
    const book = await attempt(() => loadBookDetails(projectDir), null);
    const translations = await attempt(() => loadTranslations(projectDir), []);
    const translationOf = await attempt(() => loadTranslationSource(projectDir), null);

    return {
        generatedAt: new Date().toISOString(),
        writekitVersion,
        project: projectSummary(config, typeName, typeDef),
        navigation: buildNavigation(typeDef, {
            documents: documents.length,
            chapters: chapters.filter((chapter) => !chapter.sectionKind).length,
            outlineChapters: outline.length,
            timelineEvents: timeline.length,
            collections,
            notes: notes.length,
            issues: check.issues.length,
            builds: builds.length,
            book: book !== null,
            translations: translations.length,
            isTranslation: translationOf !== null,
        }),
        documents,
        chapters: await attempt(() => snapshotChapters(projectDir, chapters, check.issues), []),
        outline,
        collections,
        timeline,
        notes,
        reference: await attempt(() => loadReferenceMaterial(projectDir, typeDef), []),
        book,
        translations,
        translationOf,
        stats: await attempt(() => computeStats(projectDir), null),
        check,
        builds,
        changes: await attempt(() => compareWithLastBuild(projectDir, chapters), null),
    };
}

/** The value of `load`, or `fallback` when it throws: one broken part must not hide the others. */
async function attempt<T>(load: () => Promise<T>, fallback: T): Promise<T> {
    try {
        return await load();
    } catch {
        return fallback;
    }
}

/** config.yaml as far as it can be read: invalid YAML keeps what parsed, anything but a mapping reads as empty. */
async function readConfig(projectDir: string): Promise<Record<string, unknown>> {
    const raw = await readFile(join(projectDir, "config.yaml"), "utf-8");

    try {
        const data: unknown = parseDocument(raw).toJS();
        return data !== null && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
    } catch {
        return {};
    }
}

function stringField(config: Record<string, unknown>, field: string): string {
    const value = config[field];
    return typeof value === "string" ? value.trim() : "";
}

/** The configured type, or the default one when it is unknown or cannot be loaded, as `wk check` does. */
async function projectType(typeName: string, projectDir: string): Promise<ProjectType> {
    try {
        if (await hasType(typeName, projectDir)) {
            return await loadType(typeName, projectDir);
        }
    } catch {
        // An unreadable type definition is reported by the check.
    }

    return loadType(DEFAULT_TYPE);
}

async function checkSummary(projectDir: string): Promise<ProjectSnapshot["check"]> {
    let issues: CheckIssue[];

    try {
        issues = (await checkProject(projectDir)).issues;
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        issues = [{ level: "error", message: `The check could not run: ${reason}`, code: "check.failed", area: "other" }];
    }

    return {
        errors: issues.filter((issue) => issue.level === "error").length,
        warnings: issues.filter((issue) => issue.level === "warning").length,
        issues,
    };
}

function projectSummary(config: Record<string, unknown>, typeName: string, typeDef: ProjectType): SnapshotProject {
    const author = config.author;
    const authors = (Array.isArray(author) ? author : [author])
        .filter((name): name is string => typeof name === "string" && name.trim().length > 0);
    const project: SnapshotProject = {
        title: stringField(config, "title"),
        authors,
        type: typeName,
        typeLabel: typeDef.name,
        language: stringField(config, "language"),
        theme: stringField(config, "theme") || DEFAULT_THEME,
        printPreset: stringField(config, "print_preset") || typeDef.default_preset || null,
    };

    const subtitle = stringField(config, "subtitle");
    if (subtitle) {
        project.subtitle = subtitle;
    }

    return project;
}

/** The events with their position in timeline.yaml; entries that are not mappings are left out but keep the numbering. */
function snapshotTimeline(events: TimelineEvent[]): SnapshotTimelineEvent[] {
    const snapshotEvents: SnapshotTimelineEvent[] = [];

    events.forEach((event, index) => {
        if (event !== null && typeof event === "object" && !Array.isArray(event)) {
            snapshotEvents.push({ ...event, position: index + 1, chapterNumber: eventChapterNumber(event.chapter) });
        }
    });

    return snapshotEvents;
}

async function snapshotChapters(projectDir: string, chapters: Chapter[], issues: CheckIssue[]): Promise<SnapshotChapter[]> {
    const snapshotChapters: SnapshotChapter[] = [];

    for (const [index, chapter] of chapters.entries()) {
        const { data } = await readMarkdown(projectDir, chapter.path);
        const snapshotChapter: SnapshotChapter = {
            ...chapterStats(chapter),
            anchor: chapterAnchor(index),
            frontmatter: data,
            issues: issues.filter((issue) => issue.file === chapter.path).length,
        };

        if (typeof chapter.pov === "string") {
            snapshotChapter.pov = chapter.pov;
        }

        if (chapter.partNumber !== undefined) {
            snapshotChapter.partNumber = chapter.partNumber;
        }

        snapshotChapters.push(snapshotChapter);
    }

    return snapshotChapters;
}

/** The `.md` files of `notes/` with their Markdown, titled by their first `# ` heading or their file name. */
async function loadNotes(projectDir: string): Promise<SnapshotNote[]> {
    const notes: SnapshotNote[] = [];

    for (const file of await markdownFiles(join(projectDir, NOTES_FOLDER))) {
        const path = `${NOTES_FOLDER}/${file}`;
        const { data, body } = await readMarkdown(projectDir, path);
        const heading = body.match(/^# (.+)$/m);
        notes.push({
            path,
            title: heading ? heading[1].trim() : basename(file, ".md"),
            words: countWords(body),
            frontmatter: data,
            body,
            modifiedAt: (await stat(join(projectDir, path))).mtime.toISOString(),
        });
    }

    return notes;
}
