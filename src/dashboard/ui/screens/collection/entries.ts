import type { ChapterEntry, Collection, CollectionEntry, OutlineEntry } from "../../data/index.ts";
import { entryName } from "../../navigation/index.ts";

/** The order of the entry list. */
export type EntryOrder = "presence" | "name";

/** The value that stands for an entry next to its name, such as a character's role. */
export interface PrimaryAttribute
{
    field: string;
    value: string;
}

/** A run of chapter numbers: one chapter when `from` equals `to`. */
export interface ChapterRange
{
    from: number;
    to: number;
}

/** How the presence strip draws its chapters: a cell each, thin cells, or one proportion bar. */
export type StripMode = "cells" | "dense" | "bar";

/** A chapter that names an entry, as a chip shows it. */
export interface AppearanceChapter
{
    path: string;
    number: number;
    title: string;
    /** The anchor of a manuscript chapter in the book; none for an outline chapter. */
    anchor?: string;
}

/** The chapters that name an entry, by where they are. */
export interface AppearanceGroups
{
    manuscript: AppearanceChapter[];
    outline: AppearanceChapter[];
}

/** Above this many entries the list gets a filter field. */
export const FILTER_THRESHOLD = 8;

// The longest value that still reads as a short attribute ("protagonist", "harbour town").
const PRIMARY_ATTRIBUTE_LENGTH = 28;
const DENSE_STRIP_THRESHOLD = 40;
const BAR_STRIP_THRESHOLD = 120;

/**
 * Whether the entries are people. The type definition's icon is a presentation hint: `characters` or `character` means
 * "these are people", and their entries get an avatar with initials; every other collection gets its icon as the mark.
 */
export function isPeople(collection: Pick<Collection, "icon">): boolean
{
    return collection.icon === "characters" || collection.icon === "character";
}

/** The first field of the frontmatter, in the order written, other than the key, whose value is a short text. */
export function primaryAttribute(entry: Pick<CollectionEntry, "data">, keyField: string | null): PrimaryAttribute | null
{
    for (const [field, value] of Object.entries(entry.data)) {
        if (field === keyField || typeof value !== "string") {
            continue;
        }

        const text = value.trim();

        if (text && [...text].length <= PRIMARY_ATTRIBUTE_LENGTH) {
            return { field, value: text };
        }
    }

    return null;
}

/** The numbers of the numbered chapters, in order, each once. */
export function chapterNumbers(chapters: ChapterEntry[]): number[]
{
    return [...new Set(chapters.filter((chapter) => !chapter.sectionKind).map((chapter) => chapter.number))].sort((a, b) => a - b);
}

/** The chapter numbers an entry appears in, manuscript and outline alike, in order, each once. */
export function entryChapters(entry: Pick<CollectionEntry, "appearsIn">): number[]
{
    const numbers = entry.appearsIn.map((appearance) => appearance.chapter).filter((chapter): chapter is number => chapter !== null);
    return [...new Set(numbers)].sort((a, b) => a - b);
}

/** True when at least one entry of the collection appears somewhere. */
export function hasAppearances(collection: Pick<Collection, "entries">): boolean
{
    return collection.entries.some((entry) => entry.appearsIn.length > 0);
}

/** Runs of consecutive numbers: three or more make a range; two stay two numbers, as "1, 2" reads better than "1–2". */
export function compactRanges(numbers: number[]): ChapterRange[]
{
    const sorted = [...new Set(numbers)].sort((a, b) => a - b);
    const ranges: ChapterRange[] = [];
    let start = 0;

    for (let index = 1; index <= sorted.length; index++) {
        if (index < sorted.length && sorted[index] === sorted[index - 1] + 1) {
            continue;
        }

        const from = sorted[start];
        const to = sorted[index - 1];

        if (to - from === 1) {
            ranges.push({ from, to: from }, { from: to, to });
        } else {
            ranges.push({ from, to });
        }

        start = index;
    }

    return ranges;
}

/** A cell per chapter up to 40 chapters, thin cells without gaps up to 120, one proportion bar beyond. */
export function stripMode(chapterCount: number): StripMode
{
    if (chapterCount > BAR_STRIP_THRESHOLD) {
        return "bar";
    }

    return chapterCount > DENSE_STRIP_THRESHOLD ? "dense" : "cells";
}

/** The order to start with: most present first when entries appear somewhere, else by name. */
export function defaultOrder(collection: Pick<Collection, "entries">): EntryOrder
{
    return hasAppearances(collection) ? "presence" : "name";
}

/** Both orders make sense when entries appear somewhere and there is more than one to order. */
export function offersBothOrders(collection: Pick<Collection, "entries">): boolean
{
    return hasAppearances(collection) && collection.entries.length > 1;
}

/** The entries in `order`: by distinct chapters, most first, ties by name; or by name, as the language sorts. */
export function sortEntries(entries: CollectionEntry[], order: EntryOrder, language: string): CollectionEntry[]
{
    const compareNames = nameComparer(language);
    const byName = (a: CollectionEntry, b: CollectionEntry) => compareNames(a.key, b.key);

    if (order === "name") {
        return [...entries].sort(byName);
    }

    return [...entries].sort((a, b) => entryChapters(b).length - entryChapters(a).length || byName(a, b));
}

/** Text as the filter compares it: without accents and case, "Élodie" → "elodie". */
export function matchable(text: string): string
{
    return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** The entries whose name or primary attribute contains the query, ignoring case and accents; all of them for an empty query. */
export function filterEntries(entries: CollectionEntry[], query: string, keyField: string | null): CollectionEntry[]
{
    const wanted = matchable(query.trim());

    if (!wanted) {
        return entries;
    }

    return entries.filter((entry) => {
        const attribute = primaryAttribute(entry, keyField)?.value ?? "";
        return matchable(entry.key).includes(wanted) || matchable(attribute).includes(wanted);
    });
}

/** The entry the address names by file name; else the first one. */
export function selectedEntry(entries: CollectionEntry[], name: string | undefined): CollectionEntry | undefined
{
    return entries.find((entry) => name !== undefined && entryName(entry.path) === name) ?? entries[0];
}

/** The frontmatter as written, without the key field (the entry's title) and the fields shown as relationships. */
export function frontmatterFields(entry: CollectionEntry, keyField: string | null): Record<string, unknown>
{
    const referenceFields = new Set(entry.references.map((reference) => reference.field));
    return Object.fromEntries(Object.entries(entry.data).filter(([field]) => field !== keyField && !referenceFields.has(field)));
}

/** The manuscript and outline chapters that name the entry, each once per group, in chapter order. */
export function appearanceGroups(entry: Pick<CollectionEntry, "appearsIn">, chapters: ChapterEntry[], outline: OutlineEntry[]): AppearanceGroups
{
    const manuscript = new Map<string, AppearanceChapter>();
    const outlined = new Map<string, AppearanceChapter>();

    for (const appearance of entry.appearsIn) {
        const chapter = chapters.find((candidate) => candidate.path === appearance.path);

        if (chapter && !chapter.sectionKind) {
            manuscript.set(chapter.path, { path: chapter.path, number: chapter.number, title: chapter.title, anchor: chapter.anchor });
            continue;
        }

        const planned = outline.find((candidate) => candidate.path === appearance.path);

        if (planned && typeof planned.chapter === "number") {
            outlined.set(planned.path, { path: planned.path, number: planned.chapter, title: planned.title });
        }
    }

    const inOrder = (group: Map<string, AppearanceChapter>) => [...group.values()].sort((a, b) => a.number - b.number);
    return { manuscript: inOrder(manuscript), outline: inOrder(outlined) };
}

function nameComparer(language: string): (a: string, b: string) => number
{
    try {
        return new Intl.Collator(language).compare;
    } catch {
        return new Intl.Collator("en").compare;
    }
}
