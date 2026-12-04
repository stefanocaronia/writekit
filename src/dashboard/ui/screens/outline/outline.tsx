import { useState } from "preact/hooks";
import type { ProjectSnapshot } from "../../data/index.ts";
import { Card, ScreenHeader, SummaryTile } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { outlineColumns, outlineRows } from "./chapters.ts";
import { ProgressCard } from "./progress-card.tsx";
import { ChapterTable } from "./chapter-table.tsx";
import { ChapterDetail } from "./chapter-detail.tsx";

const OUTLINE_FOLDER = "outline/chapters";

/** The chapters as outlined: how many are written, the list, and the selected chapter in detail. */
export function Outline({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate, language } = useTranslator();
    const rows = outlineRows(snapshot.outline);
    const [chosen, setChosen] = useState<string | null>(null);
    const selected = rows.find((row) => row.entry.path === chosen) ?? rows[0];
    const written = rows.filter((row) => row.entry.written).length;
    const kicker = (
        <>
            <span dir="ltr">{OUTLINE_FOLDER}</span>
            {` · ${translate("common.chapters", { count: rows.length })}`}
        </>
    );

    return (
        <div class="screen outline">
            <ScreenHeader kicker={kicker} icon="outline" title={translate("navigation.outline")} />
            {!selected
                ? <Card><p class="card__quiet">{translate("outline.empty")}</p></Card>
                : (
                    <>
                        <section class="summary-grid" aria-label={translate("common.summary")}>
                            <SummaryTile label={translate("outline.outlined")} icon="outline" value={formatNumber(rows.length, language)} />
                            <SummaryTile label={translate("outline.written")} icon="manuscript" tone="ok" value={formatNumber(written, language)} />
                            <SummaryTile label={translate("outline.toWrite")} icon="pen" value={formatNumber(rows.length - written, language)} />
                        </section>
                        <ProgressCard rows={rows} />
                        <div class="outline__columns">
                            <ChapterTable
                                rows={rows}
                                columns={outlineColumns(rows)}
                                chapters={snapshot.chapters}
                                issues={snapshot.check.issues}
                                selected={selected.entry.path}
                                onSelect={setChosen}
                            />
                            <ChapterDetail row={selected} chapters={snapshot.chapters} issues={snapshot.check.issues} collections={snapshot.collections} />
                        </div>
                    </>
                )}
        </div>
    );
}
