import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildNavigation, loadProjectSnapshot, type NavigationCounts, type ProjectSnapshot } from "../src/snapshot/index";
import { loadType } from "../src/project/project-type";
import { loadChapters } from "../src/project/parse";
import { renderProjectHtml } from "../src/formats/html";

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
const PLAN_NAME = "test-snapshot-plan";
const PLAN_DIR = join(SANDBOX, PLAN_NAME);
const BOOK_NAME = "test-snapshot-book";
const BOOK_DIR = join(SANDBOX, BOOK_NAME);
const LOCAL_DIR = join(SANDBOX, "test-snapshot-local-plugins");
const TRANSLATED_NAME = "test-snapshot-translated";
const TRANSLATED_DIR = join(SANDBOX, TRANSLATED_NAME);
const ALL_DIRS = [NOVEL_DIR, PARTS_DIR, ESSAY_DIR, BROKEN_DIR, FRESH_DIR, BUILT_DIR, PLAN_DIR, BOOK_DIR, LOCAL_DIR, TRANSLATED_DIR];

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
            "notes/raw.md": "---\nmood: calm\n---\njust words\n",
        });

        writeFiles(PARTS_DIR, {
            "config.yaml": config("novel"),
            "manuscript/prologue.md": markdown("title: Prologue\npov: Ann", "Before."),
            "manuscript/part-01/part.yaml": "title: First\n",
            "manuscript/part-01/01-one.md": markdown("chapter: 1\ntitle: One\npov: Ann", "Tide."),
            "manuscript/part-02/part.yaml": "title: Second\n",
            "manuscript/part-02/02-two.md": markdown("chapter: 2\ntitle: Two\npov: ann", "Rock."),
            "manuscript/epilogue.md": markdown("title: Epilogue", "After."),
            "characters/ann.md": markdown("name: Ann\nrole: lead"),
        });

        writeFiles(ESSAY_DIR, {
            "config.yaml": config("essay"),
            "manuscript/01-thesis.md": markdown("title: Thesis", "A short claim."),
            "arguments/first.md": markdown("claim: Cities grow\nrelated: [Density, Sprawl]"),
            "concepts/density.md": markdown("term: Density"),
            "reference/sources.txt": "Jacobs, 1961.\n",
            "reference/maps.pdf": "%PDF-1.4 not really",
            "reference/old/draft.md": "# Draft\n",
        });

        writeFiles(BROKEN_DIR, {
            "config.yaml": "title: [unclosed\nauthor: Jane\n",
            "manuscript/01-no-frontmatter.md": "Just text, no frontmatter.\n",
        });

        run(`${CLI} init ${FRESH_NAME} --yes`, SANDBOX);
        run(`${CLI} init ${BUILT_NAME} --yes`, SANDBOX);
        run(`${CLI} init ${PLAN_NAME} --yes`, SANDBOX);
        run(`${CLI} init ${BOOK_NAME} --yes --type novel`, SANDBOX);
        run(`${CLI} init ${TRANSLATED_NAME} --yes --type novel`, SANDBOX);
    }, 90_000);

    afterAll(() => {
        for (const dir of ALL_DIRS) {
            rmSync(dir, { recursive: true, force: true });
        }
    });

    it("lists the navigation of a novel from its type and data", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);

        expect(snapshot.navigation.map((item) => item.id)).toEqual([
            "overview", "plan", "book", "manuscript", "outline", "timeline", "characters", "world", "contributors", "notes", "problems", "statistics", "builds",
        ]);
        expect(snapshot.navigation[2]).toEqual({ id: "book", kind: "book", label: "Book", icon: "novel" });
        const counts = Object.fromEntries(snapshot.navigation.map((item) => [item.id, item.count]));
        expect(counts).toMatchObject({
            plan: 5,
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

    it("keeps each collection entry's Markdown under the frontmatter as its body", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);
        const [ann, bob] = snapshot.collections.find((collection) => collection.folder === "characters")!.entries;
        const port = snapshot.collections.find((collection) => collection.folder === "world")!.entries[0];

        expect(ann.body.trim()).toBe("# Ann\n\nIntro words.\n\n## Past\n\none two three\n\n### Detail\n\n## Goals\n\nfour five");
        expect(ann.body).not.toContain("relationships:");
        expect(bob.body.trim()).toBe("");
        expect(port.body.trim()).toBe("A harbour town.");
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
            { path: "notes/idea.md", title: "Big idea", words: 6, frontmatter: {}, body: "# Big idea\n\nThe sea remembers.\n", modifiedAt: expect.any(String) },
            { path: "notes/raw.md", title: "raw", words: 2, frontmatter: { mood: "calm" }, body: "just words\n", modifiedAt: expect.any(String) },
        ]);
        expect(snapshot.notes[0].modifiedAt).toBe(statSync(join(NOVEL_DIR, "notes", "idea.md")).mtime.toISOString());
        expect(snapshot.reference).toEqual([]);
        expect(snapshot.stats?.totalWords).toBe(5);
        expect(snapshot.builds).toEqual([]);
        expect(snapshot.changes).toBeNull();
    });

    it("lists a novel's planning documents in the type's order, with their format", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);

        expect(snapshot.documents.map(({ path, name, format }) => [path, name, format])).toEqual([
            ["style.yaml", "Style", "yaml"],
            ["timeline.yaml", "Timeline", "yaml"],
            ["synopsis.md", "Synopsis", "markdown"],
            ["backcover.md", "Backcover", "markdown"],
            ["outline/plot.md", "Plot", "markdown"],
        ]);
        expect(snapshot.documents.map((document) => document.state)).toEqual(["missing", "ok", "missing", "missing", "missing"]);
        expect(snapshot.documents[0]).toEqual({
            path: "style.yaml", name: "Style", format: "yaml", state: "missing", words: 0, modifiedAt: null, data: {}, body: "",
        });
        expect(snapshot.documents[1].data).toMatchObject({ events: [{ description: "Arrival" }, { description: "Storm" }] });
        expect(snapshot.documents[1].modifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
        expect(snapshot.navigation[1]).toEqual({ id: "plan", kind: "plan", label: "Plan", icon: "plan", count: 5 });
        expectJsonRoundTrip(snapshot);
    });

    it("lists the planning documents of a fresh project as samples", async () => {
        const snapshot = await loadProjectSnapshot(FRESH_DIR);

        expect(snapshot.documents.map((document) => [document.path, document.state])).toEqual([
            ["style.yaml", "sample"],
            ["timeline.yaml", "sample"],
            ["synopsis.md", "sample"],
            ["backcover.md", "sample"],
            ["outline/plot.md", "sample"],
        ]);

        const synopsis = snapshot.documents.find((document) => document.path === "synopsis.md")!;
        expect(synopsis.body).toContain("Write your synopsis here");
        expect(synopsis.words).toBeGreaterThan(0);
        expect(synopsis.data).toEqual({});

        const plot = snapshot.documents.find((document) => document.path === "outline/plot.md")!;
        expect(plot.data.acts).toEqual([
            { name: "Act 1", summary: "" },
            { name: "Act 2", summary: "" },
            { name: "Act 3", summary: "" },
        ]);
        expect(plot.body.startsWith("# Plot")).toBe(true);
    });

    it("tells written, missing, invalid and extra planning documents apart", async () => {
        writeFiles(PLAN_DIR, {
            "synopsis.md": "# Synopsis\r\n\r\nA lighthouse keeper finds a letter.\r\n",
            "style.yaml": "narrator: [unclosed\n",
            "outline/notes-on-structure.md": markdown("when: 2024-01-05\nratio: .inf", "Three acts, maybe four."),
            "outline/a-first.md": "No frontmatter here.\n",
        });
        rmSync(join(PLAN_DIR, "backcover.md"));

        const snapshot = await loadProjectSnapshot(PLAN_DIR);
        const byPath = Object.fromEntries(snapshot.documents.map((document) => [document.path, document]));

        expect(snapshot.documents.map((document) => document.path)).toEqual([
            "style.yaml", "timeline.yaml", "synopsis.md", "backcover.md", "outline/plot.md", "outline/a-first.md", "outline/notes-on-structure.md",
        ]);
        expect(byPath["synopsis.md"]).toMatchObject({ state: "ok", words: 8 });
        expect(byPath["backcover.md"]).toMatchObject({ state: "missing", words: 0, modifiedAt: null, data: {}, body: "" });
        expect(byPath["style.yaml"]).toMatchObject({ state: "invalid", data: {} });
        expect(byPath["outline/plot.md"].state).toBe("sample");
        expect(byPath["outline/a-first.md"]).toMatchObject({ name: "A-first", state: "ok", data: {}, words: 3 });
        expect(byPath["outline/notes-on-structure.md"]).toMatchObject({
            name: "Notes-on-structure", format: "markdown", state: "ok", data: { when: "2024-01-05", ratio: null }, words: 4,
        });
        expect(snapshot.navigation.find((item) => item.id === "plan")?.count).toBe(7);
        expect(snapshot.chapters.length).toBeGreaterThan(0);
        expectJsonRoundTrip(snapshot);
    });

    it("lists an essay's thesis among its planning documents", async () => {
        const snapshot = await loadProjectSnapshot(ESSAY_DIR);

        expect(snapshot.documents.map((document) => document.path)).toEqual(["style.yaml", "synopsis.md", "thesis.md", "backcover.md"]);
        expect(snapshot.documents.find((document) => document.path === "thesis.md")).toMatchObject({ name: "Thesis", format: "markdown", state: "missing" });
    });

    it("gives outline chapters their body and timeline events their position and chapter", async () => {
        const snapshot = await loadProjectSnapshot(NOVEL_DIR);

        expect(snapshot.outline.map((chapter) => chapter.body)).toEqual(["Ann arrives.\n", "\n"]);
        expect(snapshot.timeline).toEqual([
            { date: "1900", description: "Arrival", chapter: 1, position: 1, chapterNumber: 1 },
            { date: "1901", description: "Storm", chapter: 2, position: 2, chapterNumber: 2 },
        ]);
    });

    it("attaches timeline issues to the event they are about", async () => {
        writeFiles(PLAN_DIR, {
            "timeline.yaml": "events:\n  - date: \"1\"\n    description: Start\n    chapter: 1\n  - date: \"2\"\n    description: Odd\n    chapter: soon\n"
                + "  - date: \"3\"\n    description: Undated\n    chapter: \"\"\n  - date: \"4\"\n    description: Far\n    chapter: \"9\"\n",
        });

        const snapshot = await loadProjectSnapshot(PLAN_DIR);

        expect(snapshot.timeline.map(({ position, chapterNumber }) => [position, chapterNumber])).toEqual([[1, 1], [2, null], [3, null], [4, 9]]);

        const timelineIssues = snapshot.check.issues.filter((issue) => issue.area === "timeline" && issue.code.startsWith("timeline."));
        expect(timelineIssues.map(({ code, entry, message }) => ({ code, entry, message }))).toEqual([
            { code: "timeline.chapter.invalid", entry: 2, message: "timeline.yaml: event 2 chapter \"soon\" is not a valid chapter number" },
            { code: "timeline.chapter.missing", entry: 4, message: "timeline.yaml: event 4 refers to missing chapter 9" },
        ]);
        expectJsonRoundTrip(snapshot);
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

    it("gives each chapter its part number and the anchor of its section in the HTML book, in the order of loadChapters", async () => {
        const snapshot = await loadProjectSnapshot(PARTS_DIR);
        const chapters = await loadChapters(PARTS_DIR);
        const html = await renderProjectHtml(PARTS_DIR);

        expect(snapshot.chapters.map((chapter) => chapter.path)).toEqual(chapters.map((chapter) => chapter.path));
        expect(snapshot.chapters.map(({ title, anchor, partNumber }) => ({ title, anchor, partNumber }))).toEqual([
            { title: "Prologue", anchor: "chapter-1", partNumber: undefined },
            { title: "One", anchor: "chapter-2", partNumber: 1 },
            { title: "Two", anchor: "chapter-3", partNumber: 2 },
            { title: "Epilogue", anchor: "chapter-4", partNumber: undefined },
        ]);

        for (const [anchor, text] of [["chapter-1", "Before."], ["chapter-2", "Tide."], ["chapter-3", "Rock."], ["chapter-4", "After."]]) {
            const section = html.slice(html.indexOf(`id="${anchor}"`));
            expect(section.slice(0, section.indexOf("</section>"))).toContain(text);
        }
    });

    it("shows the collections of an essay, with no characters and no timeline", async () => {
        const snapshot = await loadProjectSnapshot(ESSAY_DIR);

        expect(snapshot.collections.map(({ folder, label, icon }) => ({ folder, label, icon }))).toEqual([
            { folder: "arguments", label: "Arguments", icon: "arguments" },
            { folder: "concepts", label: "Concepts", icon: "concepts" },
            { folder: "contributors", label: "Contributors", icon: "character" },
        ]);
        expect(snapshot.navigation.map((item) => item.id)).toEqual([
            "overview", "plan", "book", "manuscript", "arguments", "concepts", "contributors", "notes", "problems", "statistics", "builds",
        ]);
        expect(snapshot.project.typeLabel).toBe("Essay");
        expect(snapshot.reference).toEqual([
            { path: "reference/maps.pdf", name: "maps.pdf", sizeBytes: 19, modifiedAt: statSync(join(ESSAY_DIR, "reference", "maps.pdf")).mtime.toISOString() },
            { path: "reference/sources.txt", name: "sources.txt", sizeBytes: 14, modifiedAt: statSync(join(ESSAY_DIR, "reference", "sources.txt")).mtime.toISOString() },
        ]);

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
        expect(snapshot.book).toBeNull();
        expect(snapshot.navigation.map((item) => item.kind)).not.toContain("book");
        expectJsonRoundTrip(snapshot);
    });

    it("describes the book of a fresh novel: config, typography with style.yaml applied, builtin theme and preset, formats and extensions", async () => {
        const stylePath = join(BOOK_DIR, "style.yaml");
        writeFileSync(stylePath, `${readFileSync(stylePath, "utf-8")}\ntypography:\n  text_align: left\n  scene_break: "~"\n`, "utf-8");

        const snapshot = await loadProjectSnapshot(BOOK_DIR);
        const book = snapshot.book!;

        expect(book).not.toBeNull();
        expect(book.config).toMatchObject({ type: "novel", title: BOOK_NAME, build_formats: ["html"], theme: "default" });
        expect(book.cover).toBeNull();
        expect(book.typography).toMatchObject({ textAlign: "left", sceneBreak: "~", paragraphIndent: "1.5rem", hyphenation: true });
        expect(book.theme).toEqual({ name: "default", source: "builtin" });
        expect(book.printPreset).toMatchObject({ name: "screen", source: "builtin", settings: { width: 210, height: 297, pageNumbers: false } });
        expect(book.buildFormats).toEqual(["html"]);

        const kinds = new Set(book.plugins.map((plugin) => plugin.kind));
        expect([...kinds]).toEqual(["type", "format", "preset", "theme"]);
        expect(book.plugins.filter((plugin) => plugin.kind === "type").map((plugin) => plugin.name)).toEqual(["collection", "essay", "novel", "paper"]);
        expect(book.plugins.every((plugin) => plugin.source === "builtin")).toBe(true);
        expect(book.plugins.filter((plugin) => plugin.active)).toEqual([
            { kind: "type", name: "novel", source: "builtin", active: true },
            { kind: "format", name: "html", source: "builtin", active: true },
            { kind: "preset", name: "screen", source: "builtin", active: true },
            { kind: "theme", name: "default", source: "builtin", active: true },
        ]);
        expectJsonRoundTrip(snapshot);
    });

    it("tells a project's own type, theme, preset and format apart from the builtin ones, and finds the cover", async () => {
        writeFiles(LOCAL_DIR, {
            "config.yaml": "type: saga\ntitle: Local\nauthor: Jane Doe\nlanguage: en\ntheme: ink\nprint_preset: tiny\nbuild_formats: [html, zine]\n",
            "manuscript/01-one.md": markdown("chapter: 1\ntitle: One", "Words."),
            "presets/tiny.mjs": "export default { description: \"Tiny\", width: 100, height: 150, margin: { top: 10, bottom: 10, inner: 12, outer: 10 }, bleed: 0, mirrorMargins: false, pageNumbers: true, runningHeader: false, rectoStart: false };\n",
            "formats/zine.mjs": "export default { extension: \"txt\", build: async () => \"zine\" };\n",
            "assets/cover.png": "not really a png",
        });
        cpSync(join(ROOT, "src", "types", "novel", "type.yaml"), join(LOCAL_DIR, "types", "saga", "type.yaml"));
        cpSync(join(ROOT, "src", "themes", "default"), join(LOCAL_DIR, "themes", "ink"), { recursive: true });

        const snapshot = await loadProjectSnapshot(LOCAL_DIR);
        const book = snapshot.book!;

        expect(book.cover).toBe("assets/cover.png");
        expect(book.theme).toEqual({ name: "ink", source: "project" });
        expect(book.printPreset).toMatchObject({ name: "tiny", source: "project", settings: { name: "tiny", width: 100, pageNumbers: true } });
        expect(book.buildFormats).toEqual(["html", "zine"]);
        expect(book.plugins.filter((plugin) => plugin.source === "project")).toEqual([
            { kind: "type", name: "saga", source: "project", active: true },
            { kind: "format", name: "zine", source: "project", active: true },
            { kind: "preset", name: "tiny", source: "project", active: true },
            { kind: "theme", name: "ink", source: "project", active: true },
        ]);
        expect(book.plugins.filter((plugin) => plugin.active).map((plugin) => plugin.name)).toEqual(["saga", "html", "zine", "tiny", "ink"]);

        writeFileSync(join(LOCAL_DIR, "config.yaml"), `${readFileSync(join(LOCAL_DIR, "config.yaml"), "utf-8")}cover: art/front.svg\n`, "utf-8");
        writeFiles(LOCAL_DIR, { "art/front.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\"/>" });
        expect((await loadProjectSnapshot(LOCAL_DIR)).book?.cover).toBe("art/front.svg");
        expectJsonRoundTrip(snapshot);
    });

    it("lists the translations of a project and, inside one, the project it translates", { timeout: 120_000 }, async () => {
        const before = await loadProjectSnapshot(TRANSLATED_DIR);
        const sourceLanguage = before.project.language;
        const target = sourceLanguage === "en" ? "it" : "en";

        expect(before.translations).toEqual([]);
        expect(before.translationOf).toBeNull();
        expect(before.navigation.map((item) => item.kind)).not.toContain("translations");

        run(`${CLI} translate init --to ${target}`, TRANSLATED_DIR);
        const chapter = before.chapters.find((item) => item.number > 0)!;
        writeFileSync(join(TRANSLATED_DIR, chapter.path), `${readFileSync(join(TRANSLATED_DIR, chapter.path), "utf-8")}\nA new line.\n`, "utf-8");

        const snapshot = await loadProjectSnapshot(TRANSLATED_DIR);
        const files = before.chapters.length;

        expect(snapshot.translations).toEqual([{
            directory: `translations/${target}`,
            language: target,
            files: { total: files, translated: 0, untranslated: files - 1, outdated: 1, missingSource: 0 },
            items: before.chapters.map((item) => ({
                path: item.path,
                status: item.path === chapter.path ? "outdated" : "untranslated",
                title: item.title || item.path.slice(item.path.lastIndexOf("/") + 1, -3),
            })),
            glossary: { total: expect.any(Number), translated: 0 },
        }]);
        expect(snapshot.translations[0].glossary!.total).toBeGreaterThan(0);
        expect(snapshot.navigation.map((item) => item.id).slice(-3)).toEqual(["statistics", "translations", "builds"]);
        expect(snapshot.navigation.find((item) => item.kind === "translations")).toEqual({
            id: "translations", kind: "translations", label: "Translations", icon: "language", count: 1,
        });
        expectJsonRoundTrip(snapshot);

        const translation = await loadProjectSnapshot(join(TRANSLATED_DIR, "translations", target));
        expect(translation.translationOf).toEqual({ sourceProject: "../../", sourceLanguage, targetLanguage: target });
        expect(translation.translations).toEqual([]);
        expect(translation.navigation.find((item) => item.kind === "translations")?.count).toBe(0);
        expectJsonRoundTrip(translation);
    });

    it("places the book right after the overview when there is no plan", async () => {
        const counts: NavigationCounts = {
            documents: 0, chapters: 1, outlineChapters: 0, timelineEvents: 0, collections: [], notes: 0, issues: 0, builds: 0,
            book: true, translations: 2, isTranslation: false,
        };
        const navigation = buildNavigation(await loadType("essay"), counts);

        expect(navigation.map((item) => item.id)).toEqual(["overview", "book", "manuscript", "notes", "problems", "statistics", "translations", "builds"]);
        expect(buildNavigation(await loadType("essay"), { ...counts, book: false, translations: 0 }).map((item) => item.id))
            .toEqual(["overview", "manuscript", "notes", "problems", "statistics", "builds"]);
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
