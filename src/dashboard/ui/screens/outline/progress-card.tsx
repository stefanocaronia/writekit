import { Card, CardTitle, Chip } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { labelsCell, type OutlineRow } from "./chapters.ts";

// Up to this many chapters every cell has its column; beyond, the cells shrink to 4px and wrap.
const MOST_COLUMNS = 60;

/** One cell per outline chapter, filled when the chapter is written. */
export function ProgressCard({ rows }: { rows: OutlineRow[] })
{
    const { translate, language } = useTranslator();
    const written = rows.filter((row) => row.entry.written).length;
    const total = rows.length;
    const dense = total > MOST_COLUMNS;
    const action = <Chip>{translate("outline.progressCount", { written, total })}</Chip>;

    return (
        <Card>
            <CardTitle icon="statistics" action={action}>{translate("outline.progress")}</CardTitle>
            <div
                class={`progress-cells${dense ? " progress-cells--dense" : ""}`}
                style={dense ? undefined : { gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
                role="img"
                aria-label={translate("outline.progressDescription", { written, total })}
            >
                {rows.map((row, position) => (
                    <span class="progress-cells__cell" key={row.entry.path}>
                        <span class={`progress-cells__box${row.entry.written ? " progress-cells__box--written" : ""}`} />
                        <span class="progress-cells__number">{labelsCell(position, total) ? formatNumber(row.entry.chapter, language) : ""}</span>
                    </span>
                ))}
            </div>
            <div class="progress-legend">
                <span class="progress-legend__entry">
                    <span aria-hidden="true" class="progress-cells__box progress-cells__box--written progress-legend__swatch" />
                    {translate("outline.written")}
                </span>
                <span class="progress-legend__entry">
                    <span aria-hidden="true" class="progress-cells__box progress-legend__swatch" />
                    {translate("outline.toWrite")}
                </span>
            </div>
        </Card>
    );
}
