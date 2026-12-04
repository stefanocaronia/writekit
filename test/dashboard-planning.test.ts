import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { Plan, documentFigure, documentName, documentActs, documentsNeedingAttention, orderedDocuments, outlineRowPosition } from "../src/dashboard/ui/screens/plan/index.ts";
import { Outline, ChapterDetail, outlineRows, outlineColumns, comparePov, labelsCell, tableLayout } from "../src/dashboard/ui/screens/outline/index.ts";
import { Timeline, chartPoints, outOfStepCount, eventChapter, dotState, timelineIssues } from "../src/dashboard/ui/screens/timeline/index.ts";
import { Markdown, StructuredData, parseMarkdown, parseInline, scalarText } from "../src/dashboard/ui/components/index.ts";
import { applyDocumentLanguage } from "../src/dashboard/ui/i18n/index.ts";
import { emptySnapshot, essaySnapshot, novelSnapshot, planningSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

const NOW = new Date("2026-12-04T18:00:00");

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function plan(snapshot: ProjectSnapshot = planningSnapshot, language = "en"): string {
    return render(h(Plan, { snapshot, now: NOW }), language);
}

function outline(snapshot: ProjectSnapshot = planningSnapshot, language = "en"): string {
    return render(h(Outline, { snapshot }), language);
}

function timeline(snapshot: ProjectSnapshot = planningSnapshot, language = "en"): string {
    return render(h(Timeline, { snapshot }), language);
}

describe("dashboard plan", () => {
    it("lists every document with its state, and counts those needing attention", () => {
        const page = text(plan());

        expect(page).toContain("7 planning documents · 2 need attention");
        expect(page).toContain("Style");
        expect(page).toContain("Back cover");
        expect(page).toContain("Missing");
        expect(page).toContain("Cannot be read");
        expect(page).toContain("Not written yet");
        expect(page).toContain("6 events");
        expect(page).toContain("3 acts");
        expect(page).toContain("Chapter outline");
        expect(page).toContain("5 chapters");
        expect(documentsNeedingAttention(planningSnapshot.documents)).toBe(2);
    });

    it("links each row where it leads: its card, the timeline, the outline, the problems", () => {
        const html = plan();

        expect(html).toContain("href=\"#/timeline\"");
        expect(html).toContain("href=\"#/outline\"");
        expect(html).toContain("href=\"#/problems\"");
        expect(html).toMatch(/<button[^>]*class="document-row"[^>]*aria-current="true"/);
    });

    it("lists Markdown documents first, then YAML, each group in the snapshot's order", () => {
        expect(orderedDocuments(planningSnapshot.documents).map((document) => document.path)).toEqual([
            "synopsis.md", "backcover.md", "outline/plot.md", "outline/themes.md", "style.yaml", "timeline.yaml", "bibliography.yaml",
        ]);

        const html = plan();
        const rowsAt = (label: string) => html.indexOf(label);
        expect(rowsAt("id=\"document-synopsis-md\"")).toBeGreaterThan(-1);
        expect(rowsAt("id=\"document-synopsis-md\"")).toBeLessThan(rowsAt("id=\"document-style-yaml\""));
    });

    it("puts the chapter outline after the last outline/ document, else after the Markdown ones", () => {
        expect(outlineRowPosition(planningSnapshot.documents)).toBe(4);
        expect(outlineRowPosition(essaySnapshot.documents)).toBe(3);
        const yamlOnly = planningSnapshot.documents.filter((document) => !document.path.startsWith("outline/"));
        expect(outlineRowPosition(yamlOnly)).toBe(2);
        expect(text(plan(essaySnapshot))).not.toContain("Chapter outline");
    });

    it("shows Markdown as reading text, the acts, and YAML as rows", () => {
        const html = plan();
        const page = text(html);

        expect(html).toContain("<strong>Saltmere</strong>");
        expect(html).toContain("<em>brother</em>");
        expect(html).toContain("<blockquote");
        expect(html).toContain("reading-text");
        expect(page).not.toMatch(/# Synopsis/);
        expect(page).toContain("Threads");
        expect(page).toContain("Act 1");
        expect(page).toContain("Return");
        expect(page).toContain("The town turns on her.");
        expect(page).toContain("tone");
        expect(page).toContain("Spare and salty");
        expect(page).toContain("No adverbs");
        expect(page).toContain("distance");
        expect(page).toContain("true");
        expect(page).toContain("This is still the sample text writekit created.");
        expect(page).toContain("31 words");
        expect(page).toContain("edited Dec 2");
    });

    it("lists the issues of the documents with their whole message", () => {
        const page = text(plan());

        expect(page).toContain("Needs attention");
        expect(page).toContain("Missing required file: backcover.md");
        expect(page).toContain("bibliography.yaml (line 2): invalid YAML");
        expect(page).toContain("See in Problems");
        expect(page).toContain("points back to chapter 2");
        expect(page).not.toContain("location \"Lighthouse\"");
    });

    it("works out each row's figure", () => {
        const [style, timelineFile, synopsis, backcover, plot, themes, bibliography] = planningSnapshot.documents;
        const navigation = planningSnapshot.navigation;

        expect(documentFigure(style, navigation, 6)).toEqual({ kind: "none" });
        expect(documentFigure(timelineFile, navigation, 6)).toEqual({ kind: "events", count: 6 });
        expect(documentFigure(timelineFile, essaySnapshot.navigation, 6)).toEqual({ kind: "none" });
        expect(documentFigure(synopsis, navigation, 6)).toEqual({ kind: "words", count: 31 });
        expect(documentFigure(backcover, navigation, 6)).toEqual({ kind: "missing" });
        expect(documentFigure(plot, navigation, 6)).toEqual({ kind: "acts", count: 3 });
        expect(documentFigure(themes, navigation, 6)).toEqual({ kind: "sample" });
        expect(documentFigure(bibliography, navigation, 6)).toEqual({ kind: "invalid" });
        expect(documentActs({ ...plot, data: { acts: ["one", "two"] } })).toEqual([]);
        expect(documentName(plot, english)).toBe("Plot");
        expect(documentName({ path: "outline/villains.md", name: "Villains" }, english)).toBe("Villains");
    });

    it("shows an essay's thesis, and an empty document as nothing written", () => {
        const page = text(plan(essaySnapshot));

        expect(page).toContain("4 planning documents");
        expect(page).not.toContain("need attention");
        expect(page).toContain("Thesis");
        expect(page).toContain("Tides are the oldest clock we have.");
        expect(page).toContain("Nothing written yet.");
        expect(page).not.toContain("Needs attention");
    });

    it("says when the project has no planning documents", () => {
        expect(text(plan(emptySnapshot))).toContain("This project has no planning documents.");
        expect(text(plan(novelSnapshot))).toContain("This project has no planning documents.");
    });

    it("renders in Italian and in Arabic", () => {
        const italian = translatorFor("it");
        const arabic = translatorFor("ar");
        const inItalian = text(plan(planningSnapshot, "it"));
        const inArabic = text(plan(planningSnapshot, "ar"));

        expect(inItalian).toContain("7 documenti di pianificazione · 2 da sistemare");
        expect(inItalian).toContain(italian.translate("document.backcover"));
        expect(inItalian).toContain("Atto 1");
        expect(inItalian).not.toContain("Back cover");
        expect(inArabic).toContain(arabic.translate("plan.documents"));
        expect(inArabic).toContain(arabic.translate("document.synopsis"));
        expect(inArabic).not.toContain("Documents");
    });
});

describe("dashboard outline", () => {
    it("counts the chapters outlined, written and to write", () => {
        const page = text(outline());

        expect(page).toContain("outline/chapters · 5 chapters");
        expect(page).toMatch(/Outlined 5 Written 3 To write 2/);
        expect(page).toContain("3 of 5 written");
        expect(outline()).toContain("aria-label=\"Outlined chapters written: 3 of 5.\"");
    });

    it("lists the chapters with the columns some chapter fills", () => {
        const page = text(outline());

        expect(page).toContain("POV");
        expect(page).toContain("Characters");
        expect(page).toContain("Location");
        expect(page).toContain("The Lighthouse");
        expect(page).toContain("Written · 3,400");
        expect(page).toMatch(/The Lighthouse TW Tobias Wren Lighthouse To write WARN/);
        expect(outline()).toContain("aria-label=\"Characters: Mara Voss, Tobias Wren, Old Ferro, and Ines Salt\"");
        expect(outline()).toContain("+1");
    });

    it("hides the columns no chapter fills", () => {
        const bare = { ...planningSnapshot, outline: planningSnapshot.outline.map(({ pov, location, ...entry }) => ({ ...entry, characters: [] })) };
        const page = text(outline(bare));

        expect(outlineColumns(outlineRows(bare.outline))).toEqual({ pov: false, characters: false, location: false });
        expect(page).not.toContain("POV");
        expect(page).not.toContain("Location");
        expect(page).toContain("Title");
        expect(tableLayout({ pov: false, characters: false, location: false }).template).not.toContain("0.9fr");
        expect(tableLayout({ pov: true, characters: true, location: true }).template).toContain("0.9fr");
        expect(tableLayout({ pov: true, characters: true, location: true }).minWidth).toBeLessThanOrEqual(540);
    });

    it("shows the selected chapter: what happens, who and where, the manuscript", () => {
        const page = text(outline());

        expect(page).toContain("Chapter 1");
        expect(page).toContain("What happens");
        expect(outline()).toContain("<strong>dawn</strong>");
        expect(page).toContain("Saltmere");
        expect(page).toContain("Written — 3,400 words, draft 2");
        expect(page).toContain("Outline and manuscript agree on POV");
    });

    it("tells when the POV differs, when the draft is not tracked, when a chapter is not written, and its issues", () => {
        const rows = outlineRows(planningSnapshot.outline);
        const detail = (index: number) => text(render(h(ChapterDetail, { row: rows[index], chapters: planningSnapshot.chapters, issues: planningSnapshot.check.issues })));

        const titled = { ...rows[0], entry: { ...rows[0].entry, body: "# Chapter 1 — Outline\n\nMara reaches the harbour.\n\n# Later\n" } };
        const titledDetail = render(h(ChapterDetail, { row: titled, chapters: planningSnapshot.chapters, issues: [] }));
        expect(text(titledDetail)).not.toContain("Chapter 1 — Outline");
        expect(text(titledDetail)).toContain("Mara reaches the harbour.");
        expect(text(titledDetail)).toContain("Later");
        const untitled = { ...rows[0], entry: { ...rows[0].entry, body: "Mara waits.\n\n# Chapter 1 — Outline\n" } };
        expect(text(render(h(ChapterDetail, { row: untitled, chapters: planningSnapshot.chapters, issues: [] })))).toContain("Chapter 1 — Outline");

        expect(detail(1)).toContain("POV differs: outline Mara Voss, manuscript Tobias Wren");
        expect(detail(1)).toContain("Written — 4,100 words, draft not tracked");
        expect(detail(2)).toContain("Nothing written yet.");
        expect(detail(3)).toContain("Not written yet");
        expect(detail(3)).toContain("location \"Lighthouse\" not found in world/");
        expect(comparePov(" mara  voss", "Mara Voss")).toBe("agree");
        expect(comparePov("", "Mara Voss")).toBeNull();
    });

    it("numbers the first, every fifth and the last progress cell", () => {
        expect([0, 1, 4, 9, 11].map((position) => labelsCell(position, 12))).toEqual([true, false, true, true, true]);
    });

    it("says when nothing is outlined", () => {
        expect(text(outline(essaySnapshot))).toContain("No chapters outlined yet.");
        expect(text(outline(emptySnapshot))).toContain("outline/chapters · 0 chapters");
    });

    it("renders in Italian and in Arabic", () => {
        const arabic = translatorFor("ar");
        const inItalian = text(outline(planningSnapshot, "it"));
        const inArabic = text(outline(planningSnapshot, "ar"));

        expect(inItalian).toContain("3 scritti su 5");
        expect(inItalian).toContain("Scritto — 3400 parole, stesura 2");
        expect(inItalian).not.toContain("What happens");
        expect(inArabic).toContain(arabic.translate("outline.whatHappens"));
        expect(inArabic).toContain(arabic.translate("outline.povAgrees"));
        expect(inArabic).not.toContain("What happens");
    });
});

describe("dashboard timeline", () => {
    it("counts the events, those linked to a chapter and those needing attention", () => {
        const page = text(timeline());

        expect(page).toContain("timeline.yaml · 6 events");
        expect(page).toMatch(/Events 6 Linked to a chapter 5 Need attention 2/);
    });

    it("lists the events with their chapter, or none", () => {
        const html = timeline();
        const page = text(html);

        expect(page).toContain("2 March 1847");
        expect(page).toContain("Mara lands in Saltmere");
        expect(page).toContain("Ch. 1 · The Harbour");
        expect(page).toContain("Ch. 4 · The Lighthouse");
        expect(page).toContain("No chapter yet");
        expect(page).toContain("Chapter 9");
        expect(page).toContain("— ");
        expect(html).toContain("event-list__dot--written");
        expect(html).toContain("event-list__dot--open");
        expect(html).toContain("event-list__dot--warning");
    });

    it("draws the chronology against the chapter order and counts the dots out of step", () => {
        const html = timeline();
        const points = chartPoints(planningSnapshot.timeline, timelineIssues(planningSnapshot.check.issues));

        expect(outOfStepCount(planningSnapshot.timeline)).toBe(1);
        expect(points.map((point) => point.outOfStep)).toEqual([false, false, true, false, false]);
        expect(points.map((point) => point.warning)).toEqual([false, false, true, false, true]);
        expect(points[0]).toMatchObject({ x: 0, y: 0 });
        expect(points[4]).toMatchObject({ x: 100, y: 100 });
        expect(html).toContain("Events linked to a chapter: 5, in time order across and by chapter number up. Out of step: 1.");
        expect(html.match(/class="order-chart__dot/g)?.length).toBe(5);
    });

    it("needs three linked events for the chart", () => {
        const two = { ...planningSnapshot, timeline: planningSnapshot.timeline.slice(0, 2) };
        expect(text(timeline(two))).toContain("Link at least three events to chapters to see this chart.");
    });

    it("lists the timeline's issues and how to allow flashbacks", () => {
        const page = text(timeline());

        expect(page).toContain("Needs attention");
        expect(page).toContain("refers to missing chapter 9");
        expect(page).toContain("type_options.timeline.allow_non_linear: true");
        expect(page).toContain("config.yaml");
        expect(page).not.toContain("Missing required file: backcover.md");
    });

    it("works out each event's chapter and dot", () => {
        const [first, , , fourth, fifth, sixth] = planningSnapshot.timeline;
        const { chapters, outline: outlined } = planningSnapshot;

        expect(eventChapter(first, chapters, outlined)).toEqual({ kind: "known", number: 1, title: "The Harbour", written: true });
        expect(eventChapter(fourth, chapters, outlined)).toEqual({ kind: "known", number: 4, title: "The Lighthouse", written: false });
        expect(eventChapter(fifth, chapters, outlined)).toEqual({ kind: "none" });
        expect(eventChapter(sixth, chapters, outlined)).toEqual({ kind: "unknown", number: 9 });
        expect(dotState({ kind: "none" }, true)).toBe("warning");
        expect(dotState({ kind: "known", number: 4, title: "", written: false }, false)).toBe("open");
    });

    it("says when there are no events", () => {
        const page = text(timeline(emptySnapshot));

        expect(page).toContain("No events yet.");
        expect(page).toContain("Events live in timeline.yaml");
        expect(page).not.toContain("Linked to a chapter");
    });

    it("renders in Italian and in Arabic, the time axis pointing left", () => {
        const arabic = translatorFor("ar");
        const root = { lang: "", dir: "" };
        const inItalian = text(timeline(planningSnapshot, "it"));
        const inArabic = text(timeline(planningSnapshot, "ar"));

        applyDocumentLanguage(root, "ar");
        expect(root.dir).toBe("rtl");
        expect(inItalian).toContain("Cap. 1 · The Harbour");
        expect(inItalian).toContain("Collegati a un capitolo");
        expect(inItalian).not.toContain("Linked to a chapter");
        expect(inArabic).toContain(arabic.translate("timeline.linked"));
        expect(inArabic).toContain("الزمن ←");
        expect(inArabic).not.toContain("Linked to a chapter");
    });
});

describe("dashboard Markdown", () => {
    function markdown(source: string, title: string[] = []): string {
        return render(h(Markdown, { source, title, empty: "Empty" }));
    }

    it("renders paragraphs, headings, lists, quotes, rules and code as elements", () => {
        const html = markdown("Intro line\nsame paragraph\n\n## Part\n\n1. one\n2. two\n\n- a\n- b\n\n> quoted\n\n---\n\n```\nlet x = 1;\n```");

        expect(html).toContain("<p>Intro line same paragraph</p>");
        expect(html).toMatch(/<h4[^>]*>Part<\/h4>/);
        expect(html).toMatch(/<ol[^>]*><li>one<\/li><li>two<\/li><\/ol>/);
        expect(html).toMatch(/<ul[^>]*><li>a<\/li><li>b<\/li><\/ul>/);
        expect(html).toMatch(/<blockquote[^>]*><p>quoted<\/p><\/blockquote>/);
        expect(html).toContain("<hr");
        expect(html).toContain("let x = 1;");
        expect(parseMarkdown("3. three\n4. four")).toEqual([expect.objectContaining({ kind: "list", ordered: true, start: 3 })]);
    });

    it("renders emphasis, code and links as their text", () => {
        expect(parseInline("**bold** and _it_ and `code`")).toEqual([
            { kind: "strong", children: ["bold"] },
            " and ",
            { kind: "emphasis", children: ["it"] },
            " and ",
            { kind: "code", text: "code" },
        ]);
        expect(text(markdown("See [the map](https://example.com) and ![a ship](ship.png)."))).toContain("See the map and a ship.");
        expect(markdown("[x](javascript:alert(1))")).not.toContain("href");
        expect(text(markdown("snake_case_name stays"))).toContain("snake_case_name stays");
        expect(text(markdown("\\*not emphasis\\*"))).toContain("*not emphasis*");
    });

    it("never turns HTML into elements: a script is text", () => {
        const html = markdown("<script>alert(1)</script>\n\n<b onclick=\"x\">hi</b>");

        expect(html).not.toContain("<script>");
        expect(html).not.toContain("<b ");
        expect(html).toContain("&lt;script>alert(1)&lt;/script>");
    });

    it("skips a first title that repeats the document's name", () => {
        expect(text(markdown("# Synopsis\n\nText.", ["Synopsis"]))).not.toContain("Synopsis");
        expect(text(markdown("# Synopsis\n\nText.", ["Plot"]))).toContain("Synopsis");
    });

    it("says when there is nothing to show", () => {
        expect(text(markdown("  \n\n "))).toContain("Empty");
    });
});

describe("dashboard structured data", () => {
    function data(value: Record<string, unknown>): string {
        return render(h(StructuredData, { data: value }));
    }

    it("shows keys as written, scalars as text and scalar lists as chips", () => {
        const html = data({ tone: "Spare", count: 3, strict: false, rules: ["a", "b"] });

        expect(text(html)).toMatch(/tone Spare count 3 strict false rules a b/);
        expect(html.match(/chip chip--regular/g)?.length).toBe(2);
    });

    it("shows empty values as a dash, nested data indented, deeper data as JSON", () => {
        const html = data({ empty: "", none: null, list: [], voice: { person: "third", deeper: { level: { three: 3 } } } });

        expect(text(html)).toMatch(/empty — none — list —/);
        expect(html).toContain("data-view--nested");
        expect(html).toContain("{&quot;three&quot;:3}");
        expect(scalarText(0)).toBe("0");
    });
});
