import type { BuildChanges, ChapterEntry } from "../../data/index.ts";

export type ChangeKind = "added" | "removed" | "modified";

export interface ChangeRow
{
    kind: ChangeKind;
    /** "14 · Ashes at Dawn" when the file name carries the chapter number. */
    title: string;
    /** Words gained or lost, when known. */
    delta?: number;
}

/** The changes as rows: added, then removed, then modified chapters. */
export function changeRows(changes: BuildChanges, chapters: ChapterEntry[]): ChangeRow[]
{
    return [
        ...changes.added.map((chapter): ChangeRow => {
            const words = chapters.find((entry) => fileName(entry.path) === chapter.filename)?.words;
            return words !== undefined ? { kind: "added", title: rowTitle(chapter), delta: words } : { kind: "added", title: rowTitle(chapter) };
        }),
        ...changes.removed.map((chapter): ChangeRow => ({ kind: "removed", title: rowTitle(chapter) })),
        ...changes.updated.map((chapter): ChangeRow => (chapter.wordsChange
            ? { kind: "modified", title: rowTitle(chapter), delta: chapter.wordsChange.delta }
            : { kind: "modified", title: rowTitle(chapter) })),
    ];
}

function rowTitle(chapter: { filename: string; title: string }): string
{
    const number = chapter.filename.match(/^(\d+)-/);
    const title = chapter.title || chapter.filename;
    return number ? `${Number.parseInt(number[1], 10)} · ${title}` : title;
}

function fileName(path: string): string
{
    return path.slice(path.lastIndexOf("/") + 1);
}
