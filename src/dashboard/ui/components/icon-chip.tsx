import { Icon } from "./icon.tsx";

export type Tone = "accent" | "error" | "warning" | "ok";

interface IconChipProps
{
    icon: string | null | undefined;
    tone?: Tone;
    size?: "small" | "medium" | "large";
}

const ICON_SIZES = { small: 16, medium: 18, large: 22 };

/** An icon on a tinted rounded square, as in the corner of a key figure. */
export function IconChip({ icon, tone = "accent", size = "medium" }: IconChipProps)
{
    return (
        <span aria-hidden="true" class={`icon-chip icon-chip--${tone} icon-chip--${size}`}>
            <Icon name={icon} size={ICON_SIZES[size]} />
        </span>
    );
}
