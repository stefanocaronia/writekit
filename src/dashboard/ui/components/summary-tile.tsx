import type { ComponentChildren } from "preact";
import { IconChip, type Tone } from "./icon-chip.tsx";

interface SummaryTileProps
{
    label: string;
    icon: string | null | undefined;
    tone?: Tone;
    value: ComponentChildren;
    /** A small line under the value: "46% variation". */
    note?: ComponentChildren;
    /** The whole tile links here when set. */
    href?: string;
}

/** A compact figure: the icon on the side, the label over a mid-size value. */
export function SummaryTile({ label, icon, tone = "accent", value, note, href }: SummaryTileProps)
{
    const content = (
        <>
            <IconChip icon={icon} tone={tone} />
            <div class="summary-tile__text">
                <span class="summary-tile__label">{label}</span>
                <span class="summary-tile__value">{value}</span>
                {note !== undefined && <span class="summary-tile__note">{note}</span>}
            </div>
        </>
    );

    if (href) {
        return <a class="summary-tile summary-tile--link" href={href}>{content}</a>;
    }

    return <div class="summary-tile">{content}</div>;
}
