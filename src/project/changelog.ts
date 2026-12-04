import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BookConfig, Chapter } from "./parse.js";
import { countWords } from "../support/words.js";

export interface ChangedChapter {
    filename: string;
    title: string;
}

export interface UpdatedChapter extends ChangedChapter {
    /** Set when the title changed. */
    titleChange?: { from: string; to: string };
    /** Set when the draft changed; null stands for no draft. */
    draftChange?: { from: number | null; to: number | null };
    /** Set when the word count changed. */
    wordsChange?: { from: number; to: number; delta: number };
}

/** What changed in the chapters since the last build, as the build changelog reports it. */
export interface BuildChanges {
    /** When the build compared with was made (ISO 8601). */
    comparedWith: string;
    added: ChangedChapter[];
    removed: ChangedChapter[];
    /** Chapters whose content changed; one without any `…Change` changed only in its text. */
    updated: UpdatedChapter[];
}

/** Writes `build/reports/changelog.md` and records the chapters for the next build. */
export async function generateBuildChangelog(
    projectDir: string,
    config: BookConfig,
    chapters: Chapter[],
): Promise<void> {
    const changes = await compareWithLastBuild(projectDir, chapters);
    const current = snapshotForBuild(config, chapters);

    await mkdir(join(projectDir, ".writekit"), { recursive: true });
    await mkdir(join(projectDir, "build", "reports"), { recursive: true });
    await writeFile(changelogPath(projectDir), renderChangelog(config, changes));
    await writeFile(snapshotPath(projectDir), JSON.stringify(current, null, 2));
}

/** The chapters compared with `.writekit/build-snapshot.json`, nothing written; null when there is no previous build. */
export async function compareWithLastBuild(projectDir: string, chapters: Chapter[]): Promise<BuildChanges | null> {
    const previous = await loadPreviousSnapshot(projectDir);
    return previous ? compareSnapshots(previous, chapterSnapshots(chapters)) : null;
}

interface ChapterSnapshot {
    filename: string;
    title: string;
    draft?: number;
    words: number;
    hash: string;
}

interface BuildSnapshot {
    generated_at: string;
    title: string;
    type: string;
    chapters: ChapterSnapshot[];
}

function snapshotPath(projectDir: string): string {
    return join(projectDir, ".writekit", "build-snapshot.json");
}

function changelogPath(projectDir: string): string {
    return join(projectDir, "build", "reports", "changelog.md");
}

function chapterSnapshots(chapters: Chapter[]): ChapterSnapshot[] {
    return chapters
        .filter((chapter) => chapter.number > 0 && !chapter.sectionKind)
        .map((chapter) => ({
            filename: chapter.filename,
            title: chapter.title,
            draft: chapter.draft,
            words: countWords(chapter.body),
            hash: createHash("sha1")
                .update(JSON.stringify({
                    title: chapter.title,
                    draft: chapter.draft ?? null,
                    body: chapter.body,
                }))
                .digest("hex"),
        }));
}

async function loadPreviousSnapshot(projectDir: string): Promise<BuildSnapshot | null> {
    try {
        const raw = await readFile(snapshotPath(projectDir), "utf-8");
        const snapshot = JSON.parse(raw) as BuildSnapshot;
        return Array.isArray(snapshot?.chapters) ? snapshot : null;
    } catch {
        return null;
    }
}

function snapshotForBuild(config: BookConfig, chapters: Chapter[]): BuildSnapshot {
    return {
        generated_at: new Date().toISOString(),
        title: config.title,
        type: config.type || "novel",
        chapters: chapterSnapshots(chapters),
    };
}

function compareSnapshots(previous: BuildSnapshot, current: ChapterSnapshot[]): BuildChanges {
    const previousMap = new Map(previous.chapters.map((chapter) => [chapter.filename, chapter]));
    const currentMap = new Map(current.map((chapter) => [chapter.filename, chapter]));
    const updated: UpdatedChapter[] = [];

    for (const chapter of current) {
        const before = previousMap.get(chapter.filename);
        if (before && before.hash !== chapter.hash) {
            updated.push(chapterUpdate(before, chapter));
        }
    }

    return {
        comparedWith: previous.generated_at,
        added: current.filter((chapter) => !previousMap.has(chapter.filename)).map(changedChapter),
        removed: previous.chapters.filter((chapter) => !currentMap.has(chapter.filename)).map(changedChapter),
        updated,
    };
}

function changedChapter(chapter: ChapterSnapshot): ChangedChapter {
    return { filename: chapter.filename, title: chapter.title };
}

function chapterUpdate(previous: ChapterSnapshot, current: ChapterSnapshot): UpdatedChapter {
    const update: UpdatedChapter = changedChapter(current);
    if (previous.title !== current.title) {
        update.titleChange = { from: previous.title, to: current.title };
    }
    if (previous.draft !== current.draft) {
        update.draftChange = { from: previous.draft ?? null, to: current.draft ?? null };
    }
    if (previous.words !== current.words) {
        update.wordsChange = { from: previous.words, to: current.words, delta: current.words - previous.words };
    }
    return update;
}

function updateDetails(update: UpdatedChapter): string[] {
    const details: string[] = [];
    if (update.titleChange) {
        details.push(`title: "${update.titleChange.from}" -> "${update.titleChange.to}"`);
    }
    if (update.draftChange) {
        details.push(`draft: ${update.draftChange.from ?? "—"} -> ${update.draftChange.to ?? "—"}`);
    }
    if (update.wordsChange) {
        const { from, to, delta } = update.wordsChange;
        const sign = delta > 0 ? "+" : "";
        details.push(`words: ${from} -> ${to} (${sign}${delta})`);
    }
    return details;
}

function renderChangelog(config: BookConfig, changes: BuildChanges | null): string {
    if (!changes) {
        return `# Changelog — ${config.title}

> Auto-generated at build time. Do not edit.

No previous build snapshot found. This is the first tracked build.
`;
    }

    const { added, removed, updated } = changes;
    if (added.length === 0 && removed.length === 0 && updated.length === 0) {
        return `# Changelog — ${config.title}

> Auto-generated at build time. Do not edit.

No content changes since the previous build snapshot.
`;
    }

    const sections: string[] = [];

    if (added.length > 0) {
        sections.push(`## Added chapters

${added.map((chapter) => `- \`${chapter.filename}\` — ${chapter.title}`).join("\n")}
`);
    }

    if (removed.length > 0) {
        sections.push(`## Removed chapters

${removed.map((chapter) => `- \`${chapter.filename}\` — ${chapter.title}`).join("\n")}
`);
    }

    if (updated.length > 0) {
        sections.push(`## Updated chapters

${updated.map((chapter) => `- \`${chapter.filename}\` — ${updateDetails(chapter).join("; ")}`).join("\n")}
`);
    }

    return `# Changelog — ${config.title}

> Auto-generated at build time. Do not edit.

Compared with snapshot: ${changes.comparedWith}

${sections.join("\n")}
`;
}
