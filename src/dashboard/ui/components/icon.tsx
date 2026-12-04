import { h } from "preact";
import { iconShapes, type IconName } from "./icon-shapes.ts";

const FALLBACK_ICON: IconName = "file";

interface IconProps
{
    /** A key of the icon set; anything else draws the `file` icon. */
    name: string | null | undefined;
    size?: number;
    className?: string;
}

/** A decorative stroke icon: hidden from screen readers, coloured by `currentColor`. */
export function Icon({ name, size = 18, className }: IconProps)
{
    const shapes = iconShapes[iconName(name)];

    return (
        <svg
            aria-hidden="true"
            focusable="false"
            class={className ? `icon ${className}` : "icon"}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
            stroke-linejoin="round"
        >
            {shapes.map(([tag, attributes], index) => h(tag, { key: index, ...attributes }))}
        </svg>
    );
}

/** `name` when the icon set has it, else the `file` icon. */
export function iconName(name: string | null | undefined): IconName
{
    return name && Object.prototype.hasOwnProperty.call(iconShapes, name) ? name as IconName : FALLBACK_ICON;
}
