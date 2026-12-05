import type { ComponentChildren } from "preact";
import { Icon } from "./icon.tsx";

interface FilterPillProps
{
    icon?: string;
    /** The smaller pill of a second row of filters. */
    small?: boolean;
    pressed: boolean;
    onClick: () => void;
    children: ComponentChildren;
}

/** A rounded toggle over a list, filled in the accent colour while it filters; pills sit in a `filter-group`. */
export function FilterPill({ icon, small = false, pressed, onClick, children }: FilterPillProps)
{
    return (
        <button type="button" class={`filter-pill${small ? " filter-pill--small" : ""}`} aria-pressed={pressed ? "true" : "false"} onClick={onClick}>
            {icon && <Icon name={icon} size={14} />}
            {children}
        </button>
    );
}
