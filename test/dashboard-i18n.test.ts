import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { applyDocumentLanguage, chooseLanguage, createTranslator, readStoredLanguage, requestedLanguage, storeLanguage, languageStorageKey, type Catalog } from "../src/dashboard/ui/i18n/index.ts";
import { Overview, changeRows } from "../src/dashboard/ui/screens/overview/index.ts";
import { Problems, issueLocation, issueMessage, hintFor } from "../src/dashboard/ui/screens/problems/index.ts";
import { Placeholder } from "../src/dashboard/ui/screens/placeholder/index.ts";
import { Plan } from "../src/dashboard/ui/screens/plan/index.ts";
import { Outline } from "../src/dashboard/ui/screens/outline/index.ts";
import { Timeline } from "../src/dashboard/ui/screens/timeline/index.ts";
import { Manuscript, PreviewCard, outputFileName, outputViews } from "../src/dashboard/ui/screens/manuscript/index.ts";
import { CollectionScreen } from "../src/dashboard/ui/screens/collection/index.ts";
import { Statistics } from "../src/dashboard/ui/screens/statistics/index.ts";
import { Builds, LastBuildCard, configuredFormats } from "../src/dashboard/ui/screens/builds/index.ts";
import { Notes, noteFile, noteName } from "../src/dashboard/ui/screens/notes/index.ts";
import { Book } from "../src/dashboard/ui/screens/book/index.ts";
import { Translations, fileTitle, translationKey } from "../src/dashboard/ui/screens/translations/index.ts";
import { formatLabel } from "../src/dashboard/ui/screens/overview/index.ts";
import { Sidebar, entryName } from "../src/dashboard/ui/navigation/index.ts";
import { DisconnectedBanner } from "../src/dashboard/ui/app.tsx";
import { initials } from "../src/dashboard/ui/format/index.ts";
import {
    argumentSnapshot, bareBookSnapshot, bookSnapshot, buildsSnapshot, collectionSnapshot, emptySnapshot, essaySnapshot, manuscriptSnapshot, notesSnapshot, novelSnapshot, planningSnapshot,
    singleTranslationSnapshot, statisticsSnapshot, translationOfSnapshot, translationsSnapshot, unreadableBookSnapshot,
} from "./fixtures/dashboard-snapshots";
import { catalogs, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";
import type { BuildStatus } from "../src/dashboard/ui/data/index.ts";

const NOW = new Date("2026-12-04T18:00:00");

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

const sample: Record<string, Catalog> = {
    en: {
        greeting: "Hello {{name}}",
        chapters_one: "{{count}} chapter",
        chapters_other: "{{count}} chapters",
        onlyEnglish: "Only in English",
        group: { nested: "Nested {{ value }}" },
    },
    ru: {
        chapters_one: "{{count}} глава",
        chapters_few: "{{count}} главы",
        chapters_many: "{{count}} глав",
        chapters_other: "{{count}} главы",
    },
    ar: {
        chapters_zero: "لا فصول",
        chapters_one: "فصل واحد",
        chapters_two: "فصلان",
        chapters_few: "{{count}} فصول",
        chapters_many: "{{count}} فصلًا",
        chapters_other: "{{count}} فصل",
    },
    it: {
        greeting: "Ciao {{name}}",
    },
};

describe("dashboard translator", () => {
    it("looks up nested keys and fills the placeholders", () => {
        const english = createTranslator("en", sample);

        expect(english.translate("greeting", { name: "Mara" })).toBe("Hello Mara");
        expect(english.translate("group.nested", { value: 3 })).toBe("Nested 3");
        expect(english.translate("greeting")).toBe("Hello {{name}}");
    });

    it("writes numbers in the language's format", () => {
        expect(createTranslator("en", sample).translate("chapters", { count: 12000 })).toBe("12,000 chapters");
        expect(createTranslator("it", sample).translate("chapters", { count: 12000 })).toBe("12.000 chapters");
    });

    it("picks the plural form of the language", () => {
        const english = createTranslator("en", sample);
        const russian = createTranslator("ru", sample);
        const arabic = createTranslator("ar", sample);

        expect(english.translate("chapters", { count: 1 })).toBe("1 chapter");
        expect(english.translate("chapters", { count: 0 })).toBe("0 chapters");
        expect(russian.translate("chapters", { count: 1 })).toBe("1 глава");
        expect(russian.translate("chapters", { count: 3 })).toBe("3 главы");
        expect(russian.translate("chapters", { count: 5 })).toBe("5 глав");
        expect(russian.translate("chapters", { count: 21 })).toBe("21 глава");
        expect(arabic.translate("chapters", { count: 0 })).toBe("لا فصول");
        expect(arabic.translate("chapters", { count: 1 })).toBe("فصل واحد");
        expect(arabic.translate("chapters", { count: 2 })).toBe("فصلان");
        expect(arabic.translate("chapters", { count: 5 })).toBe("5 فصول");
        expect(arabic.translate("chapters", { count: 11 })).toBe("11 فصلًا");
        expect(arabic.translate("chapters", { count: 100 })).toBe("100 فصل");
    });

    it("falls back to English, then to the key", () => {
        const italian = createTranslator("it", sample);

        expect(italian.translate("greeting", { name: "Mara" })).toBe("Ciao Mara");
        expect(italian.translate("onlyEnglish")).toBe("Only in English");
        expect(italian.translate("chapters", { count: 2 })).toBe("2 chapters");
        expect(italian.translate("missing.key")).toBe("missing.key");
        expect(italian.has("onlyEnglish")).toBe(true);
        expect(italian.has("missing.key")).toBe(false);
        expect(createTranslator("xx", {}).translate("greeting")).toBe("greeting");
    });

    it("fills placeholders with elements in order", () => {
        const english = createTranslator("en", { en: { run: "Run {{command}} now, {{name}}" } });
        const element = { element: true };

        expect(english.translateParts("run", { command: element, name: "Mara" })).toEqual(["Run ", element, " now, Mara"]);
    });

    it("knows which languages read right to left", () => {
        expect(createTranslator("ar", sample).direction).toBe("rtl");
        expect(createTranslator("he-IL", sample).direction).toBe("rtl");
        expect(createTranslator("it", sample).direction).toBe("ltr");
    });
});

describe("dashboard language choice", () => {
    const available = ["en", "it", "pt", "ar"];

    it("takes the address's ?lang= first, even over a saved choice", () => {
        expect(chooseLanguage(available, { requested: "ar", stored: "it", preferred: ["pt-BR"], project: "en" })).toBe("ar");
        expect(requestedLanguage("?lang=it&x=1")).toBe("it");
        expect(requestedLanguage("")).toBeNull();
    });

    it("then the saved choice, the browser's languages in order by base code, the project's language, English", () => {
        expect(chooseLanguage(available, { stored: "it", preferred: ["pt-BR"], project: "ar" })).toBe("it");
        expect(chooseLanguage(available, { stored: null, preferred: ["de-DE", "pt-BR", "it"], project: "ar" })).toBe("pt");
        expect(chooseLanguage(available, { stored: "xx", preferred: ["de"], project: "ar" })).toBe("ar");
        expect(chooseLanguage(available, { preferred: [], project: "de" })).toBe("en");
        expect(chooseLanguage(available, {})).toBe("en");
    });

    it("reads and saves the choice, ignoring a storage that fails", () => {
        const saved = new Map<string, string>();
        const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) };
        const broken = () => {
            throw new Error("SecurityError");
        };

        storeLanguage(() => storage, "it");
        expect(saved.get(languageStorageKey)).toBe("it");
        expect(readStoredLanguage(() => storage)).toBe("it");
        expect(readStoredLanguage(broken)).toBeNull();
        expect(readStoredLanguage(() => undefined)).toBeNull();
        expect(() => storeLanguage(broken, "it")).not.toThrow();
    });

    it("sets lang and dir on the root element", () => {
        const root = { lang: "", dir: "" };

        applyDocumentLanguage(root, "ar");
        expect(root).toEqual({ lang: "ar", dir: "rtl" });
        applyDocumentLanguage(root, "it");
        expect(root).toEqual({ lang: "it", dir: "ltr" });
    });
});

describe("dashboard in other languages", () => {
    function overview(language: string): string {
        return renderToString(inLanguage(translatorFor(language), h(Overview, { snapshot: novelSnapshot, live: true, now: NOW, building: false, onBuild: () => {} })));
    }

    it("renders the overview in Italian", () => {
        const italian = translatorFor("it");
        const page = text(overview("it"));

        expect(page).toContain(italian.translate("overview.buildAll"));
        expect(page).toContain(italian.translate("overview.chart.title"));
        expect(page).toContain("17.400");
        expect(page).toContain("inglese");
        expect(page).toContain("Sample Author e Second Writer");
        expect(page).not.toContain("Build all");
        expect(page).not.toContain("Chapter length");
    });

    it("renders the overview in Arabic, right to left", () => {
        const arabic = translatorFor("ar");
        const root = { lang: "", dir: "" };
        const page = text(overview("ar"));

        applyDocumentLanguage(root, arabic.language);
        expect(root.dir).toBe("rtl");
        expect(page).toContain(arabic.translate("overview.chart.title"));
        expect(arabic.translate("overview.chart.title")).not.toBe("Chapter length");
        expect(page).not.toContain("Chapter length");
    });

    it("translates the problems screen, keeping the check's own messages", () => {
        const italian = translatorFor("it");
        const page = text(renderToString(inLanguage(italian, h(Problems, { snapshot: novelSnapshot, live: true, now: NOW, onRefresh: () => {} }))));

        expect(page).toContain(italian.translate("problems.checkAgain"));
        expect(page).toContain(italian.translate("hints.structure.naming.manuscript"));
        expect(page).toContain("missing draft while draft tracking is enabled in other chapters");
        expect(page).not.toContain("Check again");
    });

    it("shows a builtin collection by its translation and a plugin's folder by its own label", () => {
        const italian = translatorFor("it");
        const plugin = { ...novelSnapshot.navigation[4], id: "spells", label: "Spells", folder: "spells" };
        const snapshot = { ...novelSnapshot, navigation: [...novelSnapshot.navigation, plugin] };
        const page = text(renderToString(inLanguage(italian, h(Sidebar, { snapshot, route: { kind: "overview" }, live: false }))));

        expect(page).toContain(italian.translate("collection.characters"));
        expect(page).toContain("Spells");
    });
});

describe("dashboard text coverage", () => {
    // Every value wrapped in ⟦ ⟧, rendered as Japanese so dates, numbers and language names from Intl have no Latin letters:
    // any Latin letter left outside the markers and the user's own content is an English text written in a component.
    function marked(catalog: Catalog): Catalog {
        return Object.fromEntries(Object.entries(catalog).map(([key, value]) => [key, typeof value === "string" ? `⟦${value}⟧` : marked(value)]));
    }

    const pseudo = createTranslator("ja", { ja: marked(catalogs.en) });

    // The output of a build as the server sends it: shown as written.
    const BUILD_OUTPUT = "Wrote build/salt-road.epub";
    const buildStates: (BuildStatus | null)[] = [
        null,
        { state: "running", startedAt: "2026-12-04T17:59:00" },
        { state: "succeeded", startedAt: "2026-12-04T17:00:00", finishedAt: "2026-12-04T17:01:00", exitCode: 0, output: BUILD_OUTPUT },
        { state: "failed", startedAt: "2026-12-04T17:00:00", exitCode: 1, output: BUILD_OUTPUT },
        { state: "failed", startedAt: "2026-12-04T17:00:00" },
    ];

    /** The texts that come from the project or are names: titles, names, paths, the check's messages, commands, formats. */
    function userContent(snapshot: ProjectSnapshot): string[] {
        const strings: string[] = [];
        const collect = (value: unknown, key = ""): void => {
            if (typeof value === "string" && key !== "label" && key !== "typeLabel") {
                strings.push(value);
            } else if (Array.isArray(value)) {
                value.forEach((item) => collect(item));
            } else if (value && typeof value === "object") {
                Object.entries(value).forEach(([childKey, child]) => childKey !== "navigation" && collect(child, childKey));
            }
        };

        collect(snapshot);

        // A plugin's type or folder without a translation shows the label of its definition, as written there.
        if (!pseudo.has(`projectType.${snapshot.project.type}`)) {
            strings.push(snapshot.project.typeLabel);
        }

        snapshot.collections.filter((collection) => !pseudo.has(`collection.${collection.folder}`)).forEach((collection) => strings.push(collection.label, collection.label.toLowerCase()));
        snapshot.check.issues.forEach((issue) => strings.push(issueMessage(issue), issueLocation(issue), hintFor(issue, pseudo)?.command ?? ""));
        snapshot.collections.forEach((collection) => collection.entries.forEach((entry) => strings.push(initials(entry.key))));
        // The collection screens show each reference's own label, as the type definition writes it.
        snapshot.collections.forEach((collection) => collection.entries.forEach((entry) => entry.references.forEach((reference) => strings.push(reference.label))));
        snapshot.builds.forEach((build) => strings.push(build.format.toUpperCase(), "ePub", outputFileName(build)));

        if (snapshot.changes) {
            changeRows(snapshot.changes, snapshot.chapters).forEach((row) => strings.push(row.title));
        }

        // The planning screens show names as initials, and folders and files the dashboard knows by name.
        snapshot.outline.forEach((entry) => [entry.pov ?? "", ...entry.characters].forEach((name) => strings.push(initials(name))));
        strings.push("outline/chapters", "timeline.yaml");

        // The Statistics screen names a folder without a screen by its name; the Notes and Builds screens show file names,
        // the folders they live in, the formats config.yaml asks for and where to change them.
        Object.keys(snapshot.stats?.folders ?? {}).forEach((folder) => strings.push(folder));
        snapshot.notes.forEach((note) => strings.push(noteFile(note)));
        configuredFormats(snapshot.book?.buildFormats ?? [], snapshot.builds).forEach(({ format }) => strings.push(formatLabel(format)));
        strings.push("notes/", "reference/", "config.yaml", "build_formats", "build/dashboard/index.html", BUILD_OUTPUT);
        // The Book screen names the files and keys that set the book up; the Translations screen the folder and the commands.
        strings.push("style.yaml", "typography", "print_preset", "cover", "translations/", "wk translate init", "wk translate status", "wk translate verify", "wk translate sync");
        keysOf(snapshot.book).forEach((key) => strings.push(key));
        snapshot.translations.forEach((translation) => translation.items.forEach((item) => strings.push(fileTitle(item))));

        return [...strings, "wk dashboard", "wk build html", "wk build", "wk check", "writekit", "wk"].filter((value) => value.length > 0);
    }

    /** Every key of a mapping and of the mappings inside it, e.g. the settings of config.yaml as the Book screen shows them. */
    function keysOf(value: unknown): string[] {
        if (Array.isArray(value)) {
            return value.flatMap(keysOf);
        }

        if (value && typeof value === "object") {
            return Object.entries(value).flatMap(([key, child]) => [key, ...keysOf(child)]);
        }

        return [];
    }

    /** The words of the text an author wrote in Markdown or YAML, which the planning screens show reformatted: keys, values, booleans. */
    function authorWords(snapshot: ProjectSnapshot): string[] {
        const written = [
            ...snapshot.documents.map((document) => `${document.body} ${JSON.stringify(document.data)}`),
            ...snapshot.outline.map((entry) => entry.body),
            // The Manuscript screen shows each file's frontmatter, keys and values as written.
            ...snapshot.chapters.map((chapter) => JSON.stringify(chapter.frontmatter)),
            // The collection screens show each entry's frontmatter and its Markdown.
            ...snapshot.collections.flatMap((collection) => collection.entries.map((entry) => `${entry.body} ${JSON.stringify(entry.data)}`)),
            // The Notes screen shows each note's frontmatter and its Markdown.
            ...snapshot.notes.map((note) => `${note.body} ${JSON.stringify(note.frontmatter)}`),
            // The Book screen shows config.yaml, the typography and the print preset's settings, keys and values as written.
            JSON.stringify(snapshot.book),
        ].join(" ");

        return [...new Set(written.match(/[A-Za-z]+/g) ?? [])];
    }

    function unmarked(html: string, snapshot: ProjectSnapshot): string {
        const attributes = [...html.matchAll(/(?:aria-label|title)="([^"]*)"/g)].map((match) => match[1]);
        let remaining = text(`${html} ${attributes.join(" ")}`);

        while (/⟦[^⟦⟧]*⟧/.test(remaining)) {
            remaining = remaining.replace(/⟦[^⟦⟧]*⟧/g, " ");
        }

        // Longest first, so a short user text such as the language code "en" never cuts a longer one apart; author words only whole.
        const contents = [
            ...userContent(snapshot).map((value) => ({ value, pattern: null })),
            ...authorWords(snapshot).map((value) => ({ value, pattern: new RegExp(`\\b${value}\\b`, "g") })),
        ];

        for (const { value, pattern } of contents.sort((a, b) => b.value.length - a.value.length)) {
            remaining = pattern ? remaining.replace(pattern, " ") : remaining.split(value).join(" ");
        }

        return remaining;
    }

    function rendered(node: VNode): string {
        return renderToString(inLanguage(pseudo, node));
    }

    for (const [name, snapshot] of [["novel", novelSnapshot], ["empty", emptySnapshot], ["planning", planningSnapshot], ["essay", essaySnapshot], ["manuscript", manuscriptSnapshot], ["collection", collectionSnapshot], ["argument", argumentSnapshot],
        ["statistics", statisticsSnapshot], ["builds", buildsSnapshot], ["notes", notesSnapshot], ["book", bookSnapshot], ["bare book", bareBookSnapshot], ["unreadable book", unreadableBookSnapshot],
        ["translations", translationsSnapshot], ["single translation", singleTranslationSnapshot], ["translation", translationOfSnapshot]] as const) {
        for (const live of [true, false]) {
            it(`leaves no English text in the ${name} project's screens (${live ? "live" : "static"})`, () => {
                // A live page with an editor: the "Open in editor" links are rendered too.
                if (live) {
                    (globalThis as { document?: unknown }).document = { documentElement: { dataset: { live: "true", projectDir: "/books/project", editor: "vscode" } } };
                }

                try {
                const languages = [{ code: "ja", name: "日本語" }, { code: "ko", name: "한국어" }];
                const item = snapshot.navigation.find((entry) => entry.kind === "statistics");
                const html = [
                    rendered(h(Overview, { snapshot, live, now: NOW, building: false, onBuild: () => {} })),
                    rendered(h(Overview, { snapshot, live, now: NOW, building: true, onBuild: () => {} })),
                    rendered(h(Problems, { snapshot, live, now: NOW, onRefresh: () => {} })),
                    rendered(h(Sidebar, { snapshot, route: { kind: "overview" }, live, languages, onLanguageChange: () => {} })),
                    rendered(h(Placeholder, { item })),
                    rendered(h(Placeholder, { item: undefined })),
                    rendered(h(DisconnectedBanner, {})),
                    rendered(h(Plan, { snapshot, now: NOW })),
                    rendered(h(Outline, { snapshot })),
                    rendered(h(Timeline, { snapshot })),
                    rendered(h(Manuscript, { snapshot, live, now: NOW, building: false, onBuild: () => {}, anchor: undefined, onSelect: () => {} })),
                    ...snapshot.chapters.map((chapter) => rendered(h(Manuscript, { snapshot, live, now: NOW, building: false, onBuild: () => {}, anchor: chapter.anchor, onSelect: () => {} }))),
                    ...outputViews(snapshot.builds).map((output) => rendered(h(PreviewCard, {
                        builds: snapshot.builds, live, generatedAt: snapshot.generatedAt, now: NOW, anchor: undefined, view: output.path, onViewChange: () => {},
                    }))),
                    ...snapshot.collections.flatMap((collection) => [undefined, ...collection.entries.map((entry) => entryName(entry.path))].map((entry) => rendered(h(CollectionScreen, {
                        snapshot, collection, entry, onSelect: () => {}, onOpen: () => {},
                    })))),
                    rendered(h(Statistics, { snapshot })),
                    rendered(h(Builds, { snapshot, live, now: NOW, building: false, onBuild: () => {} })),
                    ...buildStates.map((status) => rendered(h(LastBuildCard, { status, now: NOW }))),
                    ...[undefined, ...snapshot.notes.map(noteName)].map((note) => rendered(h(Notes, { snapshot, now: NOW, note, onSelect: () => {} }))),
                    rendered(h(Book, { snapshot, live })),
                    ...[undefined, ...snapshot.translations.map(translationKey)].map((language) => rendered(h(Translations, { snapshot, language, onSelect: () => {} }))),
                ].join(" ");

                expect(unmarked(html, snapshot)).not.toMatch(/[A-Za-z]/);
                } finally {
                    delete (globalThis as { document?: unknown }).document;
                }
            });
        }
    }
});
