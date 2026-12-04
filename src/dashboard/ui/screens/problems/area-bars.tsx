import type { Issue } from "../../data/index.ts";
import { Card, CardTitle, Icon, Meter } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { areaLabel, areasWithIssues } from "./areas.ts";

/** Issues per area as bars, relative to the busiest area; areas with an error in the error colour. */
export function AreaBars({ issues }: { issues: Issue[] })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const rows = areasWithIssues(issues);
    const largest = Math.max(1, ...rows.map((row) => row.count));
    const description = rows.map((row) => translate("problems.areaIssues", { area: areaLabel(row.area, translator), count: row.count })).join(", ");

    return (
        <Card>
            <CardTitle icon="statistics">{translate("problems.byArea")}</CardTitle>
            <div class="area-bars" role="img" aria-label={translate("problems.byAreaDescription", { list: description })}>
                {rows.map((row) => (
                    <div class="area-bars__row" key={row.area}>
                        <span class="area-bars__label">
                            <Icon name={row.icon} size={14} className="area-bars__icon" />
                            {areaLabel(row.area, translator)}
                        </span>
                        <Meter fraction={row.count / largest} tone={row.hasError ? "error" : "mid"} />
                        <span class="area-bars__count">{formatNumber(row.count, language)}</span>
                    </div>
                ))}
            </div>
        </Card>
    );
}
