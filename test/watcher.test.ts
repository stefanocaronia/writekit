import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { changeAffectsBuild, watchProject, type ProjectWatcher } from "../dist/project/watcher.js";

const SANDBOX = join(process.cwd(), "sandbox");
const PROJECT_DIR = join(SANDBOX, "test-watcher");
const DEBOUNCE = 100;
// Long enough for the debounce and a slow file system event, short enough to keep the suite quick.
const SETTLE = 700;

const FILES = [
    "config.yaml",
    "AGENTS.md",
    ".hidden.md",
    "build/book.html",
    "manuscript/01-one.md",
    "manuscript/02-two.md",
    "manuscript/part-01/03-three.md",
    "notes/idea.md",
];

function writeProjectFile(relativePath: string, content: string): void {
    const fullPath = join(PROJECT_DIR, relativePath);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf-8");
}

function wait(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitFor(condition: () => boolean, timeout = 5_000): Promise<void> {
    const deadline = Date.now() + timeout;

    while (!condition()) {
        if (Date.now() > deadline) {
            throw new Error(`Condition not met within ${timeout} ms.`);
        }

        await wait(20);
    }
}

describe("watchProject", () => {
    let watcher: ProjectWatcher | null = null;

    beforeEach(async () => {
        rmSync(PROJECT_DIR, { recursive: true, force: true });

        for (const file of FILES) {
            writeProjectFile(file, "start\n");
        }

        // File systems that batch events (macOS) must not report the setup writes to the watcher.
        await wait(200);
    });

    afterEach(() => {
        watcher?.close();
        watcher = null;
        rmSync(PROJECT_DIR, { recursive: true, force: true });
    });

    it("calls onChange once after the debounce with the project-relative path", async () => {
        const calls: string[] = [];
        watcher = await watchProject(PROJECT_DIR, (path) => {
            calls.push(path);
        }, { debounceMilliseconds: DEBOUNCE });

        writeProjectFile("manuscript/01-one.md", "first edit\n");
        writeProjectFile("manuscript/01-one.md", "second edit\n");
        await wait(SETTLE);

        expect(calls).toEqual(["manuscript/01-one.md"]);
    });

    it("runs exactly once more when changes arrive during a slow handler", async () => {
        const calls: string[] = [];
        let finished = 0;
        watcher = await watchProject(PROJECT_DIR, async (path) => {
            calls.push(path);
            await wait(800);
            finished++;
        }, { debounceMilliseconds: DEBOUNCE });

        writeProjectFile("manuscript/01-one.md", "edit\n");
        await waitFor(() => calls.length === 1);

        writeProjectFile("notes/idea.md", "edit while busy\n");
        await wait(250);
        writeProjectFile("manuscript/02-two.md", "another edit while busy\n");
        await waitFor(() => finished === 2);
        await wait(SETTLE);

        expect(calls).toEqual(["manuscript/01-one.md", "manuscript/02-two.md"]);
        expect(finished).toBe(2);
    });

    it("reports a chapter inside a part folder", async () => {
        const calls: string[] = [];
        watcher = await watchProject(PROJECT_DIR, (path) => {
            calls.push(path);
        }, { debounceMilliseconds: DEBOUNCE });

        writeProjectFile("manuscript/part-01/03-three.md", "edit\n");
        await wait(SETTLE);

        expect(calls).toEqual(["manuscript/part-01/03-three.md"]);
        expect(changeAffectsBuild("manuscript/part-01/03-three.md")).toBe(true);
    });

    it("ignores hidden files, AGENTS.md and build/", async () => {
        const calls: string[] = [];
        watcher = await watchProject(PROJECT_DIR, (path) => {
            calls.push(path);
        }, { debounceMilliseconds: DEBOUNCE });

        writeProjectFile("AGENTS.md", "edit\n");
        writeProjectFile(".hidden.md", "edit\n");
        writeProjectFile("build/book.html", "edit\n");
        await wait(SETTLE);

        expect(calls).toEqual([]);
    });

    it("stops calling onChange after close", async () => {
        const calls: string[] = [];
        watcher = await watchProject(PROJECT_DIR, (path) => {
            calls.push(path);
        }, { debounceMilliseconds: DEBOUNCE });

        watcher.close();
        writeProjectFile("manuscript/01-one.md", "edit after close\n");
        await wait(SETTLE);

        expect(calls).toEqual([]);
    });
});

describe("changeAffectsBuild", () => {
    it("is true for content and settings, false for planning material", () => {
        expect(changeAffectsBuild("manuscript/01-one.md")).toBe(true);
        expect(changeAffectsBuild("config.yaml")).toBe(true);
        expect(changeAffectsBuild("assets/cover.jpg")).toBe(true);
        expect(changeAffectsBuild("notes/idea.md")).toBe(false);
        expect(changeAffectsBuild("characters/anna.md")).toBe(false);
        expect(changeAffectsBuild("outline/chapters/01.md")).toBe(false);
    });
});
