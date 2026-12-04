import type { ProjectStats } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";

type ChapterStats = ProjectStats["chapters"][number];

/** How a bar is coloured: by how recent its draft is among the drafts present. */
export type DraftShade = "latest" | "previous" | "earlier" | "untracked";

export interface LegendEntry
{
    shade: DraftShade;
    label: string;
}

const STEP_SERIES = [1, 2, 5];
const SMALLEST_STEP = 500;
const MOST_GRIDLINES = 4;

/** The chapters a chart shows: numbered chapters, not front or back matter. */
export function numberedChapters<Chapter extends ChapterStats>(chapters: Chapter[]): Chapter[]
{
    return chapters.filter((chapter) => !chapter.sectionKind && chapter.number > 0);
}

/** The gridline spacing: 500, 1k, 2k, 5k, 10k… the smallest that draws at most four lines up to `largest`. */
export function gridlineStep(largest: number): number
{
    if (!Number.isFinite(largest) || largest <= 0) {
        return SMALLEST_STEP;
    }

    for (let magnitude = 100; ; magnitude *= 10) {
        for (const factor of STEP_SERIES) {
            const step = magnitude * factor;

            if (step >= SMALLEST_STEP && Math.floor(largest / step) <= MOST_GRIDLINES) {
                return step;
            }
        }
    }
}

/** The values of the gridlines up to `largest`, one step apart. */
export function gridlineValues(largest: number): number[]
{
    const step = gridlineStep(largest);
    const values: number[] = [];

    for (let value = step; value <= largest; value += step) {
        values.push(value);
    }

    return values;
}

/** The distinct valid draft numbers, highest first. */
export function presentDrafts(drafts: (number | undefined)[]): number[]
{
    const valid = drafts.filter((draft): draft is number => typeof draft === "number" && Number.isInteger(draft) && draft > 0);
    return [...new Set(valid)].sort((a, b) => b - a);
}

/** The highest draft present is the darkest shade, the next one down the middle shade, anything lower the lightest. */
export function draftShade(draft: number | undefined, drafts: number[]): DraftShade
{
    const rank = draft === undefined ? -1 : drafts.indexOf(draft);

    if (rank === -1) {
        return "untracked";
    }

    if (rank === 0) {
        return "latest";
    }

    return rank === 1 ? "previous" : "earlier";
}

/** The legend: only the shades present, "Not tracked" when a chapter has no draft. */
export function draftLegend(drafts: number[], hasUntracked: boolean, translator: Translator): LegendEntry[]
{
    const { translate } = translator;
    const legend: LegendEntry[] = [];

    if (drafts.length > 0) {
        legend.push({ shade: "latest", label: translate("overview.chart.draft", { draft: drafts[0] }) });
    }

    if (drafts.length > 1) {
        legend.push({ shade: "previous", label: translate("overview.chart.draft", { draft: drafts[1] }) });
    }

    if (drafts.length === 3) {
        legend.push({ shade: "earlier", label: translate("overview.chart.draft", { draft: drafts[2] }) });
    } else if (drafts.length > 3) {
        legend.push({ shade: "earlier", label: translate("overview.chart.draftRange", { from: drafts[drafts.length - 1], to: drafts[2] }) });
    }

    if (hasUntracked) {
        legend.push({ shade: "untracked", label: translate("overview.chart.notTracked") });
    }

    return legend;
}

/** The chart's description for screen readers: range, longest, shortest and average. */
export function chartDescription(chapters: ChapterStats[], average: number, translator: Translator): string
{
    const longest = longestChapter(chapters);
    const shortest = chapters.reduce((low, chapter) => (chapter.words < low.words ? chapter : low), chapters[0]);
    const first = chapters[0].number;
    const last = chapters[chapters.length - 1].number;

    return translator.translate("overview.chart.description", {
        first,
        last,
        longest: longest.number,
        longestWords: longest.words,
        shortest: shortest.number,
        shortestWords: shortest.words,
        average,
    });
}

/** The first of the longest chapters. */
export function longestChapter<Chapter extends ChapterStats>(chapters: Chapter[]): Chapter
{
    return chapters.reduce((high, chapter) => (chapter.words > high.words ? chapter : high), chapters[0]);
}

/** The words of the average chapter, rounded. */
export function averageWords(chapters: ChapterStats[]): number
{
    return chapters.length > 0 ? Math.round(chapters.reduce((sum, chapter) => sum + chapter.words, 0) / chapters.length) : 0;
}

/** The balance verdict of `wk stats`, worded for the sentence under the chart. */
export function balanceLabel(balance: ProjectStats["balance"], translator: Translator): { label: string; tone: "ok" | "warning" | "error" }
{
    const { translate } = translator;

    if (balance === "balanced") {
        return { label: translate("overview.chart.wellBalanced"), tone: "ok" };
    }

    return balance === "uneven"
        ? { label: translate("overview.chart.somewhatUneven"), tone: "warning" }
        : { label: translate("overview.chart.veryUneven"), tone: "error" };
}
