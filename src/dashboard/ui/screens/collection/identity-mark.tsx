import type { Collection } from "../../data/index.ts";
import { Avatar, IconChip } from "../../components/index.ts";
import { isPeople } from "./entries.ts";

interface IdentityMarkProps
{
    collection: Pick<Collection, "icon">;
    name: string;
    /** "large" is the 44px mark at the head of the entry card. */
    size?: "regular" | "large";
}

/** An entry's mark: an avatar with initials for people, else the collection's icon on a tinted square. */
export function IdentityMark({ collection, name, size = "regular" }: IdentityMarkProps)
{
    if (isPeople(collection)) {
        return <Avatar name={name} size={size} />;
    }

    return (
        <span class={`identity-mark identity-mark--${size}`}>
            <IconChip icon={collection.icon} size={size === "large" ? "large" : "small"} />
        </span>
    );
}
