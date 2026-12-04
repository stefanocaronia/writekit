import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import {
    Manuscript,
    PreviewCard,
    ChapterCard,
    OutlineCard,
    chapterGroups,
    selectedChapter,
    lengthNote,
    readingMinutes,
    collectionLink,
    bookFrameSource,
    outputAddress,
    currentView,
    staleLine,
    BOOK_VIEW,
} from "../src/dashboard/ui/screens/manuscript/index.ts";
import { Overview } from "../src/dashboard/ui/screens/overview/index.ts";
import { ChapterDetail, outlineRows } from "../src/dashboard/ui/screens/outline/index.ts";
import { Timeline } from "../src/dashboard/ui/screens/timeline/index.ts";
import { manuscriptHref, parseRoute, routeHref } from "../src/dashboard/ui/navigation/index.ts";
import { formatFileSize } from "../src/dashboard/ui/format/index.ts";
import { manuscriptSnapshot, novelSnapshot, planningSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

const NOW = new Date("2026-12-04T18:00:00");
// An empty sandbox allows nothing; the server renderer writes it as the bare attribute, which means the same as sandbox="".
const SANDBOXED = /\ssandbox(=""|[\s>])/;

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function manuscript(options: { snapshot?: ProjectSnapshot; live?: boolean; anchor?: string; language?: string } = {}): string {
    const { snapshot = manuscriptSnapshot, live = false, anchor, language = "en" } = options;
    return render(h(Manuscript, { snapshot, live, now: NOW, building: false, onBuild: () => {}, anchor, onSelect: () => {} }), language);
}

function preview(view: string, live = false, snapshot: ProjectSnapshot = manuscriptSnapshot): string {
    return render(h(PreviewCard, { builds: snapshot.builds, live, generatedAt: snapshot.generatedAt, now: NOW, anchor: "chapter-3", view, onViewChange: () => {} }));
}

function frames(html: string): string[] {
    return [...html.matchAll(/<iframe[^>]*>/g)].map((match) => match[0]);
}

/** The frontmatter chips that link to a collection: [address, text]. */
function chipLinks(html: string): string[][] {
    return [...html.matchAll(/<a class="chip chip--regular chip--link" href="([^"]*)">(.*?)<\/a>/g)].map((match) => [match[1], text(match[2]).trim()]);
}

function chapter(anchor: string) {
    const found = manuscriptSnapshot.chapters.find((candidate) => candidate.anchor === anchor);

    if (!found) {
        throw new Error(`No chapter ${anchor} in the fixture`);
    }

    return found;
}

describe("dashboard manuscript list", () => {
    it("groups the files as front matter, loose chapters, parts in order and back matter", () => {
        const groups = chapterGroups(manuscriptSnapshot.chapters);

        expect(groups.map((group) => group.kind)).toEqual(["front", "chapters", "part", "part", "back"]);
        expect(groups.map((group) => group.chapters.map((entry) => entry.anchor))).toEqual([
            ["chapter-1", "chapter-2"],
            ["chapter-7"],
            ["chapter-3", "chapter-4"],
            ["chapter-5", "chapter-6"],
            ["chapter-8"],
        ]);
        expect(groups[2]).toMatchObject({ kind: "part", number: 1, title: "The Harbour" });
    });

    it("places section files by their kind when no numbered chapter shows where the body is", () => {
        const sections = manuscriptSnapshot.chapters.filter((entry) => entry.sectionKind);
        const groups = chapterGroups([...sections].reverse());

        expect(groups.map((group) => [group.kind, group.chapters.map((entry) => entry.sectionKind)])).toEqual([
            ["front", ["prologue", "dedication"]],
            ["back", ["epilogue"]],
        ]);
    });

    it("renders the rows in book order with group labels, numbers, words, issues and draft dots", () => {
        const html = manuscript();
        const page = text(html);

        expect(page).toContain("Front matter");
        expect(page).toContain("Part 1 · The Harbour");
        expect(page).toContain("Part 2 · The Storm");
        expect(page).toContain("Back matter");
        expect(html).toContain("role=\"group\" aria-label=\"Front matter\"");
        expect(page.indexOf("Dedication")).toBeLessThan(page.indexOf("The Night Before"));
        expect(page.indexOf("Loose")).toBeLessThan(page.indexOf("Arrival"));
        expect(page.indexOf("Calm")).toBeLessThan(page.indexOf("Epilogue"));
        expect(page).toContain("1 Arrival 3,000");
        expect(html).toContain("aria-label=\"2 problems\"");
        expect(html).toContain("chapter-list__dot chart-shade--latest");
        expect(html).toContain("chapter-list__dot chart-shade--previous");
        expect(html).toContain("chapter-list__dot chart-shade--untracked");
        expect(html).toContain("chart-legend__swatch--dot");
    });

    it("selects the chapter the address names, else the first numbered chapter", () => {
        expect(selectedChapter(manuscriptSnapshot.chapters, "chapter-5")?.title).toBe("Storm");
        expect(selectedChapter(manuscriptSnapshot.chapters, undefined)?.title).toBe("Arrival");
        expect(selectedChapter(manuscriptSnapshot.chapters, "chapter-99")?.title).toBe("Arrival");

        const html = manuscript({ anchor: "chapter-5" });
        const current = [...html.matchAll(/<button[^>]*aria-current="true"[^>]*>(.*?)<\/button>/g)].map((match) => text(match[1]));

        expect(current).toHaveLength(1);
        expect(current[0]).toContain("Storm");
        expect(text(html)).toContain("Chapter 3");
    });

    it("says so when the manuscript has no files", () => {
        const page = text(manuscript({ snapshot: { ...manuscriptSnapshot, chapters: [], outline: [] } }));

        expect(page).toContain("No chapters yet.");
    });

    it("counts the numbered chapters and every word in the kicker, and offers Build all only when live", () => {
        expect(text(manuscript())).toContain("5 chapters · 21,212 words");
        expect(manuscript()).not.toContain("Build all");
        expect(manuscript({ live: true })).toContain("Build all");
    });
});

describe("dashboard manuscript preview", () => {
    it("reads the live book at the server's version with the chapter as fragment, sandboxed", () => {
        const [frame] = frames(manuscript({ live: true, anchor: "chapter-5" }));

        expect(frame).toContain("src=\"/preview/book.html?v=0#chapter-5\"");
        expect(frame).toMatch(SANDBOXED);
        expect(frame).toContain("title=\"Book preview\"");
        expect(bookFrameSource({ live: true, version: 7, builds: [], anchor: "chapter-1" })).toBe("/preview/book.html?v=7#chapter-1");
        expect(bookFrameSource({ live: true, version: 7, builds: [], anchor: undefined })).toBe("/preview/book.html?v=7");
    });

    it("reads the last HTML build next to the static copy, with how old it is", () => {
        const html = manuscript({ anchor: "chapter-3" });
        const [frame] = frames(html);

        expect(frame).toContain("src=\"../salt%20road.html#chapter-3\"");
        expect(frame).toMatch(SANDBOXED);
        expect(text(html)).toContain("This is the last build — 2 chapters have changed since.");
    });

    it("shows no frame but the command when the static copy has no HTML build", () => {
        const snapshot = { ...manuscriptSnapshot, builds: manuscriptSnapshot.builds.filter((output) => output.format !== "html") };
        const html = manuscript({ snapshot });

        expect(frames(html)).toHaveLength(0);
        expect(text(html)).toContain("Build the book as HTML to read it here.");
        expect(text(html)).toContain("wk build html");
        expect(frames(manuscript({ snapshot, live: true }))).toHaveLength(1);
    });

    it("offers the book and every output but HTML as views", () => {
        const html = preview(BOOK_VIEW);
        const buttons = [...html.matchAll(/<button[^>]*aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g)].map((match) => [text(match[2]).trim(), match[1]]);

        expect(buttons).toEqual([["Book", "true"], ["DOCX", "false"], ["ePub", "false"], ["PDF", "false"]]);
        expect(html).toContain("aria-label=\"Output format\"");
        expect(currentView("build/gone.pdf", manuscriptSnapshot.builds)).toBe(BOOK_VIEW);
        expect(currentView("build/salt road.html", manuscriptSnapshot.builds)).toBe(BOOK_VIEW);
    });

    it("shows the update time only on the live book view", () => {
        expect(text(preview(BOOK_VIEW, true))).toContain("Updated");
        expect(text(preview(BOOK_VIEW, false))).not.toContain("Updated");
        expect(text(preview("build/salt-road.pdf", true))).not.toContain("Updated");
    });

    it("shows a PDF in a frame without sandbox, from the server or next to the static copy", () => {
        const [live] = frames(preview("build/salt-road.pdf", true));
        const [file] = frames(preview("build/salt-road.pdf", false));

        expect(live).toContain("src=\"/files/build/salt-road.pdf\"");
        expect(live).not.toContain("sandbox");
        expect(live).toContain("title=\"Preview of salt-road.pdf\"");
        expect(file).toContain("src=\"../salt-road.pdf\"");
        expect(text(preview("build/salt-road.pdf"))).toContain("This is the last build — the book has changed since.");
    });

    it("shows an ePub as a panel with its size, age, status and a link to the file", () => {
        const html = preview("build/salt-road.epub", true);
        const page = text(html);

        expect(frames(html)).toHaveLength(0);
        expect(page).toContain("salt-road.epub");
        expect(page).toContain("820 KB · built yesterday");
        expect(page).toContain("2 chapters behind");
        expect(html).toContain("href=\"/files/build/salt-road.epub\" download=\"salt-road.epub\"");
        expect(page).toContain("Open file");
        expect(preview("build/salt-road.epub", false)).toContain("href=\"../salt-road.epub\"");
        expect(text(preview("build/salt-road.docx"))).toContain("2.4 MB");
    });

    it("writes the stale line by chapters behind, else by staleness", () => {
        const [docx, epub, , pdf] = manuscriptSnapshot.builds;

        expect(staleLine(docx, english)).toBeNull();
        expect(staleLine(epub, english)).toBe("This is the last build — 2 chapters have changed since.");
        expect(staleLine(pdf, english)).toBe("This is the last build — the book has changed since.");
        expect(staleLine({ ...epub, chaptersBehind: 1 }, english)).toBe("This is the last build — 1 chapter has changed since.");
        expect(outputAddress(epub, true)).toBe("/files/build/salt-road.epub");
        expect(outputAddress(epub, false)).toBe("../salt-road.epub");
    });
});

describe("dashboard manuscript details", () => {
    it("shows the path, the frontmatter with collection chips, the words and the reading time", () => {
        const html = render(h(ChapterCard, { chapter: chapter("chapter-3"), chapters: manuscriptSnapshot.chapters, collections: manuscriptSnapshot.collections, issues: [] }));
        const page = text(html);

        expect(page).toContain("Chapter 1");
        expect(page).toContain("manuscript/part-01/01-arrival.md");
        expect(page).toContain("Words 3,000");
        expect(page).toContain("Reading time 12 min");
        expect(chipLinks(html)).toEqual([
            ["#/collection/characters/mara-voss", "Mara Voss"],
            ["#/collection/characters/mara-voss", "mara voss"],
            ["#/collection/characters/tobias-wren", "Tobias Wren"],
            ["#/collection/world/harbour", "Harbour"],
        ]);
        expect(page).toContain("Nobody");
        expect(page).toContain("No problems in this chapter");
    });

    it("links a frontmatter value to its collection ignoring case, and nothing else", () => {
        expect(collectionLink(" MARA VOSS ", manuscriptSnapshot.collections)).toEqual({ href: "#/collection/characters/mara-voss", icon: "characters" });
        expect(collectionLink("Nobody", manuscriptSnapshot.collections)).toBeUndefined();
        expect(collectionLink("", manuscriptSnapshot.collections)).toBeUndefined();
    });

    it("lists the chapter's own issues under Checks", () => {
        const page = text(manuscript({ anchor: "chapter-4" }));

        expect(page).toContain("Checks");
        expect(page).toContain("location \"Pier\" not found in world/");
        expect(page).toContain("missing required field title");
        expect(page).not.toContain("Missing required file: backcover.md");
    });

    it("notes a chapter more than half again as long as the average, or under half of it", () => {
        const { chapters } = manuscriptSnapshot;

        expect(lengthNote(chapter("chapter-5"), chapters)).toEqual({ direction: "longer", percent: 123, average: 4040 });
        expect(lengthNote(chapter("chapter-6"), chapters)).toEqual({ direction: "shorter", percent: 75, average: 4040 });
        expect(lengthNote(chapter("chapter-3"), chapters)).toBeNull();
        expect(lengthNote(chapter("chapter-2"), chapters)).toBeNull();
        expect(lengthNote({ ...chapter("chapter-3"), words: 6060 }, chapters)).toBeNull();
        expect(lengthNote({ ...chapter("chapter-3"), words: 6061 }, chapters)?.direction).toBe("longer");
        expect(lengthNote({ ...chapter("chapter-3"), words: 2019 }, chapters)?.direction).toBe("shorter");
        expect(lengthNote({ ...chapter("chapter-3"), words: 2020 }, chapters)).toBeNull();
        expect(lengthNote(chapter("chapter-5"), chapters.slice(0, 5))).toBeNull();
        expect(text(manuscript({ anchor: "chapter-5" }))).toContain("123% longer than the average of 4,040 words");
        expect(text(manuscript({ anchor: "chapter-6" }))).toContain("75% shorter than the average of 4,040 words");
        expect(readingMinutes(251)).toBe(2);
        expect(readingMinutes(0)).toBe(0);
    });

    it("names a section file by its kind and shows no outline card for it", () => {
        const page = text(manuscript({ anchor: "chapter-1" }));

        expect(page).toContain("Dedication");
        expect(page).toContain("manuscript/dedication.md");
        expect(page).not.toContain("Open in outline");
    });

    it("shows the outline entry without its title, and whether the POV agrees", () => {
        const agrees = text(render(h(OutlineCard, { chapter: chapter("chapter-3"), outline: manuscriptSnapshot.outline })));
        const differs = text(render(h(OutlineCard, { chapter: chapter("chapter-5"), outline: manuscriptSnapshot.outline })));

        expect(agrees).toContain("Mara arrives at the harbour.");
        expect(agrees).not.toContain("Chapter 1 — Arrival");
        expect(agrees).toContain("Outline and manuscript agree on POV");
        expect(agrees).toContain("Open in outline");
        expect(differs).toContain("The storm breaks.");
        expect(differs).toContain("Tobias Wren");
        expect(differs).not.toContain("agree on POV");
    });

    it("says when a chapter has no outline entry, and shows no card without an outline", () => {
        expect(text(render(h(OutlineCard, { chapter: chapter("chapter-4"), outline: manuscriptSnapshot.outline })))).toContain("This chapter has no outline entry.");
        expect(render(h(OutlineCard, { chapter: chapter("chapter-3"), outline: [] }))).toBe("");
        expect(render(h(OutlineCard, { chapter: chapter("chapter-1"), outline: manuscriptSnapshot.outline }))).toBe("");
    });
});

describe("dashboard manuscript in other languages", () => {
    it("renders in Italian", () => {
        const page = text(manuscript({ anchor: "chapter-5", language: "it" }));

        expect(page).toContain("Pagine iniziali");
        expect(page).toContain("Parte 2 · The Storm");
        expect(page).toContain("Dedica");
        expect(page).toContain("Anteprima");
        expect(page).toContain("Tempo di lettura");
        expect(page).toContain("più lungo della media di 4040 parole");
    });

    it("renders in Arabic", () => {
        const page = text(manuscript({ anchor: "chapter-5", language: "ar" }));

        expect(page).toContain("الصفحات التمهيدية");
        expect(page).toContain("الكتاب");
        expect(page).not.toContain("Front matter");
        expect(page).not.toContain("Reading time");
    });
});

describe("dashboard manuscript links", () => {
    it("parses the manuscript route with and without a chapter, and builds its link", () => {
        expect(parseRoute("#/manuscript/chapter-3")).toEqual({ kind: "manuscript", anchor: "chapter-3" });
        expect(parseRoute("#/manuscript")).toEqual({ kind: "manuscript" });
        expect(parseRoute("#/manuscript/")).toEqual({ kind: "manuscript" });
        expect(manuscriptHref("chapter-3")).toBe("#/manuscript/chapter-3");
        expect(manuscriptHref("a b")).toBe("#/manuscript/a%20b");
        expect(parseRoute(manuscriptHref("a b"))).toEqual({ kind: "manuscript", anchor: "a b" });
        expect(routeHref({ kind: "manuscript" })).toBe("#/manuscript");
    });

    it("writes file sizes in kilobytes under a megabyte, else in megabytes", () => {
        expect(formatFileSize(840_000, english)).toBe("820 KB");
        expect(formatFileSize(10, english)).toBe("1 KB");
        expect(formatFileSize(2_500_000, english)).toBe("2.4 MB");
        expect(formatFileSize(2_500_000, translatorFor("it"))).toBe("2,4 MB");
    });

    it("opens the preview from the overview", () => {
        const html = render(h(Overview, { snapshot: novelSnapshot, live: false, now: NOW, building: false, onBuild: () => {} }));

        expect(html).toMatch(/<a class="button[^"]*" href="#\/manuscript">.*?Open preview<\/a>/);
    });

    it("links a written chapter from the outline and the timeline to the manuscript, an outlined one to the outline", () => {
        const rows = outlineRows(planningSnapshot.outline);
        const detail = render(h(ChapterDetail, { row: rows[0], chapters: planningSnapshot.chapters, issues: [] }));
        const timeline = render(h(Timeline, { snapshot: planningSnapshot }));

        expect(detail).toContain("class=\"chapter-detail__link\" href=\"#/manuscript/chapter-1\"");
        expect(timeline).toContain("href=\"#/manuscript/chapter-1\"");
        expect(timeline).toContain("href=\"#/manuscript/chapter-3\"");
        expect(timeline).toMatch(/href="#\/outline"[^>]*>.*?(4|The Lighthouse)/);
    });
});
