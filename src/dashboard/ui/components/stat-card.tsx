import type { ComponentChildren } from "preact";
import { IconChip, type Tone } from "./icon-chip.tsx";

interface StatCardProps
{
    label: string;
    icon: string | null | undefined;
    tone?: Tone;
    /** The whole card links here when set. */
    href?: string;
    /** A red border, for a card that reports errors. */
    alert?: boolean;
    value: ComponentChildren;
    /** Smaller words after the value: "of 24 outlined". */
    unit?: ComponentChildren;
    valueTone?: Tone | "plain" | "quiet";
    note?: ComponentChildren;
    noteTone?: Tone | "muted";
    children?: ComponentChildren;
}

/** A key figure: label and icon on top, a big value, a note or a bar under it. */
export function StatCard(props: StatCardProps)
{
    const { label, icon, tone = "accent", href, alert = false, value, unit, valueTone = "plain", note, noteTone = "muted", children } = props;
    const className = `stat-card${alert ? " stat-card--alert" : ""}`;
    const content = (
        <>
            <span class="stat-card__header">
                <span class="stat-card__label">{label}</span>
                <IconChip icon={icon} tone={tone} />
            </span>
            <span class={`stat-card__value stat-card__value--${valueTone}`}>
                {value}
                {unit !== undefined && <span class="stat-card__unit"> {unit}</span>}
            </span>
            {note !== undefined && <span class={`stat-card__note stat-card__note--${noteTone}`}>{note}</span>}
            {children}
        </>
    );

    if (href) {
        return <a class={className} href={href}>{content}</a>;
    }

    return <div class={className}>{content}</div>;
}
