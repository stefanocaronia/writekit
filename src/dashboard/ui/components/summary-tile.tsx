import type { ComponentChildren } from "preact";
import { IconChip, type Tone } from "./icon-chip.tsx";

interface SummaryTileProps
{
    label: string;
    icon: string;
    tone?: Tone;
    value: ComponentChildren;
}

/** A compact figure: the icon on the side, the label over a mid-size value. */
export function SummaryTile({ label, icon, tone = "accent", value }: SummaryTileProps)
{
    return (
        <div class="summary-tile">
            <IconChip icon={icon} tone={tone} />
            <div class="summary-tile__text">
                <span class="summary-tile__label">{label}</span>
                <span class="summary-tile__value">{value}</span>
            </div>
        </div>
    );
}
