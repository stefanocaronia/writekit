import type { ProjectType } from "../project/project-type.js";
import type { Collection } from "../project/collections.js";

export type NavigationKind = "overview" | "plan" | "manuscript" | "outline" | "timeline" | "collection" | "notes" | "problems" | "statistics" | "builds";

export interface NavigationItem {
    id: string;
    kind: NavigationKind;
    label: string;
    icon: string | null;
    /** The folder a collection item shows. */
    folder?: string;
    count?: number;
}

/** What the navigation counts, already loaded. */
export interface NavigationCounts {
    /** Planning documents. */
    documents: number;
    chapters: number;
    outlineChapters: number;
    timelineEvents: number;
    collections: Collection[];
    notes: number;
    issues: number;
    builds: number;
}

/** The dashboard's sections, from the type definition and the loaded data only, never from the type's name. */
export function buildNavigation(typeDef: ProjectType, counts: NavigationCounts): NavigationItem[] {
    const items: NavigationItem[] = [
        fixedItem("overview", "Overview"),
    ];

    if (counts.documents > 0) {
        items.push(fixedItem("plan", "Plan", counts.documents));
    }

    items.push(fixedItem("manuscript", "Manuscript", counts.chapters));

    if (typeDef.dirs.includes("outline/chapters")) {
        items.push(fixedItem("outline", "Outline", counts.outlineChapters));
    }

    if (typeDef.files.includes("timeline.yaml")) {
        items.push(fixedItem("timeline", "Timeline", counts.timelineEvents));
    }

    for (const collection of counts.collections) {
        items.push({
            id: collection.folder,
            kind: "collection",
            label: collection.label,
            icon: collection.icon,
            folder: collection.folder,
            count: collection.entries.length,
        });
    }

    if (typeDef.dirs.includes("notes")) {
        items.push(fixedItem("notes", "Notes", counts.notes));
    }

    items.push(
        fixedItem("problems", "Problems", counts.issues),
        fixedItem("statistics", "Statistics"),
        fixedItem("builds", "Builds", counts.builds),
    );

    return items;
}

/** An item that is not a collection: its id and icon are its kind. */
function fixedItem(kind: Exclude<NavigationKind, "collection">, label: string, count?: number): NavigationItem {
    const item: NavigationItem = { id: kind, kind, label, icon: kind };
    if (count !== undefined) {
        item.count = count;
    }
    return item;
}
