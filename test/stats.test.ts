import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { computeStats } from "../src/project/stats";
import { countWords } from "../src/support/words";

const SANDBOX = join(process.cwd(), "sandbox");
const NOVEL_DIR = join(SANDBOX, "test-stats-novel");
const UNTRACKED_DIR = join(SANDBOX, "test-stats-untracked");
const EMPTY_DIR = join(SANDBOX, "test-stats-empty");
const ESSAY_DIR = join(SANDBOX, "test-stats-essay");

function writeFiles(baseDir: string, files: Record<string, string>): void {
    for (const [relativePath, content] of Object.entries(files)) {
        const fullPath = join(baseDir, relativePath);
        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, content, "utf-8");
    }
}

function repeated(word: string, count: number): string {
    return Array(count).fill(word).join(" ");
}

function chapter(frontmatter: string, body: string): string {
    return `---\n${frontmatter}\n---\n\n${body}\n`;
}

function config(type: string): string {
    return `type: ${type}\ntitle: Stats Test\nauthor: Jane Doe\nlanguage: en\n`;
}

describe("countWords", () => {
    it("counts whitespace-separated words, ignoring leading and trailing whitespace", () => {
        expect(countWords("")).toBe(0);
        expect(countWords("  one\ttwo\n\nthree  ")).toBe(3);
    });
});

describe("computeStats", () => {
    beforeAll(() => {
        mkdirSync(SANDBOX, { recursive: true });

        writeFiles(NOVEL_DIR, {
            "config.yaml": config("novel"),
            "manuscript/prologue.md": chapter("title: Prologue", "It all began."),
            "manuscript/01-arrival.md": chapter("chapter: 1\ntitle: Arrival\ndraft: 2", repeated("harbour", 100)),
            "manuscript/02-storm.md": chapter("chapter: 2\ntitle: Storm\ndraft: 3", repeated("lighthouse", 100)),
            "manuscript/03-low-tide.md": chapter("chapter: 3\ntitle: Low Tide", repeated("gulls", 100)),
            "characters/ann.md": "# Ann\n",
            "characters/bob.md": "# Bob\n",
            "characters/portrait.png": "",
            "world/port.md": "# Port\n",
        });

        writeFiles(UNTRACKED_DIR, {
            "config.yaml": config("novel"),
            "manuscript/part-01/part.yaml": "title: First\n",
            "manuscript/part-01/01-one.md": chapter("chapter: 1\ntitle: One", repeated("tide", 50)),
            "manuscript/part-01/02-two.md": chapter("chapter: 2\ntitle: Two", repeated("rock", 50)),
        });

        writeFiles(EMPTY_DIR, {
            "config.yaml": config("novel"),
        });
        mkdirSync(join(EMPTY_DIR, "manuscript"), { recursive: true });

        writeFiles(ESSAY_DIR, {
            "config.yaml": config("essay"),
            "manuscript/01-thesis.md": chapter("chapter: 1\ntitle: Thesis", "A short claim."),
            "arguments/first.md": "# First\n",
            "concepts/one.md": "# One\n",
            "concepts/two.md": "# Two\n",
        });
    });

    afterAll(() => {
        for (const dir of [NOVEL_DIR, UNTRACKED_DIR, EMPTY_DIR, ESSAY_DIR]) {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("computes totals, balance, drafts and folders of a novel", async () => {
        const stats = await computeStats(NOVEL_DIR);

        expect(stats.title).toBe("Stats Test");
        expect(stats.authors).toEqual(["Jane Doe"]);
        expect(stats.type).toBe("novel");
        expect(stats.language).toBe("en");
        expect(stats.chapters.map((item) => item.path)).toEqual([
            "manuscript/prologue.md",
            "manuscript/01-arrival.md",
            "manuscript/02-storm.md",
            "manuscript/03-low-tide.md",
        ]);
        expect(stats.chapters[0]).toMatchObject({ number: 0, words: 3, sectionKind: "prologue" });
        expect(stats.chapters[1]).toMatchObject({ number: 1, title: "Arrival", words: 100, draft: 2 });
        expect(stats.chapters[3].draft).toBeUndefined();
        expect(stats.totalWords).toBe(303);
        expect(stats.readingMinutes).toBe(2);
        expect(stats.averageWords).toBe(76);
        expect(stats.variation).toBe(55);
        expect(stats.balance).toBe("uneven");
        expect(stats.drafts).toEqual({
            tracked: 2,
            total: 3,
            latest: 3,
            average: 2.5,
            distribution: { "2": 1, "3": 1 },
        });
        expect(stats.folders.characters).toBe(2);
        expect(stats.folders.world).toBe(1);
        expect(stats.folders.notes).toBe(0);
        expect(stats.folders).not.toHaveProperty("manuscript");
        expect(stats.folders).not.toHaveProperty("build");
        expect(stats.folders).not.toHaveProperty("assets");
        expect(stats.contributors).toBe(0);
        expect(stats.frequentWords.map((item) => item.word)).toEqual(["harbour", "lighthouse", "gulls", "all", "began"]);
    });

    it("reports no draft numbers when drafts are not tracked", async () => {
        const stats = await computeStats(UNTRACKED_DIR);

        expect(stats.chapters.map((item) => item.path)).toEqual([
            "manuscript/part-01/01-one.md",
            "manuscript/part-01/02-two.md",
        ]);
        expect(stats.chapters[0].part).toBe("First");
        expect(stats.totalWords).toBe(100);
        expect(stats.variation).toBe(0);
        expect(stats.balance).toBe("balanced");
        expect(stats.drafts).toEqual({ tracked: 0, total: 2, latest: null, average: null, distribution: {} });
        expect(stats.frequentWords).toEqual([]);
    });

    it("handles an empty manuscript", async () => {
        const stats = await computeStats(EMPTY_DIR);

        expect(stats.chapters).toEqual([]);
        expect(stats.totalWords).toBe(0);
        expect(stats.readingMinutes).toBe(0);
        expect(stats.averageWords).toBe(0);
        expect(stats.variation).toBe(0);
        expect(stats.balance).toBe("balanced");
        expect(stats.drafts).toEqual({ tracked: 0, total: 0, latest: null, average: null, distribution: {} });
        expect(stats.frequentWords).toEqual([]);
    });

    it("counts the folders the essay type declares", async () => {
        const stats = await computeStats(ESSAY_DIR);

        expect(stats.type).toBe("essay");
        expect(stats.folders.arguments).toBe(1);
        expect(stats.folders.concepts).toBe(2);
        expect(stats.folders).not.toHaveProperty("characters");
        expect(stats.folders).not.toHaveProperty("world");
    });
});
