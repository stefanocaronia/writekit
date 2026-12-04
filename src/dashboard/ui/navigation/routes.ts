import type { NavigationItem, NavigationKind } from "../data/index.ts";

/** A screen of the dashboard: a navigation kind, and the folder for a collection. */
export interface Route
{
    kind: NavigationKind;
    folder?: string;
}

const DEFAULT_ROUTE: Route = { kind: "overview" };
const KINDS: NavigationKind[] = ["overview", "plan", "manuscript", "outline", "timeline", "collection", "notes", "problems", "statistics", "builds"];

/** The route of a location hash: `#/problems`, `#/collection/characters`; anything else is the overview. */
export function parseRoute(hash: string): Route
{
    const [kind, ...rest] = hash.replace(/^#\/?/, "").split("/");

    if (kind === "collection") {
        const folder = safeDecode(rest.join("/"));
        return folder ? { kind, folder } : DEFAULT_ROUTE;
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
        return `#/collection/${encodeURIComponent(item.folder ?? "")}`;
    }

    return `#/${item.kind}`;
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
