import type { ChapterEntry } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatPercent } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { wordsByPart, type PartRow } from "./figures.ts";
import { BarRow } from "./bar-row.tsx";

/** One bar per part, and one for the chapters outside any part; the front and back matter on a line under them. */
export function WordsByPartCard({ chapters }: { chapters: ChapterEntry[] })
{
    const { translate, language } = useTranslator();
    const parts = wordsByPart(chapters);

    if (!parts) {
        return null;
    }

    const largest = Math.max(...parts.rows.map((row) => row.words), 1);

    return (
        <Card>
            <CardTitle icon="manuscript">{translate("statistics.parts.title")}</CardTitle>
            <div class="bar-list">
                {parts.rows.map((row, index) => (
                    <BarRow
                        key={index}
                        label={<PartLabel row={row} />}
                        fraction={row.words / largest}
                        figure={`${translate("common.words", { count: row.words })} · ${formatPercent(row.share, language)}`}
                    />
                ))}
            </div>
            {parts.matterWords !== null && <p class="card__footnote">{translate("statistics.parts.matter", { count: parts.matterWords })}</p>}
        </Card>
    );
}

function PartLabel({ row }: { row: PartRow })
{
    const { translate } = useTranslator();

    if (!row.part) {
        return <span class="bar-list__quiet">{translate("statistics.parts.noPart")}</span>;
    }

    const label = row.part.title
        ? translate("manuscript.part", { number: row.part.number, title: row.part.title })
        : translate("manuscript.partUntitled", { number: row.part.number });
    return <span dir="auto">{label}</span>;
}
