import { useTranslator } from "../../i18n/index.ts";
import { draftLegend } from "./chart.ts";

interface DraftLegendProps
{
    drafts: number[];
    hasUntracked: boolean;
    /** "square" for the chart's bars, "dot" for the manuscript's chapter list. */
    swatch?: "square" | "dot";
}

/** The draft shades present, as the chapter chart and the manuscript's list colour them. */
export function DraftLegend({ drafts, hasUntracked, swatch = "square" }: DraftLegendProps)
{
    const translator = useTranslator();

    return (
        <div class="chart-legend">
            {draftLegend(drafts, hasUntracked, translator).map((entry) => (
                <span class="chart-legend__entry" key={entry.shade}>
                    <span aria-hidden="true" class={`chart-legend__swatch chart-legend__swatch--${swatch} chart-shade--${entry.shade}`} />
                    {entry.label}
                </span>
            ))}
        </div>
    );
}
