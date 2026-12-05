import type { ComponentChildren } from "preact";
import { Meter } from "../../components/index.ts";
import type { DraftShade } from "../overview/index.ts";

interface BarRowProps
{
    label: ComponentChildren;
    /** The bar's length, from 0 to 1. */
    fraction: number;
    /** The figure after the bar, always written: the bar only draws it. */
    figure: ComponentChildren;
    /** A draft's shade instead of the accent colour. */
    shade?: DraftShade;
}

/** A row of a bar list: the label, a bar, and the figure it draws; the rows share the list's columns. */
export function BarRow({ label, fraction, figure, shade }: BarRowProps)
{
    return (
        <div class="bar-list__row">
            <span class="bar-list__label">{label}</span>
            <Meter fraction={fraction} shade={shade} />
            <span class="bar-list__figure">{figure}</span>
        </div>
    );
}
