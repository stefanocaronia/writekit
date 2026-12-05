import type { ProjectStats } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatDecimal } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { draftRows } from "./figures.ts";
import { BarRow } from "./bar-row.tsx";

/** How many chapters are at each draft, in the chart's shades; nothing when no chapter has a draft number. */
export function DraftsCard({ drafts }: { drafts: ProjectStats["drafts"] })
{
    const { translate, language } = useTranslator();

    if (drafts.tracked === 0) {
        return null;
    }

    const total = Math.max(drafts.total, 1);
    const summary = [
        drafts.latest !== null ? translate("overview.drafts.latest", { draft: drafts.latest }) : "",
        drafts.average !== null ? translate("overview.drafts.average", { average: formatDecimal(drafts.average, language) }) : "",
    ].filter((part) => part).join(" · ");

    return (
        <Card>
            <CardTitle icon="drafts">{translate("statistics.drafts.title")}</CardTitle>
            <div class="bar-list">
                {draftRows(drafts).map((row) => (
                    <BarRow
                        key={row.draft ?? "untracked"}
                        label={(
                            <span class="bar-list__swatched">
                                <span aria-hidden="true" class={`chart-legend__swatch chart-legend__swatch--square chart-shade--${row.shade}`} />
                                {row.draft === null ? translate("overview.chart.notTracked") : translate("overview.chart.draft", { draft: row.draft })}
                            </span>
                        )}
                        fraction={row.chapters / total}
                        figure={translate("common.chapters", { count: row.chapters })}
                        shade={row.shade}
                    />
                ))}
            </div>
            {summary && <p class="card__footnote">{summary}</p>}
        </Card>
    );
}
