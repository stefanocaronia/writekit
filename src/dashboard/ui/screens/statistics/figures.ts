import type { ChapterEntry, NavigationItem, NavigationKind, ProjectStats } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";
import { collectionLabel } from "../../format/index.ts";
import { navigationLabel, routeHref } from "../../navigation/index.ts";
import { averageWords, draftShade, numberedChapters, presentDrafts, type DraftShade } from "../overview/index.ts";
import { chapterGroups } from "../manuscript/index.ts";

type ChapterStats = ProjectStats["chapters"][number];

/** One bar of "Words by part": a part, or the numbered chapters outside any part. */
export interface PartRow
{
    part: { number: number; title: string } | null;
    words: number;
    /** Rounded percent of the words of the numbered chapters. */
    share: number;
}

/** The words of the numbered chapters by part, and the words of the front and back matter. */
export interface PartWords
{
    rows: PartRow[];
    /** Null when the manuscript has no section files. */
    matterWords: number | null;
}

/** One row of the drafts card: a draft number, or the chapters without one. */
export interface DraftRow
{
    /** Null for the chapters whose draft is not tracked. */
    draft: number | null;
    chapters: number;
    shade: DraftShade;
}

/** A chapter among the longest or the shortest, and how far it is from the average. */
export interface ChapterExtreme
{
    number: number;
    title: string;
    words: number;
    /** Signed, rounded percent of the average: 76 is 76% longer, −40 is 40% shorter. */
    difference: number;
    /** The chapter's anchor in the book, when the manuscript lists it. */
    anchor?: string;
}

/** A folder of the project the Statistics screen counts. */
export interface Holding
{
    key: string;
    label: string;
    icon: string;
    count: number;
    /** The screen that shows the folder, when the project has one. */
    href?: string;
}

// Fewer numbered chapters than this make "longest" and "shortest" say nothing.
const FEWEST_FOR_EXTREMES = 4;
const MOST_EXTREMES = 3;
const CONTRIBUTORS_FOLDER = "contributors";
const FOLDER_ICON = "folder";
// The screens other than the collections that show one folder of the project.
const SCREEN_FOLDERS: Partial<Record<NavigationKind, string>> = { outline: "outline/chapters", notes: "notes" };

/** `part` as a rounded percent of `total`; 0 when there is nothing to share. */
export function sharePercent(part: number, total: number): number
{
    return total > 0 ? Math.round((part / total) * 100) : 0;
}

/** The numbered chapters' words by part, in book order, with the chapters outside any part as their own row; null when no chapter has a part. */
export function wordsByPart(chapters: ChapterEntry[]): PartWords | null
{
    const groups = chapterGroups(chapters);

    if (!groups.some((group) => group.kind === "part")) {
        return null;
    }

    const total = numberedChapters(chapters).reduce((sum, chapter) => sum + chapter.words, 0);
    const rows: PartRow[] = [];
    let matterWords: number | null = null;

    for (const group of groups) {
        const words = group.chapters.reduce((sum, chapter) => sum + chapter.words, 0);

        if (group.kind === "front" || group.kind === "back") {
            matterWords = (matterWords ?? 0) + words;
        } else {
            rows.push({ part: group.kind === "part" ? { number: group.number, title: group.title } : null, words, share: sharePercent(words, total) });
        }
    }

    return { rows, matterWords };
}

/** One row per draft number, lowest first, shaded as the chart shades it; then the chapters without a draft. */
export function draftRows(drafts: ProjectStats["drafts"]): DraftRow[]
{
    const numbers = Object.keys(drafts.distribution).map(Number).filter((draft) => Number.isInteger(draft) && draft > 0).sort((a, b) => a - b);
    const present = presentDrafts(numbers);
    const rows: DraftRow[] = numbers.map((draft) => ({ draft, chapters: drafts.distribution[String(draft)], shade: draftShade(draft, present) }));

    if (drafts.tracked < drafts.total) {
        rows.push({ draft: null, chapters: drafts.total - drafts.tracked, shade: "untracked" });
    }

    return rows;
}

/**
 * The longest and the shortest numbered chapters, up to three each and never the same chapter in both lists, with their
 * distance from the average; null with fewer than four numbered chapters.
 */
export function longestAndShortest(stats: ChapterStats[], chapters: ChapterEntry[]): { longest: ChapterExtreme[]; shortest: ChapterExtreme[] } | null
{
    const numbered = numberedChapters(stats);

    if (numbered.length < FEWEST_FOR_EXTREMES) {
        return null;
    }

    const shown = Math.min(MOST_EXTREMES, Math.floor(numbered.length / 2));
    const average = averageWords(numbered);
    const byLength = [...numbered].sort((a, b) => b.words - a.words || a.number - b.number);
    const extreme = (chapter: ChapterStats): ChapterExtreme => {
        const anchor = chapters.find((candidate) => candidate.path === chapter.path)?.anchor;
        const difference = average > 0 ? Math.round(((chapter.words - average) / average) * 100) : 0;
        const row: ChapterExtreme = { number: chapter.number, title: chapter.title, words: chapter.words, difference };
        return anchor === undefined ? row : { ...row, anchor };
    };

    return {
        longest: byLength.slice(0, shown).map(extreme),
        shortest: byLength.slice(-shown).reverse().map(extreme),
    };
}

/** The most used words with their bar, relative to the first. */
export function frequentWordRows(words: ProjectStats["frequentWords"]): { word: string; count: number; fraction: number }[]
{
    const largest = Math.max(words[0]?.count ?? 0, 1);
    return words.map((entry) => ({ ...entry, fraction: entry.count / largest }));
}

/**
 * One holding per folder with files, named and drawn as the sidebar shows it when it has the folder, else by its name;
 * the contributors too when no folder already counts them.
 */
export function projectHoldings(stats: ProjectStats, navigation: NavigationItem[], translator: Translator): Holding[]
{
    const holdings: Holding[] = [];

    for (const [folder, count] of Object.entries(stats.folders)) {
        if (count <= 0) {
            continue;
        }

        const item = folderItem(folder, navigation);
        const holding: Holding = { key: folder, label: item ? navigationLabel(item, translator) : folder, icon: item?.icon ?? FOLDER_ICON, count };
        holdings.push(item ? { ...holding, href: routeHref(item) } : holding);
    }

    if (stats.contributors > 0 && !holdings.some((holding) => holding.key === CONTRIBUTORS_FOLDER)) {
        const item = folderItem(CONTRIBUTORS_FOLDER, navigation);
        const label = item ? navigationLabel(item, translator) : collectionLabel({ folder: CONTRIBUTORS_FOLDER, label: CONTRIBUTORS_FOLDER }, translator);
        const holding: Holding = { key: CONTRIBUTORS_FOLDER, label, icon: item?.icon ?? "character", count: stats.contributors };
        holdings.push(item ? { ...holding, href: routeHref(item) } : holding);
    }

    return holdings;
}

/** The sidebar item whose screen shows a folder: a collection by its folder, the outline and the notes by theirs. */
function folderItem(folder: string, navigation: NavigationItem[]): NavigationItem | undefined
{
    return navigation.find((item) => (item.kind === "collection" ? item.folder === folder : SCREEN_FOLDERS[item.kind] === folder));
}
