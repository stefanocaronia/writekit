import type { NavigationItem, NavigationKind } from "../data/index.ts";

/**
 * A screen of the dashboard: a navigation kind, the folder and entry for a collection, the chapter's anchor for the manuscript,
 * the note for the notes, the language for the translations.
 */
export interface Route
{
    kind: NavigationKind;
    folder?: string;
    /** A collection entry's file name without extension, `mara-voss`. */
    entry?: string;
    anchor?: string;
    /** A note's file name without extension, `big-idea`. */
    note?: string;
    /** A translation's language, `en`, or its folder's name when it has none. */
    language?: string;
}

const DEFAULT_ROUTE: Route = { kind: "overview" };
const KINDS: NavigationKind[] = ["overview", "plan", "book", "manuscript", "outline", "timeline", "collection", "notes", "problems", "statistics", "translations", "builds"];

/**
 * The route of a location hash: `#/problems`, `#/collection/characters`, `#/collection/characters/mara-voss`,
 * `#/manuscript/chapter-3`, `#/notes/big-idea`, `#/translations/en`; anything else is the overview.
 */
export function parseRoute(hash: string): Route
{
    const [kind, ...rest] = hash.replace(/^#\/?/, "").split("/");

    if (kind === "collection") {
        // The folder is one encoded segment, as `collectionHref` writes it; what follows names the entry.
        const folder = safeDecode(rest[0] ?? "");
        const entry = safeDecode(rest.slice(1).join("/"));

        if (!folder) {
            return DEFAULT_ROUTE;
        }

        return entry ? { kind, folder, entry } : { kind, folder };
    }

    if (kind === "manuscript") {
        const anchor = safeDecode(rest.join("/"));
        return anchor ? { kind, anchor } : { kind };
    }

    if (kind === "notes") {
        const note = safeDecode(rest.join("/"));
        return note ? { kind, note } : { kind };
    }

    if (kind === "translations") {
        const language = safeDecode(rest.join("/"));
        return language ? { kind, language } : { kind };
    }

    if ((KINDS as string[]).includes(kind)) {
        return { kind: kind as NavigationKind };
    }

    return DEFAULT_ROUTE;
}

/** The link to a navigation item's screen. */
export function routeHref(item: Pick<NavigationItem, "kind" | "folder">): string
{
    if (item.kind === "collection") {
        return collectionHref(item.folder ?? "");
    }

    return `#/${item.kind}`;
}

/** The link to a collection's screen, or to one of its entries by file name without extension. */
export function collectionHref(folder: string, entry?: string): string
{
    const base = `#/collection/${encodeURIComponent(folder)}`;
    return entry ? `${base}/${encodeURIComponent(entry)}` : base;
}

/** The name an entry has in the address: its file name without extension, "characters/mara-voss.md" → "mara-voss". */
export function entryName(path: string): string
{
    const file = path.slice(path.lastIndexOf("/") + 1);
    return file.replace(/\.md$/i, "");
}

/** The link to one chapter in the Manuscript screen, by its anchor in the book. */
export function manuscriptHref(anchor: string): string
{
    return `#/manuscript/${encodeURIComponent(anchor)}`;
}

/** The link to one note in the Notes screen, by its file name without extension. */
export function notesHref(note: string): string
{
    return `#/notes/${encodeURIComponent(note)}`;
}

/** The link to one translation in the Translations screen, by its language. */
export function translationsHref(language: string): string
{
    return `#/translations/${encodeURIComponent(language)}`;
}

/** The navigation item a route shows, if the project has it. */
export function routeItem(navigation: NavigationItem[], route: Route): NavigationItem | undefined
{
    return navigation.find((item) => item.kind === route.kind && (route.kind !== "collection" || item.folder === route.folder));
}

function safeDecode(text: string): string
{
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
}
