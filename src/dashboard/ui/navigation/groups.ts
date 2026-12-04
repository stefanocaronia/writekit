import type { NavigationItem, NavigationKind } from "../data/index.ts";

export interface NavigationGroup
{
    /** Names the group through `navigation.groups.<id>`. */
    id: "project" | "world" | "quality" | "output";
    items: NavigationItem[];
}

const GROUPS: { id: NavigationGroup["id"]; kinds: NavigationKind[] }[] = [
    { id: "project", kinds: ["overview", "plan", "book", "manuscript", "outline", "timeline"] },
    { id: "world", kinds: ["collection", "notes"] },
    { id: "quality", kinds: ["problems", "statistics"] },
    { id: "output", kinds: ["translations", "builds"] },
];

/** The sidebar's groups in their fixed order, each with the project's items of its kinds; empty groups are left out. */
export function navigationGroups(navigation: NavigationItem[]): NavigationGroup[]
{
    return GROUPS
        .map((group) => ({ id: group.id, items: navigation.filter((item) => group.kinds.includes(item.kind)) }))
        .filter((group) => group.items.length > 0);
}
