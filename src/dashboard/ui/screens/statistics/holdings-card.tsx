import type { NavigationItem, ProjectStats } from "../../data/index.ts";
import { Card, CardTitle, SummaryTile } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { projectHoldings } from "./figures.ts";

/** One tile per folder with files, leading to its screen when it has one; nothing when every folder is empty. */
export function HoldingsCard({ stats, navigation }: { stats: ProjectStats; navigation: NavigationItem[] })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const holdings = projectHoldings(stats, navigation, translator);

    if (holdings.length === 0) {
        return null;
    }

    return (
        <Card className="statistics__wide">
            <CardTitle icon="folder">{translate("statistics.holdings.title")}</CardTitle>
            <div class="holdings">
                {holdings.map((holding) => (
                    <SummaryTile key={holding.key} label={holding.label} icon={holding.icon} value={formatNumber(holding.count, language)} href={holding.href} />
                ))}
            </div>
        </Card>
    );
}
