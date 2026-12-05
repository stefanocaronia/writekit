import { Fragment } from "preact";
import type { ChapterEntry, ProjectStats } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatAxisValue, formatNumber, formatPercent } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import {
    averageWords,
    balanceLabel,
    chartDescription,
    draftShade,
    gridlineValues,
    longestChapter,
    numberedChapters,
    presentDrafts,
} from "./chart.ts";
import { DraftLegend } from "./draft-legend.tsx";

type ChapterStats = ProjectStats["chapters"][number];

type ChartSize = "regular" | "tall";

interface ChapterChartProps
{
    stats: ProjectStats | null;
    /** Used when the statistics could not be computed. */
    chapters: ChapterEntry[];
    /** "tall" is the Statistics screen's chart: full width, a taller plot, a number under every bar of up to 60 chapters. */
    size?: ChartSize;
    /** A link to the Statistics screen on the title row. */
    linkToStatistics?: boolean;
}

/** The plot's height in pixels, and how many chapters still get a number under every bar. */
const CHART_SIZES: Record<ChartSize, { plotHeight: number; denseAbove: number }> = {
    regular: { plotHeight: 160, denseAbove: 30 },
    tall: { plotHeight: 240, denseAbove: 60 },
};
const AXIS_LABEL_OFFSET = 9;
const AVERAGE_LABEL_OFFSET = 4;
const LABEL_EVERY = 5;

/** Words per numbered chapter as bars coloured by draft, with gridlines, the average and the balance verdict. */
export function ChapterChart({ stats, chapters, size = "regular", linkToStatistics = false }: ChapterChartProps)
{
    const { translate } = useTranslator();
    const bars: ChapterStats[] = numberedChapters(stats?.chapters ?? chapters);
    const drafts = presentDrafts(bars.map((bar) => bar.draft));
    const hasUntracked = bars.some((bar) => draftShade(bar.draft, drafts) === "untracked");
    const legend = bars.length > 0 ? <DraftLegend drafts={drafts} hasUntracked={hasUntracked} /> : null;
    const link = linkToStatistics ? <a class="card__link" href="#/statistics">{translate("navigation.statistics")}</a> : null;
    const action = legend || link ? <div class="card__actions">{legend}{link}</div> : undefined;

    return (
        <Card className={size === "tall" ? "chapter-chart-card" : "overview__chart"}>
            <CardTitle icon="statistics" action={action}>
                {translate("overview.chart.title")}
            </CardTitle>
            {bars.length > 0 ? <ChartBody bars={bars} drafts={drafts} stats={stats} size={size} /> : <p class="card__empty">{translate("overview.chart.empty")}</p>}
        </Card>
    );
}

function ChartBody({ bars, drafts, stats, size }: { bars: ChapterStats[]; drafts: number[]; stats: ProjectStats | null; size: ChartSize })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { plotHeight, denseAbove } = CHART_SIZES[size];
    const longest = longestChapter(bars);
    const largest = Math.max(longest.words, 1);
    const average = averageWords(bars);
    const heightOf = (words: number) => Math.round((words / largest) * plotHeight);
    const dense = bars.length > denseAbove;
    const classes = `chapter-chart${size === "tall" ? " chapter-chart--tall" : ""}${dense ? " chapter-chart--dense" : ""}`;

    return (
        <>
            <div class={classes} role="img" aria-label={chartDescription(bars, average, translator)}>
                {gridlineValues(largest).map((value) => (
                    <Fragment key={value}>
                        <span class="chapter-chart__gridline" style={{ bottom: `${heightOf(value)}px` }} />
                        <span class="chapter-chart__axis-label" style={{ bottom: `${heightOf(value) - AXIS_LABEL_OFFSET}px` }}>{formatAxisValue(value, language)}</span>
                    </Fragment>
                ))}
                <span class="chapter-chart__average" style={{ bottom: `${heightOf(average)}px` }} />
                <span class="chapter-chart__average-label" style={{ bottom: `${heightOf(average) + AVERAGE_LABEL_OFFSET}px` }}>{translate("overview.chart.average", { words: average })}</span>
                {bars.map((bar) => (
                    <span key={bar.path} class={`chapter-chart__bar chart-shade--${draftShade(bar.draft, drafts)}`} style={{ height: `${heightOf(bar.words)}px` }}>
                        {bar === longest && <span class="chapter-chart__value">{formatNumber(bar.words, language)}</span>}
                    </span>
                ))}
            </div>
            <div aria-hidden="true" class={`chapter-chart__numbers${dense ? " chapter-chart__numbers--dense" : ""}`}>
                {bars.map((bar) => <span key={bar.path}>{!dense || bar.number % LABEL_EVERY === 0 ? bar.number : ""}</span>)}
            </div>
            {stats && <BalanceSentence stats={stats} bars={bars} longest={longest} />}
        </>
    );
}

function BalanceSentence({ stats, bars, longest }: { stats: ProjectStats; bars: ChapterStats[]; longest: ChapterStats })
{
    const translator = useTranslator();
    const { translate, translateParts, language } = translator;
    const verdict = balanceLabel(stats.balance, translator);
    const balance = translateParts("overview.chart.balance", {
        verdict: <strong class={`tone-text--${verdict.tone}`}>{verdict.label}</strong>,
        variation: formatPercent(stats.variation, language),
    });

    return (
        <p class="chapter-chart__balance">
            {balance}
            {bars.length > 1 && ` ${translate("overview.chart.longest", { chapter: longest.number, count: longest.words })}`}
        </p>
    );
}
