import type { ComponentChildren } from "preact";
import { Icon } from "./icon.tsx";

interface ChipProps
{
    icon?: string;
    /** "small" is the grey tag of an issue's area. */
    size?: "regular" | "small";
    /** "ok", "warning" and "error" tint a regular chip with the state's colours. */
    tone?: "neutral" | "ok" | "warning" | "error";
    children: ComponentChildren;
}

/** A rounded label with an optional icon. */
export function Chip({ icon, size = "regular", tone = "neutral", children }: ChipProps)
{
    return (
        <span class={`chip chip--${size}${tone === "neutral" ? "" : ` chip--${tone}`}`}>
            {icon && <Icon name={icon} size={size === "small" ? 12 : 13} />}
            {children}
        </span>
    );
}
