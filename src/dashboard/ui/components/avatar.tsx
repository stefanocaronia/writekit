import { initials } from "../format/index.ts";

interface AvatarProps
{
    name: string;
    /** The first of a list stands out in the accent colour. */
    emphasis?: boolean;
}

export function Avatar({ name, emphasis = false }: AvatarProps)
{
    return <span aria-hidden="true" class={`avatar${emphasis ? " avatar--emphasis" : ""}`}>{initials(name)}</span>;
}
