import { afterEach, describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { Problems } from "../src/dashboard/ui/screens/problems/index.ts";
import { Manuscript } from "../src/dashboard/ui/screens/manuscript/index.ts";
import { CollectionScreen } from "../src/dashboard/ui/screens/collection/index.ts";
import { Plan } from "../src/dashboard/ui/screens/plan/index.ts";
import { Notes } from "../src/dashboard/ui/screens/notes/index.ts";
import { Book } from "../src/dashboard/ui/screens/book/index.ts";
import { Translations } from "../src/dashboard/ui/screens/translations/index.ts";
import {
    bookSnapshot,
    collectionSnapshot,
    manuscriptSnapshot,
    notesSnapshot,
    novelSnapshot,
    planningSnapshot,
    translationsSnapshot,
} from "./fixtures/dashboard-snapshots";
import { english, inLanguage } from "./fixtures/dashboard-translations";

const NOW = new Date("2026-12-04T18:00:00");
const PROJECT_DIR = "C:\\Books\\Salt Road";
const ENCODED_DIR = "C:/Books/Salt%20Road";

/** What the page says on <html>: the server writes these on a live page; the static copy has none of the project ones. */
function page(dataset: Record<string, string>): void {
    (globalThis as { document?: unknown }).document = { documentElement: { dataset } };
}

afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
});

function render(node: VNode): string {
    return renderToString(inLanguage(english, node));
}

const characters = collectionSnapshot.collections[0];

/** One render of each screen that links to files, `live` as the page says. */
function screens(live: boolean): Record<string, string> {
    const chapter = manuscriptSnapshot.chapters[0];

    return {
        problems: render(h(Problems, { snapshot: novelSnapshot, live, now: NOW, onRefresh: () => {} })),
        manuscript: render(h(Manuscript, { snapshot: manuscriptSnapshot, live, now: NOW, building: false, onBuild: () => {}, anchor: chapter.anchor, onSelect: () => {} })),
        collection: render(h(CollectionScreen, { snapshot: collectionSnapshot, collection: characters, entry: undefined, onSelect: () => {}, onOpen: () => {} })),
        plan: render(h(Plan, { snapshot: planningSnapshot, now: NOW })),
        notes: render(h(Notes, { snapshot: notesSnapshot, now: NOW, note: undefined, onSelect: () => {} })),
        book: render(h(Book, { snapshot: bookSnapshot, live })),
        translations: render(h(Translations, { snapshot: translationsSnapshot, language: "it", onSelect: () => {} })),
    };
}

describe("open in editor", () => {
    it("links each file to the editor on a live page, the line of a problem included", () => {
        page({ live: "true", projectDir: PROJECT_DIR, editor: "vscode" });
        const rendered = screens(true);

        expect(rendered.problems).toContain(`href="vscode://file/${ENCODED_DIR}/style.yaml:4"`);
        expect(rendered.problems).toContain(`href="vscode://file/${ENCODED_DIR}/manuscript/03-low-tide.md"`);
        expect(rendered.problems).toContain("aria-label=\"Open style.yaml in the editor\"");
        expect(rendered.manuscript).toContain(`href="vscode://file/${ENCODED_DIR}/${manuscriptSnapshot.chapters[0].path}"`);
        expect(rendered.collection).toContain(`href="vscode://file/${ENCODED_DIR}/characters/mara-voss.md"`);
        expect(rendered.plan).toMatch(new RegExp(`href="vscode://file/${ENCODED_DIR}/[^"]+\\.md"`));
        expect(rendered.notes).toContain(`href="vscode://file/${ENCODED_DIR}/notes/ferry-times.md"`);
        expect(rendered.translations).toContain(`href="vscode://file/${ENCODED_DIR}/translations/it/manuscript/01-il-porto.md"`);

        for (const html of Object.values(rendered)) {
            // The folder is in the links only, never shown as text.
            expect(html.replace(/href="[^"]*"/g, "")).not.toContain("Books");
        }
    });

    it("uses the editor the project chose", () => {
        page({ live: "true", projectDir: PROJECT_DIR, editor: "cursor" });

        expect(screens(true).notes).toContain(`href="cursor://file/${ENCODED_DIR}/notes/ferry-times.md"`);
    });

    it("links nothing when the project's editor is none", () => {
        page({ live: "true", projectDir: PROJECT_DIR, editor: "none" });

        for (const [screen, html] of Object.entries(screens(true))) {
            expect(html, screen).not.toContain("editor-link");
            expect(html, screen).not.toContain("://file/");
        }
    });

    it("links nothing on the static copy, which carries no project folder", () => {
        page({ live: "false" });

        for (const [screen, html] of Object.entries(screens(false))) {
            expect(html, screen).not.toContain("editor-link");
            expect(html, screen).not.toContain("Open in editor");
            expect(html, screen).not.toContain("Books");
        }
    });
});
