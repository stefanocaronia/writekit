import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadProjectSnapshot, type ProjectSnapshot } from "../src/snapshot/index";
import { loadChapters } from "../src/project/parse";

const ROOT = process.cwd();
const CLI = `node ${join(ROOT, "dist", "cli.js")}`;
const SANDBOX = join(ROOT, "sandbox");
const NOVEL_DIR = join(SANDBOX, "test-snapshot-novel");
const PARTS_DIR = join(SANDBOX, "test-snapshot-parts");
const ESSAY_DIR = join(SANDBOX, "test-snapshot-essay");
const BROKEN_DIR = join(SANDBOX, "test-snapshot-broken");
const FRESH_NAME = "test-snapshot-fresh";
const FRESH_DIR = join(SANDBOX, FRESH_NAME);
const BUILT_NAME = "test-snapshot-built";
const BUILT_DIR = join(SANDBOX, BUILT_NAME);
const ALL_DIRS = [NOVEL_DIR, PARTS_DIR, ESSAY_DIR, BROKEN_DIR, FRESH_DIR, BUILT_DIR];

function run(cmd: string, cwd: string): string {
    return execSync(cmd, { cwd, encoding: "utf-8", timeout: 60_000 });
}

function writeFiles(baseDir: string, files: Record<string, string>): void {
    for (const [relativePath, content] of Object.entries(files)) {
        const fullPath = join(baseDir, relativePath);
        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, content, "utf-8");
    }
}

function markdown(frontmatter: string, body = ""): string {
    return `---\n${frontmatter}\n---\n\n${body}\n`;
}

function config(type: string): string {
    return `type: ${type}\ntitle: Snapshot Test\nauthor: Jane Doe\nlanguage: en\n`;
}

function expectJsonRoundTrip(snapshot: ProjectSnapshot): void {
    expect(JSON.parse(JSON.stringify(snapshot))).toStrictEqual(snapshot);
}

describe("loadProjectSnapshot", () => {
    beforeAll(() => {
        mkdirSync(SANDBOX, { recursive: true });
        for (const dir of ALL_DIRS) {
            rmSync(dir, { recursive: true, force: true });
        }

        writeFiles(NOVEL_DIR, {
            "config.yaml": config("novel"),
            "manuscript/01-arrival.md": markdown("chapter: 1\ntitle: Arrival\npov: Ann", "The harbour was quiet."),
            "manuscript/02-storm.md": markdown("chapter: 2\ntitle: Storm\npov: Ghost", "Wind."),
            "characters/ann.md": markdown(
                "name: Ann\nrole: lead\nrelationships:\n  - Bob\n  - { character: Cara, type: rival }",
                "# Ann\n\nIntro words.\n\n## Past\n\none two three\n\n### Detail\n\n## Goals\n\nfour five",
            ),
            "characters/bob.md": markdown("name: Bob\nrole: friend\nrelationships:\n  - { name: ann, type: ally }"),
            "world/port.md": markdown("name: Port\ntype: city", "A harbour town."),
            "outline/chapters/01.md": markdown("chapter: 1\ntitle: Arrival\npov: Ann\ncharacters: [Ann, Bob]\nlocation: Port", "Ann arrives."),
            "outline/chapters/03.md": markdown("chapter: 3\ntitle: Return\ncharacters: [Bob]"),
            "timeline.yaml": "events:\n  - date: \"1900\"\n    description: Arrival\n    chapter: 1\n  - date: \"1901\"\n    description: Storm\n    chapter: 2\n",
            "notes/idea.md": "# Big idea\n\nThe sea remembers.\n",
            "notes/raw.md": "just words\n",
        });

        writeFiles(PARTS_DIR, {
            "config.yaml": config("novel"),
            "manuscript/prologue.md": markdown("title: Prologue\npov: Ann", "Before."),
            "manuscript/part-01/part.yaml": "title: First\n",
            "manuscript/part-01/01-one.md": markdown("chapter: 1\ntitle: One\npov: Ann", "Tide."),
            "manuscript/part-02/part.yaml": "title: Second\n",
            "manuscript/part-02/02-two.md": markdown("chapter: 2\ntitle: Two\npov: ann", "Rock."),
            "characters/ann.md": markdown("name: Ann\nrole: lead"),
        });

        writeFiles(ESSAY_DIR, {
            "config.yaml": config("essay"),
            "manuscript/01-thesis.md": markdown("title: Thesis", "A short claim."),
            "arguments/first.md": markdown("claim: Cities grow\nrelated: [Density, Sprawl]"),
            "concepts/density.md": markdown("term: Density"),
        });

        writeFiles(BROKEN_DIR, {
            "config.yaml": "title: [unclosed\nauthor: Jane\n",
            "manuscript/01-no-frontmatter.md": "Just text, no frontmatter.\n",
        });

        run(`${CLI} init ${FRESH_NAME} --yes`, SANDBOX);
        run(`${CLI} init ${BUILT_NAME} --yes`, SANDBOX);
    }, 60_000);

    afterAll(() => {
        for (const dir of ALL_DIRS) {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("lists the navigation of a novel from its type and data", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);

        expect(snapshot.navigation.map((item) => item.id)).toEqual([
            "overview", "manuscript", "outline", "timeline", "characters", "world", "contributors", "notes", "problems", "statistics", "builds",
        ]);
        const counts = Object.fromEntries(snapshot.navigation.map((item) => [item.id, item.count]));
        expect(counts).toMatchObject({
            manuscript: 2,
            outline: 2,
            timeline: 2,
            characters: 2,
            world: 1,
            contributors: 0,
            notes: 2,
            problems: snapshot.check.issues.length,
            builds: 0,
        });
        expect(snapshot.navigation.find((item) => item.id === "world")).toMatchObject({
            kind: "collection", label: "Locations", icon: "locations", folder: "world",
        });
        expect(snapshot.project).toEqual({
            title: "Snapshot Test",
            authors: ["Jane Doe"],
            type: "novel",
            typeLabel: "Novel",
            language: "en",
            theme: "default",
            printPreset: "screen",
        });
        expectJsonRoundTrip(snapshot);
    });

    it("reads collection entries with keys, sections, references and appearances", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);
        const characters = snapshot.collections.find((collection) => collection.folder === "characters")!;

        expect(snapshot.collections.map((collection) => collection.folder)).toEqual(["characters", "world", "contributors"]);
        expect(characters).toMatchObject({ label: "Characters", icon: "characters", keyField: "name" });

        const [ann, bob] = characters.entries;
        expect(ann.path).toBe("characters/ann.md");
        expect(ann.key).toBe("Ann");
        expect(ann.data.role).toBe("lead");
        expect(ann.sections).toEqual([
            { heading: "Past", words: 4 },
            { heading: "Goals", words: 2 },
        ]);
        expect(ann.references).toEqual([
            { field: "relationships", label: "relationship target", target: "Bob", resolved: true },
            { field: "relationships", label: "relationship target", target: "Cara", kind: "rival", resolved: false },
        ]);
        expect(ann.appearsIn).toEqual([
            { path: "manuscript/01-arrival.md", chapter: 1, field: "pov" },
            { path: "outline/chapters/01.md", chapter: 1, field: "pov" },
            { path: "outline/chapters/01.md", chapter: 1, field: "characters" },
        ]);
        expect(bob.references).toEqual([
            { field: "relationships", label: "relationship target", target: "ann", kind: "ally", resolved: true },
        ]);
        expect(bob.appearsIn).toEqual([
            { path: "outline/chapters/01.md", chapter: 1, field: "characters" },
            { path: "outline/chapters/03.md", chapter: 3, field: "characters" },
        ]);

        const port = snapshot.collections.find((collection) => collection.folder === "world")!.entries[0];
        expect(port.appearsIn).toEqual([{ path: "outline/chapters/01.md", chapter: 1, field: "location" }]);
    });

    it("reports issues, chapters, outline, timeline and notes", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);

        const missing = snapshot.check.issues.find((issue) => issue.code === "references.missing" && issue.file === "manuscript/02-storm.md");
        expect(missing?.message).toContain("Ghost");
        expect(snapshot.check.warnings).toBe(snapshot.check.issues.filter((issue) => issue.level === "warning").length);

        const storm = snapshot.chapters.find((chapter) => chapter.path === "manuscript/02-storm.md")!;
        expect(storm.issues).toBe(snapshot.check.issues.filter((issue) => issue.file === "manuscript/02-storm.md").length);
        expect(storm.issues).toBeGreaterThan(0);
        expect(storm).toMatchObject({ number: 2, title: "Storm", pov: "Ghost", words: 1 });
        expect(storm.frontmatter).toEqual({ chapter: 2, title: "Storm", pov: "Ghost" });

        expect(snapshot.outline.map((chapter) => [chapter.path, chapter.written, chapter.words])).toEqual([
            ["outline/chapters/01.md", true, 2],
            ["outline/chapters/03.md", false, 0],
        ]);
        expect(snapshot.timeline.map((event) => event.description)).toEqual(["Arrival", "Storm"]);
        expect(snapshot.notes).toEqual([
            { path: "notes/idea.md", title: "Big idea", words: 6 },
            { path: "notes/raw.md", title: "raw", words: 2 },
        ]);
        expect(snapshot.stats?.totalWords).toBe(5);
        expect(snapshot.builds).toEqual([]);
        expect(snapshot.changes).toBeNull();
    });

    it("finds appearances in chapters inside parts, skipping section files", async () => {
        const snapshot = await loadProjectSnapshot(PARTS_DIR);
        const ann = snapshot.collections.find((collection) => collection.folder === "characters")!.entries[0];

        expect(ann.appearsIn).toEqual([
            { path: "manuscript/part-01/01-one.md", chapter: 1, field: "pov" },
            { path: "manuscript/part-02/02-two.md", chapter: 2, field: "pov" },
        ]);
        expect(snapshot.navigation.find((item) => item.id === "manuscript")?.count).toBe(2);
        expectJsonRoundTrip(snapshot);
    });

    it("shows the collections of an essay, with no characters and no timeline", async () => {
        const snapshot = await loadProjectSnapshot(ESSAY_DIR);

        expect(snapshot.collections.map(({ folder, label, icon }) => ({ folder, label, icon }))).toEqual([
            { folder: "arguments", label: "Arguments", icon: "arguments" },
            { folder: "concepts", label: "Concepts", icon: "concepts" },
            { folder: "contributors", label: "Contributors", icon: "character" },
        ]);
        expect(snapshot.navigation.map((item) => item.id)).toEqual([
            "overview", "manuscript", "arguments", "concepts", "contributors", "notes", "problems", "statistics", "builds",
        ]);
        expect(snapshot.project.typeLabel).toBe("Essay");

        const argument = snapshot.collections[0].entries[0];
        expect(argument.key).toBe("Cities grow");
        expect(argument.references).toEqual([
            { field: "related", label: "related reference", target: "Density", resolved: true },
            { field: "related", label: "related reference", target: "Sprawl", resolved: false },
        ]);
        expectJsonRoundTrip(snapshot);
    });

    it("does not throw on an invalid config.yaml", async () => {
        const snapshot = await loadProjectSnapshot(BROKEN_DIR);

        expect(snapshot.check.errors).toBeGreaterThan(0);
        expect(snapshot.check.issues.some((issue) => issue.code === "syntax.yaml.invalid")).toBe(true);
        expect(snapshot.project.type).toBe("novel");
        expect(typeof snapshot.project.title).toBe("string");
        expect(snapshot.chapters.map((chapter) => chapter.frontmatter)).toEqual([{}]);
        expect(snapshot.navigation[0].id).toBe("overview");
        expectJsonRoundTrip(snapshot);
    });

    it("throws only when there is no config.yaml", async () => {
        await expect(loadProjectSnapshot(join(SANDBOX, "test-snapshot-nowhere"))).rejects.toThrow("config.yaml");
    });

    it("reads a freshly initialised project", async () => {
        const snapshot = await loadProjectSnapshot(FRESH_DIR);

        expect(snapshot.project.title).not.toBe("");
        expect(snapshot.writekitVersion).toBe(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8")).version);
        expect(snapshot.chapters.length).toBeGreaterThan(0);
        expect(snapshot.stats).not.toBeNull();
        expect(snapshot.builds).toEqual([]);
        expect(snapshot.changes).toBeNull();
        expectJsonRoundTrip(snapshot);
    });

    it("tracks build outputs and the changes since the last build", { timeout: 120_000 }, async () => {
        run(`${CLI} build html`, BUILT_DIR);

        const built = await loadProjectSnapshot(BUILT_DIR);
        expect(built.builds).toHaveLength(1);
        expect(built.builds[0]).toMatchObject({ format: "html", chaptersBehind: 0 });
        expect(built.builds[0].path).toMatch(/^build\/.+\.html$/);
        expect(built.builds[0].sizeBytes).toBeGreaterThan(0);
        expect(built.changes).toEqual({ comparedWith: expect.any(String), added: [], removed: [], updated: [] });
        expectJsonRoundTrip(built);

        const chapter = (await loadChapters(BUILT_DIR)).find((item) => !item.sectionKind && item.number > 0)!;
        const chapterFile = join(BUILT_DIR, chapter.path);
        writeFileSync(chapterFile, `${readFileSync(chapterFile, "utf-8")}\nThree more words.\n`, "utf-8");
        const later = new Date(statSync(join(BUILT_DIR, built.builds[0].path)).mtimeMs + 60_000);
        utimesSync(chapterFile, later, later);

        const edited = await loadProjectSnapshot(BUILT_DIR);
        expect(edited.builds[0]).toMatchObject({ chaptersBehind: 1, stale: true });
        expect(edited.changes?.updated).toHaveLength(1);
        expect(edited.changes?.updated[0]).toMatchObject({ filename: chapter.filename, wordsChange: { delta: 3 } });
        expectJsonRoundTrip(edited);

        run(`${CLI} build html`, BUILT_DIR);

        const rebuilt = await loadProjectSnapshot(BUILT_DIR);
        expect(rebuilt.changes).toEqual({ comparedWith: expect.any(String), added: [], removed: [], updated: [] });
        expect(rebuilt.changes?.comparedWith).not.toBe(built.changes?.comparedWith);
        expect(readFileSync(join(BUILT_DIR, "build", "reports", "changelog.md"), "utf-8")).toContain(chapter.filename);
        expectJsonRoundTrip(rebuilt);
    });
});
