import { formatNumber, initials } from "../format/index.ts";
import { useTranslator } from "../i18n/index.ts";

interface AvatarProps
{
    name: string;
    /** The first of a list stands out in the accent colour. */
    emphasis?: boolean;
    /** "large" is the 44px mark at the head of a card. */
    size?: "regular" | "large";
}

export function Avatar({ name, emphasis = false, size = "regular" }: AvatarProps)
{
    const classes = `avatar${emphasis ? " avatar--emphasis" : ""}${size === "large" ? " avatar--large" : ""}`;
    return <span aria-hidden="true" class={classes}>{initials(name)}</span>;
}

interface AvatarGroupProps
{
    names: string[];
    /** What a screen reader says for the group, e.g. "Characters: Mara Voss, Tobias Wren". */
    label: string;
    /** Avatars shown before "+N". */
    shown?: number;
}

/** Overlapping avatars, then "+N" for the names that do not fit. */
export function AvatarGroup({ names, label, shown = 3 }: AvatarGroupProps)
{
    const { language } = useTranslator();
    const hidden = names.length - shown;

    return (
        <span class="avatar-group" role="img" aria-label={label}>
            {names.slice(0, shown).map((name, index) => <Avatar key={index} name={name} />)}
            {hidden > 0 && <span aria-hidden="true" class="avatar-group__more">+{formatNumber(hidden, language)}</span>}
        </span>
    );
}
