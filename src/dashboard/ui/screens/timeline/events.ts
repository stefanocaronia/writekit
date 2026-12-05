import type { ChapterEntry, Issue, OutlineEntry, TimelineEntry } from "../../data/index.ts";
import { manuscriptChapter } from "../outline/index.ts";

export const TIMELINE_FILE = "timeline.yaml";

/** The chapter an event names: none, one the project has (outlined or written), or a number nothing matches. */
export type EventChapter =
    | { kind: "none" }
    | { kind: "known"; number: number; title: string; written: boolean }
    | { kind: "unknown"; number: number };

/** How an event's dot is drawn on the rail. */
export type DotState = "written" | "open" | "warning";

/** A dot of the chronology chart, placed in percent of the plot. */
export interface ChartPoint
{
    position: number;
    chapter: number;
    x: number;
    y: number;
    warning: boolean;
    outOfStep: boolean;
}

/** The timeline's issues: those whose file is timeline.yaml. */
export function timelineIssues(issues: Issue[]): Issue[]
{
    return issues.filter((issue) => issue.file === TIMELINE_FILE);
}

/** The issues about one event, by its position in the file. */
export function eventIssues(issues: Issue[], position: number): Issue[]
{
    return issues.filter((issue) => issue.file === TIMELINE_FILE && issue.entry === position);
}

/** The chapter of an event: its title from the manuscript, else from the outline. */
export function eventChapter(event: TimelineEntry, chapters: ChapterEntry[], outline: OutlineEntry[]): EventChapter
{
    const number = event.chapterNumber;

    if (number === null || number === undefined) {
        return { kind: "none" };
    }

    const written = manuscriptChapter(chapters, number);
    const outlined = outline.find((entry) => entry.chapter === number);

    if (!written && !outlined) {
        return { kind: "unknown", number };
    }

    return { kind: "known", number, title: written?.title || outlined?.title || "", written: written !== undefined };
}

/** Warning when the event has an issue; filled when its chapter is written; hollow otherwise. */
export function dotState(chapter: EventChapter, hasIssue: boolean): DotState
{
    if (hasIssue) {
        return "warning";
    }

    return chapter.kind === "known" && chapter.written ? "written" : "open";
}

/** The events that name a chapter, in file order. */
export function linkedEvents(events: TimelineEntry[]): (TimelineEntry & { chapterNumber: number })[]
{
    return events.filter((event): event is TimelineEntry & { chapterNumber: number } => typeof event.chapterNumber === "number");
}

/** The dots of the chart: across, the order of the events that name a chapter; up, the chapter number from the lowest to the highest. */
export function chartPoints(events: TimelineEntry[], issues: Issue[]): ChartPoint[]
{
    const linked = linkedEvents(events);
    const numbers = linked.map((event) => event.chapterNumber);
    const lowest = Math.min(...numbers);
    const highest = Math.max(...numbers);

    return linked.map((event, index) => ({
        position: event.position,
        chapter: event.chapterNumber,
        x: linked.length > 1 ? (index / (linked.length - 1)) * 100 : 50,
        y: highest > lowest ? ((event.chapterNumber - lowest) / (highest - lowest)) * 100 : 50,
        warning: eventIssues(issues, event.position).length > 0,
        outOfStep: index > 0 && event.chapterNumber < linked[index - 1].chapterNumber,
    }));
}

/** Events whose chapter comes before the chapter of the previous event that names one. */
export function outOfStepCount(events: TimelineEntry[]): number
{
    const linked = linkedEvents(events);
    return linked.filter((event, index) => index > 0 && event.chapterNumber < linked[index - 1].chapterNumber).length;
}

/** The event's text as written, or "" when it is not text. */
export function eventText(value: unknown): string
{
    if (typeof value === "string") {
        return value.trim();
    }

    return typeof value === "number" ? String(value) : "";
}
