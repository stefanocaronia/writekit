import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

/** The rule that turns an event's `chapter` into a chapter number, shared by the validator and the snapshot. */
export { chapterNumber as eventChapterNumber } from "./markdown-files.js";

export interface TimelineEvent {
    date: string;
    description: string;
    chapter: string;
}

/** The `events` of `timeline.yaml` as written; none when the file is missing or invalid. */
export async function loadTimeline(projectDir: string): Promise<TimelineEvent[]> {
    try {
        const raw = await readFile(join(projectDir, "timeline.yaml"), "utf-8");
        const data = parseYaml(raw) as { events?: TimelineEvent[] };
        return Array.isArray(data?.events) ? data.events : [];
    } catch {
        return [];
    }
}
