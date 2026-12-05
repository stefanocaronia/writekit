import { readdir } from "node:fs/promises";
import { join, extname } from "node:path";
import { loadConfig, loadChapters, loadContributors, type Chapter, type SectionKind } from "./parse.js";
import { loadType, hasType, type ProjectType } from "./project-type.js";
import { countWords } from "../support/words.js";

export interface ChapterStats {
    number: number;
    title: string;
    path: string;
    words: number;
    draft?: number;
    part?: string;
    sectionKind?: SectionKind;
}

export interface DraftStats {
    /** Chapters with a valid draft number. */
    tracked: number;
    /** Chapters that can carry a draft (numbered, not section files). */
    total: number;
    latest: number | null;
    average: number | null;
    /** Draft number → how many chapters are at it. */
    distribution: Record<string, number>;
}

export interface ProjectStats {
    title: string;
    authors: string[];
    type: string;
    language: string;
    chapters: ChapterStats[];
    totalWords: number;
    readingMinutes: number;
    /** Words per chapter, rounded. */
    averageWords: number;
    /** Coefficient of variation of chapter length, percent, rounded. */
    variation: number;
    balance: "balanced" | "uneven" | "very-uneven";
    drafts: DraftStats;
    /** Markdown files directly inside each folder the project type declares (all of `typeDef.dirs` except build, assets and manuscript). */
    folders: Record<string, number>;
    contributors: number;
    frequentWords: { word: string; count: number }[];
}

const WORDS_PER_MINUTE = 250;
const FREQUENT_WORDS_LIMIT = 15;
/** Below this many words the frequency list says nothing useful. */
const FREQUENT_WORDS_MINIMUM_TEXT = 100;
const BALANCED_VARIATION = 30;
const UNEVEN_VARIATION = 60;
const UNCOUNTED_FOLDERS = new Set(["build", "assets", "manuscript"]);

const STOP_WORDS = new Set([
    // English
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
    "of", "with", "by", "from", "is", "was", "are", "were", "be", "been",
    "it", "its", "this", "that", "he", "she", "his", "her", "they", "them",
    "i", "you", "we", "my", "your", "not", "no", "so", "as", "if", "had",
    "has", "have", "do", "did", "will", "would", "could", "should",
    // Italian
    "il", "lo", "la", "le", "li", "gli", "un", "uno", "una", "di", "del",
    "della", "dei", "delle", "da", "dal", "dalla", "in", "nel", "nella",
    "che", "non", "si", "per", "con", "su", "era", "sono", "come", "più",
    "anche", "ma", "poi", "se", "io", "tu", "lui", "lei", "noi", "loro",
    "mi", "ti", "ci", "vi", "al", "alla", "ai", "alle", "è",
    // French
    "le", "la", "les", "un", "une", "des", "de", "du", "et", "en", "est",
    "que", "qui", "dans", "pour", "pas", "sur", "avec", "ce", "je", "il",
    // Spanish
    "el", "la", "los", "las", "un", "una", "de", "del", "en", "que", "es",
    "por", "con", "se", "no", "al", "lo", "su", "para",
    // German
    "der", "die", "das", "ein", "eine", "und", "in", "ist", "von", "zu",
    "den", "mit", "auf", "für", "nicht", "sich", "es", "als",
]);

/** Minutes needed to read `words` words. */
export function readingMinutes(words: number): number {
    return Math.ceil(words / WORDS_PER_MINUTE);
}

/** Reading time as `wk stats` prints it: `45 min`, `2h`, `2h 5m`. */
export function formatReadingTime(minutes: number): string {
    if (minutes < 60) {
        return `${minutes} min`;
    }

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

/** The most frequent words longer than two letters, stop words excluded, most frequent first. */
export function wordFrequency(text: string, limit = FREQUENT_WORDS_LIMIT): { word: string; count: number }[] {
    const words = text.toLowerCase().replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter((word) => word.length > 2);
    const frequency = new Map<string, number>();

    for (const word of words) {
        if (STOP_WORDS.has(word)) {
            continue;
        }

        frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }

    return [...frequency.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([word, count]) => ({ word, count }));
}

async function countMarkdownFiles(dir: string): Promise<number> {
    try {
        const files = await readdir(dir);
        return files.filter((file) => extname(file) === ".md").length;
    } catch {
        return 0;
    }
}

async function projectType(typeName: string, projectDir: string): Promise<ProjectType> {
    return await hasType(typeName, projectDir) ? loadType(typeName, projectDir) : loadType("novel");
}

async function folderCounts(projectDir: string, typeDef: ProjectType): Promise<Record<string, number>> {
    const folders: Record<string, number> = {};

    for (const dir of typeDef.dirs) {
        if (UNCOUNTED_FOLDERS.has(dir)) {
            continue;
        }

        folders[dir] = await countMarkdownFiles(join(projectDir, dir));
    }

    return folders;
}

/** Number, title, path and words of one manuscript file, as `computeStats` lists it. */
export function chapterStats(chapter: Chapter): ChapterStats {
    const stats: ChapterStats = {
        number: chapter.number,
        title: chapter.title,
        path: chapter.path,
        words: countWords(chapter.body),
    };

    if (typeof chapter.draft === "number") {
        stats.draft = chapter.draft;
    }

    if (chapter.part !== undefined) {
        stats.part = chapter.part;
    }

    if (chapter.sectionKind !== undefined) {
        stats.sectionKind = chapter.sectionKind;
    }

    return stats;
}

function draftStats(chapters: Chapter[]): DraftStats {
    const draftable = chapters.filter((chapter) => chapter.number > 0 && !chapter.sectionKind);
    const drafts = draftable
        .map((chapter) => chapter.draft)
        .filter((draft): draft is number => typeof draft === "number" && Number.isInteger(draft) && draft > 0);
    const distribution: Record<string, number> = {};

    for (const draft of [...drafts].sort((a, b) => a - b)) {
        distribution[String(draft)] = (distribution[String(draft)] ?? 0) + 1;
    }

    return {
        tracked: drafts.length,
        total: draftable.length,
        latest: drafts.length > 0 ? Math.max(...drafts) : null,
        average: drafts.length > 0 ? drafts.reduce((sum, draft) => sum + draft, 0) / drafts.length : null,
        distribution,
    };
}

function variationPercent(wordCounts: number[], average: number): number {
    if (wordCounts.length === 0 || average <= 0) {
        return 0;
    }

    const variance = wordCounts.reduce((sum, words) => sum + Math.pow(words - average, 2), 0) / wordCounts.length;
    return Math.round((Math.sqrt(variance) / average) * 100);
}

function balanceOf(variation: number): ProjectStats["balance"] {
    if (variation < BALANCED_VARIATION) {
        return "balanced";
    }

    return variation < UNEVEN_VARIATION ? "uneven" : "very-uneven";
}

function authorList(author: string | string[] | undefined): string[] {
    if (Array.isArray(author)) {
        return author;
    }

    return author ? [author] : [];
}

export async function computeStats(projectDir: string): Promise<ProjectStats> {
    const config = await loadConfig(projectDir);
    const chapters = await loadChapters(projectDir);
    const contributors = await loadContributors(projectDir);
    const typeName = config.type || "novel";
    const typeDef = await projectType(typeName, projectDir);

    const chapterList = chapters.map(chapterStats);
    const wordCounts = chapterList.map((chapter) => chapter.words);
    const totalWords = wordCounts.reduce((sum, words) => sum + words, 0);
    const average = chapters.length > 0 ? totalWords / chapters.length : 0;
    const variation = variationPercent(wordCounts, average);
    const allText = chapters.map((chapter) => chapter.body).join("\n\n");

    return {
        title: config.title ?? "",
        authors: authorList(config.author),
        type: typeName,
        language: config.language || "",
        chapters: chapterList,
        totalWords,
        readingMinutes: readingMinutes(totalWords),
        averageWords: Math.round(average),
        variation,
        balance: balanceOf(variation),
        drafts: draftStats(chapters),
        folders: await folderCounts(projectDir, typeDef),
        contributors: contributors.length,
        frequentWords: totalWords > FREQUENT_WORDS_MINIMUM_TEXT ? wordFrequency(allText) : [],
    };
}
