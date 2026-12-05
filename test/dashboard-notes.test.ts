import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { NoteCard, NoteList, Notes, filterNotes, noteFile, noteName, notesByRecency, selectedNote } from "../src/dashboard/ui/screens/notes/index.ts";
import { notesHref, parseRoute } from "../src/dashboard/ui/navigation/index.ts";
import { novelSnapshot, notesSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

const NOW = new Date("2026-12-04T18:00:00");
const ordered = notesByRecency(notesSnapshot.notes);

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function notes(snapshot: ProjectSnapshot, note?: string, language = "en"): string {
    return render(h(Notes, { snapshot, now: NOW, note, onSelect: () => {} }), language);
}

/** The text of the row marked as the current one. */
function currentRow(html: string): string {
    const match = html.match(/<button[^>]*aria-current="true"[^>]*>(.*?)<\/button>/s);
    return match ? text(match[1]) : "";
}

function find(name: string) {
    const found = notesSnapshot.notes.find((note) => noteName(note) === name);

    if (!found) {
        throw new Error(`No note ${name} in the fixture`);
    }

    return found;
}

describe("notes list", () => {
    it("puts the most recently edited note first", () => {
        expect(ordered.map(noteName)).toEqual(["ferry-times", "cafe-scene", "names", "weather", "songs", "boats", "food", "letters", "empty", "old-map"]);
    });

    it("names a note by its file without extension", () => {
        expect(noteName({ path: "notes/big-idea.md" })).toBe("big-idea");
        expect(noteFile({ path: "notes/big-idea.md" })).toBe("big-idea.md");
    });

    it("selects the note the address names, else the first", () => {
        expect(selectedNote(ordered, "names")?.title).toBe("Names");
        expect(selectedNote(ordered, undefined)?.title).toBe("Ferry times");
        expect(selectedNote(ordered, "nowhere")?.title).toBe("Ferry times");
        expect(selectedNote([], undefined)).toBeUndefined();
    });

    it("filters by title or file name, ignoring case and accents", () => {
        expect(filterNotes(ordered, "cafe").map(noteName)).toEqual(["cafe-scene"]);
        expect(filterNotes(ordered, "CAFÉ").map(noteName)).toEqual(["cafe-scene"]);
        expect(filterNotes(ordered, "ferry-times.md").map(noteName)).toEqual(["ferry-times"]);
        expect(filterNotes(ordered, "  ")).toHaveLength(10);
        expect(filterNotes(ordered, "zzz")).toEqual([]);
    });

    it("reads the note from the address and writes it back encoded", () => {
        expect(parseRoute("#/notes/ferry-times")).toEqual({ kind: "notes", note: "ferry-times" });
        expect(parseRoute("#/notes/caf%C3%A9")).toEqual({ kind: "notes", note: "café" });
        expect(parseRoute("#/notes")).toEqual({ kind: "notes" });
        expect(notesHref("big idea")).toBe("#/notes/big%20idea");
    });
});

describe("notes screen", () => {
    it("lists the notes newest first with the first one selected, its file, words and age", () => {
        const html = notes(notesSnapshot);
        const page = text(html);

        expect(page).toContain("notes/ · 10 notes · 2 reference files");
        expect(page.indexOf("Ferry times")).toBeLessThan(page.indexOf("Café scene"));
        expect(page.indexOf("Letters")).toBeLessThan(page.indexOf("Old map"));
        expect(currentRow(html)).toContain("Ferry times");
        expect(currentRow(html)).toContain("ferry-times.md");
        expect(currentRow(html)).toContain("42 words");
        expect(currentRow(html)).toContain("edited");
    });

    it("selects the note the address names", () => {
        const html = notes(notesSnapshot, "names");

        expect(currentRow(html)).toContain("Names");
        expect(text(html)).toContain("notes/names.md");
    });

    it("offers a filter above eight notes only", () => {
        expect(notes(notesSnapshot)).toContain("entry-filter");
        expect(text(notes(notesSnapshot))).toContain("Filter the notes");
        expect(notes({ ...notesSnapshot, notes: notesSnapshot.notes.slice(0, 8) })).not.toContain("entry-filter");
    });

    it("says when the filter leaves no note", () => {
        const page = text(render(h(NoteList, {
            notes: ordered, rows: [], selected: "ferry-times", onSelect: () => {}, query: "zzz", onQueryChange: () => {}, now: NOW,
        })));

        expect(page).toContain("No note matches.");
        expect(page).toContain("0 of 10");
    });

    it("shows the selected note with its frontmatter and text, without repeating its title", () => {
        const html = render(h(NoteCard, { note: find("ferry-times"), now: NOW }));
        const page = text(html);

        expect(page.split("Ferry times").length - 1).toBe(1);
        expect(page).toContain("notes/ferry-times.md");
        expect(page).toContain("Harbour office");
        expect(page).toContain("schedule");
        expect(html).toContain("<strong>six</strong>");
        expect(page).toContain("42 words");
    });

    it("says an empty note has nothing written", () => {
        expect(text(render(h(NoteCard, { note: find("empty"), now: NOW })))).toContain("Nothing written yet.");
    });

    it("lists the reference files without links", () => {
        const html = notes(notesSnapshot);
        const page = text(html);

        expect(page).toContain("Reference material");
        expect(page).toContain("harbour-plan.pdf");
        expect(page).toContain("tides.csv");
        expect(page).toContain("Files in reference/ are listed, not opened here.");
        expect(html).not.toContain("harbour-plan.pdf\"");
    });

    it("says there are no notes yet, still listing the reference files", () => {
        const empty = text(notes(novelSnapshot));
        const withReference = text(notes({ ...notesSnapshot, notes: [] }));

        expect(empty).toContain("No notes yet.");
        expect(empty).toContain("Notes live in notes/ .");
        expect(empty).toContain("notes/ · 0 notes");
        expect(empty).not.toContain("Reference material");
        expect(empty).not.toContain("reference files");
        expect(withReference).toContain("No notes yet.");
        expect(withReference).toContain("Reference material");
    });

    it("renders in Italian", () => {
        const italian = translatorFor("it");
        const page = text(notes(notesSnapshot, undefined, "it"));

        expect(page).toContain(italian.translate("notes.reference"));
        expect(page).toContain(italian.translate("notes.count", { count: 10 }));
        expect(page).not.toContain("Reference material");
    });

    it("renders in Arabic", () => {
        const arabic = translatorFor("ar");
        const page = text(notes(notesSnapshot, undefined, "ar"));

        expect(page).toContain(arabic.translate("notes.reference"));
        expect(page).toContain(arabic.translate("notes.filterLabel"));
        expect(text(notes(novelSnapshot, undefined, "ar"))).toContain(arabic.translate("notes.empty"));
    });
});
