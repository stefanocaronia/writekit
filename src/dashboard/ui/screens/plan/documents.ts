import type { Issue, NavigationItem, PlanningDocument } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";

/** An act of `data.acts` that has something to show. */
export interface Act
{
    name: string;
    summary: string;
}

/** What a document's row says on the right. */
export type DocumentFigure =
    | { kind: "missing" }
    | { kind: "invalid" }
    | { kind: "sample" }
    | { kind: "events"; count: number }
    | { kind: "acts"; count: number }
    | { kind: "words"; count: number }
    | { kind: "none" };

const TIMELINE_FILE = "timeline.yaml";
const OUTLINE_FOLDER = "outline/";
const DEFAULT_ICON = "file";
const ICONS: Record<string, string> = {
    "synopsis.md": "file",
    "outline/plot.md": "plan",
    "timeline.yaml": "timeline",
    "style.yaml": "words",
    "backcover.md": "novel",
    "bibliography.yaml": "collection",
};

/** A document's name: `document.<path without extension>` when a translation has it ("document.outline.plot"), else its own name. */
export function documentName(document: Pick<PlanningDocument, "path" | "name">, translator: Translator): string
{
    const key = `document.${document.path.replace(/\.[^./]+$/, "").split("/").join(".")}`;
    return translator.has(key) ? translator.translate(key) : document.name;
}

export function documentIcon(path: string): string
{
    return ICONS[path] ?? DEFAULT_ICON;
}

/** True when the document is shown as a card: Markdown that is written or still the sample, YAML that reads (the timeline has its own screen). */
export function isReadable(document: PlanningDocument): boolean
{
    if (document.format === "markdown") {
        return document.state === "ok" || document.state === "sample";
    }

    return document.state === "ok" && document.path !== TIMELINE_FILE;
}

/** Documents missing or unreadable. */
export function documentsNeedingAttention(documents: PlanningDocument[]): number
{
    return documents.filter((document) => document.state === "missing" || document.state === "invalid").length;
}

/** The timeline file gets its own row behaviour only when the project shows a timeline. */
export function isTimelineRow(document: PlanningDocument, navigation: NavigationItem[]): boolean
{
    return document.path === TIMELINE_FILE && navigation.some((item) => item.kind === "timeline");
}

/** The figure on the right of a document's row. */
export function documentFigure(document: PlanningDocument, navigation: NavigationItem[], timelineEvents: number): DocumentFigure
{
    if (document.state === "missing" || document.state === "invalid") {
        return { kind: document.state };
    }

    if (document.state === "sample") {
        return { kind: "sample" };
    }

    if (isTimelineRow(document, navigation)) {
        return { kind: "events", count: timelineEvents };
    }

    if (document.format !== "markdown") {
        return { kind: "none" };
    }

    const acts = document.data.acts;
    return Array.isArray(acts) && acts.length > 0 ? { kind: "acts", count: acts.length } : { kind: "words", count: document.words };
}

/** The acts of `data.acts` when it is a list of mappings with a name or a summary; none otherwise. */
export function documentActs(document: PlanningDocument): Act[]
{
    const acts = document.data.acts;

    if (!Array.isArray(acts) || acts.length === 0 || !acts.every(isMapping)) {
        return [];
    }

    const shown = acts.map((act) => ({ name: text(act.name), summary: text(act.summary) }));
    return shown.some((act) => act.name || act.summary) ? shown : [];
}

/** The documents as the screen lists them: Markdown first, then the rest, each group in the snapshot's order. */
export function orderedDocuments(documents: PlanningDocument[]): PlanningDocument[]
{
    return [
        ...documents.filter((document) => document.format === "markdown"),
        ...documents.filter((document) => document.format !== "markdown"),
    ];
}

/** Where the "Chapter outline" row goes among the ordered documents: after the last `outline/` document, else after the last Markdown one. */
export function outlineRowPosition(documents: PlanningDocument[]): number
{
    const ordered = orderedDocuments(documents);
    const last = ordered.map((document) => document.path.startsWith(OUTLINE_FOLDER)).lastIndexOf(true);
    return last === -1 ? ordered.filter((document) => document.format === "markdown").length : last + 1;
}

/** The check's issues about the planning documents. */
export function documentIssues(issues: Issue[], documents: PlanningDocument[]): Issue[]
{
    const paths = new Set(documents.map((document) => document.path));
    return issues.filter((issue) => issue.file !== undefined && paths.has(issue.file));
}

/** An element id for a document's card. */
export function documentAnchor(path: string): string
{
    return `document-${path.replace(/[^A-Za-z0-9_-]+/g, "-")}`;
}

function isMapping(value: unknown): value is Record<string, unknown>
{
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string
{
    if (typeof value === "string") {
        return value.trim();
    }

    return typeof value === "number" ? String(value) : "";
}
