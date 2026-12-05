import type { ChapterEntry, Issue, IssueLevel, OutlineEntry } from "../../data/index.ts";

/** An outline chapter as the screen shows it: names cleaned of empty values. */
export interface OutlineRow
{
    entry: OutlineEntry;
    pov: string;
    characters: string[];
    location: string;
}

/** The optional columns that at least one chapter fills. */
export interface OutlineColumns
{
    pov: boolean;
    characters: boolean;
    location: boolean;
}

/** How the outline's POV compares with the manuscript's; null when either does not state one. */
export type PovComparison = "agree" | "differ" | null;

/** The outline chapters in chapter order, the file order for equal numbers. */
export function outlineRows(outline: OutlineEntry[]): OutlineRow[]
{
    return outline
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => chapterOrder(a.entry) - chapterOrder(b.entry) || a.index - b.index)
        .map(({ entry }) => ({
            entry,
            pov: text(entry.pov),
            characters: Array.isArray(entry.characters) ? entry.characters.map(text).filter((name) => name) : [],
            location: text(entry.location),
        }));
}

/** POV, characters and location are shown only when some chapter has them. */
export function outlineColumns(rows: OutlineRow[]): OutlineColumns
{
    return {
        pov: rows.some((row) => row.pov),
        characters: rows.some((row) => row.characters.length > 0),
        location: rows.some((row) => row.location),
    };
}

/** The manuscript chapter with this number: a numbered chapter, not front or back matter. */
export function manuscriptChapter(chapters: ChapterEntry[], number: number): ChapterEntry | undefined
{
    return chapters.find((chapter) => !chapter.sectionKind && chapter.number === number);
}

/** The check's issues about one file. */
export function fileIssues(issues: Issue[], path: string): Issue[]
{
    return issues.filter((issue) => issue.file === path);
}

/** "error" when any issue is an error, "warning" when there are only warnings, null when there is none. */
export function strongestLevel(issues: Issue[]): IssueLevel | null
{
    if (issues.length === 0) {
        return null;
    }

    return issues.some((issue) => issue.level === "error") ? "error" : "warning";
}

/** Whether the outline and the manuscript give the same POV, ignoring case and spacing. */
export function comparePov(outlinePov: string, manuscriptPov: string | undefined): PovComparison
{
    const outline = comparable(outlinePov);
    const manuscript = comparable(text(manuscriptPov));

    if (!outline || !manuscript) {
        return null;
    }

    return outline === manuscript ? "agree" : "differ";
}

/** Whether a progress cell gets its number under it: the first, every fifth and the last. */
export function labelsCell(position: number, count: number): boolean
{
    return position === 0 || position === count - 1 || (position + 1) % 5 === 0;
}

/**
 * The grid columns of the chapter list, and the width under which it scrolls sideways (about 520px with every column).
 * The title and the location share the room left; POV, characters and state keep a readable minimum.
 */
export function tableLayout(columns: OutlineColumns): { template: string; minWidth: number }
{
    const parts: [string, number][] = [["24px", 24], ["minmax(88px, 1.4fr)", 88]];

    if (columns.pov) {
        parts.push(["minmax(88px, 0.9fr)", 88]);
    }

    if (columns.characters) {
        parts.push(["76px", 76]);
    }

    if (columns.location) {
        parts.push(["minmax(72px, 0.8fr)", 72]);
    }

    parts.push(["minmax(112px, auto)", 112]);
    return {
        template: parts.map(([column]) => column).join(" "),
        minWidth: parts.reduce((sum, [, width]) => sum + width, 0) + COLUMN_GAP * (parts.length - 1) + ROW_PADDING,
    };
}

const COLUMN_GAP = 10;
const ROW_PADDING = 16;

function chapterOrder(entry: OutlineEntry): number
{
    return typeof entry.chapter === "number" && Number.isFinite(entry.chapter) ? entry.chapter : Number.MAX_SAFE_INTEGER;
}

function text(value: unknown): string
{
    if (typeof value === "string") {
        return value.trim();
    }

    return typeof value === "number" ? String(value) : "";
}

function comparable(name: string): string
{
    return name.toLocaleLowerCase().replace(/\s+/g, " ").trim();
}
