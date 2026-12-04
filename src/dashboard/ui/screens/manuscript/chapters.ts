import type { ChapterEntry, Collection, OutlineEntry } from "../../data/index.ts";
import type { DataLink } from "../../components/index.ts";
import type { Translator } from "../../i18n/index.ts";
import { routeHref } from "../../navigation/index.ts";
import { averageWords, numberedChapters } from "../overview/index.ts";

/** A run of rows in the chapter list: front matter, the chapters outside any part, one part, back matter. */
export type ChapterGroup =
    | { kind: "front" | "chapters" | "back"; chapters: ChapterEntry[] }
    | { kind: "part"; number: number; title: string; chapters: ChapterEntry[] };

/** How far a chapter's length is from the average of the numbered chapters, when it is notably far. */
export interface LengthNote
{
    direction: "longer" | "shorter";
    /** Rounded percent of the average. */
    percent: number;
    average: number;
}

// The back-matter kinds of src/project/parse.ts: they place a section only when no numbered chapter shows where the body is.
const BACK_MATTER_KINDS = new Set(["epilogue", "afterword", "appendix", "author_note"]);
const WORDS_PER_MINUTE = 250;
// A length note needs this many numbered chapters for the average to mean something.
const FEWEST_FOR_AVERAGE = 4;
const LONGER_FACTOR = 1.5;
const SHORTER_FACTOR = 0.5;

/**
 * The chapters as the list groups them, in book order: section files before the first numbered chapter, the numbered
 * chapters without a part, one group per part, section files after the last numbered chapter. Empty groups are left out.
 */
export function chapterGroups(chapters: ChapterEntry[]): ChapterGroup[]
{
    const first = chapters.findIndex(isNumbered);
    const front: ChapterEntry[] = [];
    const loose: ChapterEntry[] = [];
    const parts = new Map<number, { title: string; chapters: ChapterEntry[] }>();
    const back: ChapterEntry[] = [];

    chapters.forEach((chapter, index) => {
        if (!isNumbered(chapter)) {
            const before = first === -1 ? !BACK_MATTER_KINDS.has(chapter.sectionKind ?? "") : index < first;
            (before ? front : back).push(chapter);
        } else if (chapter.partNumber === undefined) {
            loose.push(chapter);
        } else {
            const part = parts.get(chapter.partNumber) ?? { title: (chapter.part ?? "").trim(), chapters: [] };
            part.chapters.push(chapter);
            parts.set(chapter.partNumber, part);
        }
    });

    const groups: ChapterGroup[] = [
        { kind: "front", chapters: front },
        { kind: "chapters", chapters: loose },
        ...[...parts.entries()].sort(([a], [b]) => a - b).map(([number, part]): ChapterGroup => ({ kind: "part", number, ...part })),
        { kind: "back", chapters: back },
    ];

    return groups.filter((group) => group.chapters.length > 0);
}

/** The chapter whose anchor the address names; else the first numbered chapter; else the first file. */
export function selectedChapter(chapters: ChapterEntry[], anchor: string | undefined): ChapterEntry | undefined
{
    return chapters.find((chapter) => anchor !== undefined && chapter.anchor === anchor) ?? chapters.find(isNumbered) ?? chapters[0];
}

/** True for a numbered chapter, false for front and back matter. */
export function isNumbered(chapter: ChapterEntry): boolean
{
    return !chapter.sectionKind;
}

/** A section file's name: its title, else its kind in the language (`section.<kind>`), else the kind as written. */
export function sectionName(chapter: ChapterEntry, translator: Translator): string
{
    return chapter.title.trim() || sectionKindName(chapter, translator);
}

/** The kind of a section file in the language, "Prologue"; the kind as written when no translation has it. */
export function sectionKindName(chapter: ChapterEntry, translator: Translator): string
{
    const kind = chapter.sectionKind ?? "";
    const key = `section.${kind}`;
    return translator.has(key) ? translator.translate(key) : kind;
}

/** Minutes to read `words` at 250 words a minute, rounded up, as `wk stats` counts them. */
export function readingMinutes(words: number): number
{
    return Math.ceil(Math.max(words, 0) / WORDS_PER_MINUTE);
}

/**
 * A note when a numbered chapter is more than 50% longer than the average of the numbered chapters, or under half of it;
 * null for section files, when fewer than four chapters make the average, or when the length is ordinary.
 */
export function lengthNote(chapter: ChapterEntry, chapters: ChapterEntry[]): LengthNote | null
{
    const numbered = numberedChapters(chapters);

    if (!isNumbered(chapter) || numbered.length < FEWEST_FOR_AVERAGE) {
        return null;
    }

    const average = averageWords(numbered);

    if (average <= 0) {
        return null;
    }

    if (chapter.words > average * LONGER_FACTOR) {
        return { direction: "longer", percent: Math.round(((chapter.words - average) / average) * 100), average };
    }

    if (chapter.words < average * SHORTER_FACTOR) {
        return { direction: "shorter", percent: Math.round(((average - chapter.words) / average) * 100), average };
    }

    return null;
}

/** The link of a frontmatter value that names an entry of a collection, ignoring case: the collection's screen. */
export function collectionLink(text: string, collections: Collection[]): DataLink | undefined
{
    const wanted = text.trim().toLocaleLowerCase();

    if (!wanted) {
        return undefined;
    }

    const collection = collections.find((candidate) => candidate.entries.some((entry) => entry.key.trim().toLocaleLowerCase() === wanted));
    return collection ? { href: routeHref({ kind: "collection", folder: collection.folder }), icon: collection.icon ?? undefined } : undefined;
}

/** The outline chapter with a numbered chapter's number; none for section files. */
export function outlineEntry(chapter: ChapterEntry, outline: OutlineEntry[]): OutlineEntry | undefined
{
    return isNumbered(chapter) ? outline.find((entry) => entry.chapter === chapter.number) : undefined;
}
