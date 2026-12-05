import type { ProjectSnapshot, ProjectStats } from "../../data/index.ts";
import { EmptyState, ScreenHeader, SummaryTile } from "../../components/index.ts";
import { formatNumber, formatPercent, formatReadingTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { ChapterChart, averageWords, balanceLabel, numberedChapters } from "../overview/index.ts";
import { WordsByPartCard } from "./words-by-part-card.tsx";
import { DraftsCard } from "./drafts-card.tsx";
import { FrequentWordsCard } from "./frequent-words-card.tsx";
import { ExtremesCard } from "./extremes-card.tsx";
import { HoldingsCard } from "./holdings-card.tsx";

/** The project in figures: the totals, chapter lengths, parts, drafts, the most used words, the extremes and what the folders hold. */
export function Statistics({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate } = useTranslator();
    const { stats } = snapshot;
    const chapters = numberedChapters(snapshot.chapters).length;
    const words = stats?.totalWords ?? snapshot.chapters.reduce((sum, chapter) => sum + chapter.words, 0);
    const kicker = [translate("common.words", { count: words }), translate("common.chapters", { count: chapters })].join(" · ");

    return (
        <div class="screen statistics">
            <ScreenHeader kicker={kicker} icon="statistics" title={translate("navigation.statistics")} />
            {stats === null
                ? <EmptyState icon="statistics" title={translate("statistics.unavailable")} hint={<a class="card__link" href="#/problems">{translate("common.seeInProblems")}</a>} />
                : <StatisticsBody snapshot={snapshot} stats={stats} />}
        </div>
    );
}

function StatisticsBody({ snapshot, stats }: { snapshot: ProjectSnapshot; stats: ProjectStats })
{
    return (
        <>
            <SummaryTiles stats={stats} />
            <ChapterChart stats={stats} chapters={snapshot.chapters} size="tall" />
            <div class="statistics__grid">
                <WordsByPartCard chapters={snapshot.chapters} />
                <DraftsCard drafts={stats.drafts} />
                <FrequentWordsCard words={stats.frequentWords} />
                <ExtremesCard stats={stats} chapters={snapshot.chapters} />
                <HoldingsCard stats={stats} navigation={snapshot.navigation} />
            </div>
        </>
    );
}

function SummaryTiles({ stats }: { stats: ProjectStats })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const numbered = numberedChapters(stats.chapters);
    const verdict = balanceLabel(stats.balance, translator);

    return (
        <section class="summary-grid" aria-label={translate("common.summary")}>
            <SummaryTile label={translate("statistics.tiles.words")} icon="words" value={formatNumber(stats.totalWords, language)} />
            <SummaryTile label={translate("statistics.tiles.readingTime")} icon="clock" value={formatReadingTime(stats.readingMinutes, translator)} />
            <SummaryTile label={translate("statistics.tiles.chapters")} icon="manuscript" value={formatNumber(numbered.length, language)} />
            <SummaryTile label={translate("statistics.tiles.average")} icon="outline" value={translate("common.words", { count: averageWords(numbered) })} />
            <SummaryTile
                label={translate("statistics.tiles.balance")}
                icon="statistics"
                tone={verdict.tone}
                value={<span class={`tone-text--${verdict.tone}`}>{verdict.label}</span>}
                note={translate("statistics.variation", { percent: formatPercent(stats.variation, language) })}
            />
        </section>
    );
}
