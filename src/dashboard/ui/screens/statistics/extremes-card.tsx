import type { ChapterEntry, ProjectStats } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatNumber, formatPercent } from "../../format/index.ts";
import { useTranslator, type Translator } from "../../i18n/index.ts";
import { manuscriptHref } from "../../navigation/index.ts";
import { longestAndShortest, type ChapterExtreme } from "./figures.ts";

/** The longest and the shortest chapters side by side, each leading to the chapter; nothing with fewer than four chapters. */
export function ExtremesCard({ stats, chapters }: { stats: ProjectStats; chapters: ChapterEntry[] })
{
    const { translate } = useTranslator();
    const extremes = longestAndShortest(stats.chapters, chapters);

    if (!extremes) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="statistics">{translate("statistics.extremes.title")}</CardTitle>
            <div class="extremes">
                <ExtremeList label={translate("statistics.extremes.longest")} rows={extremes.longest} />
                <ExtremeList label={translate("statistics.extremes.shortest")} rows={extremes.shortest} />
            </div>
        </Card>
    );
}

function ExtremeList({ label, rows }: { label: string; rows: ChapterExtreme[] })
{
    return (
        <div class="extremes__list" role="group" aria-label={label}>
            <span aria-hidden="true" class="extremes__label">{label}</span>
            {rows.map((row) => <ExtremeRow key={row.number} row={row} />)}
        </div>
    );
}

function ExtremeRow({ row }: { row: ChapterExtreme })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const content = (
        <>
            <span class="extremes__number">{formatNumber(row.number, language)}</span>
            <span class="extremes__text">
                <span class="extremes__title" dir="auto">{row.title.trim() || translate("common.chapterNumber", { number: row.number })}</span>
                <span class="extremes__figures">
                    {translate("common.words", { count: row.words })}
                    {" · "}
                    <span class={row.difference > 0 ? "extremes__difference--above" : "extremes__difference--below"}>{differenceText(row.difference, translator)}</span>
                </span>
            </span>
        </>
    );

    return row.anchor !== undefined
        ? <a class="extremes__row" href={manuscriptHref(row.anchor)}>{content}</a>
        : <div class="extremes__row">{content}</div>;
}

/** "76% above average", "40% below average" or "at the average". */
function differenceText(difference: number, translator: Translator): string
{
    const { translate, language } = translator;

    if (difference === 0) {
        return translate("statistics.extremes.atAverage");
    }

    const percent = formatPercent(Math.abs(difference), language);
    return translate(difference > 0 ? "statistics.extremes.above" : "statistics.extremes.below", { percent });
}
