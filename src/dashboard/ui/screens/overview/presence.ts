import type { Collection, CollectionEntry } from "../../data/index.ts";

export interface PresentEntry
{
    name: string;
    /** Distinct chapters the entry appears in. */
    chapters: number;
}

export interface MostPresent
{
    collection: Collection;
    entries: PresentEntry[];
}

const SHOWN_ENTRIES = 4;

/** The collection whose entries appear in the most chapters, with its top four entries; null when nothing appears anywhere. */
export function mostPresent(collections: Collection[]): MostPresent | null
{
    let best: MostPresent | null = null;
    let bestTotal = 0;

    for (const collection of collections) {
        const entries = collection.entries
            .map((entry) => ({ name: entry.key, chapters: chapterCount(entry) }))
            .filter((entry) => entry.chapters > 0);
        const total = entries.reduce((sum, entry) => sum + entry.chapters, 0);

        if (total > bestTotal) {
            bestTotal = total;
            best = { collection, entries: entries.sort((a, b) => b.chapters - a.chapters).slice(0, SHOWN_ENTRIES) };
        }
    }

    return best;
}

function chapterCount(entry: CollectionEntry): number
{
    return new Set(entry.appearsIn.map((appearance) => appearance.chapter).filter((chapter) => chapter !== null)).size;
}
