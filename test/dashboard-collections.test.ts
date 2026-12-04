import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import {
    CollectionScreen,
    EntryList,
    RelationshipsCard,
    SheetCard,
    AppearancesCard,
    isPeople,
    primaryAttribute,
    chapterNumbers,
    entryChapters,
    compactRanges,
    stripMode,
    defaultOrder,
    offersBothOrders,
    sortEntries,
    matchable,
    filterEntries,
    selectedEntry,
    frontmatterFields,
    appearanceGroups,
    gatherNeighbours,
    ellipsePositions,
    notFoundFolders,
    GRAPH_LIMIT,
    FILTER_THRESHOLD,
} from "../src/dashboard/ui/screens/collection/index.ts";
import { ChapterCard, collectionLink } from "../src/dashboard/ui/screens/manuscript/index.ts";
import { ChapterDetail, outlineRows } from "../src/dashboard/ui/screens/outline/index.ts";
import { collectionHref, entryLink, entryName, findEntry, parseRoute } from "../src/dashboard/ui/navigation/index.ts";
import { argumentSnapshot, collectionSnapshot, manuscriptSnapshot, planningSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

type Collection = ProjectSnapshot["collections"][number];

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function collection(folder: string, snapshot: ProjectSnapshot = collectionSnapshot): Collection {
    const found = snapshot.collections.find((candidate) => candidate.folder === folder);

    if (!found) {
        throw new Error(`No collection ${folder} in the fixture`);
    }

    return found;
}

function entry(folder: string, key: string, snapshot: ProjectSnapshot = collectionSnapshot) {
    const found = collection(folder, snapshot).entries.find((candidate) => candidate.key === key);

    if (!found) {
        throw new Error(`No entry ${key} in ${folder}`);
    }

    return found;
}

function screen(folder: string, options: { snapshot?: ProjectSnapshot; entry?: string; language?: string } = {}): string {
    const { snapshot = collectionSnapshot, entry: selected, language = "en" } = options;
    return render(h(CollectionScreen, { snapshot, collection: collection(folder, snapshot), entry: selected, onSelect: () => {}, onOpen: () => {} }), language);
}

/** The names of the list's rows, in order. */
function rowNames(html: string): string[] {
    return [...html.matchAll(/<span class="entry-list__label" dir="auto">(.*?)<\/span>/g)].map((match) => text(match[1]).trim());
}

/** The aria-labels of the presence strips, in row order. */
function stripLabels(html: string): string[] {
    return [...html.matchAll(/<span class="presence-strip[^"]*" role="img" aria-label="([^"]*)"/g)].map((match) => match[1]);
}

/** The keys of the frontmatter rows in the entry card. */
function dataKeys(html: string): string[] {
    return [...html.matchAll(/<dt class="data-view__key" dir="auto">(.*?)<\/dt>/g)].map((match) => match[1]);
}

describe("dashboard collection list", () => {
    it("marks people with avatars and anything else with the collection's icon", () => {
        expect(isPeople({ icon: "characters" })).toBe(true);
        expect(isPeople({ icon: "character" })).toBe(true);
        expect(isPeople({ icon: "locations" })).toBe(false);
        expect(isPeople({ icon: null })).toBe(false);

        const people = screen("characters");
        const places = screen("world");

        expect(people).toContain("<span aria-hidden=\"true\" class=\"avatar\">MV</span>");
        expect(people).toContain("class=\"avatar avatar--large\">MV</span>");
        expect(places).not.toContain("class=\"avatar");
        expect(places).toContain("identity-mark identity-mark--regular");
        expect(places).toContain("identity-mark identity-mark--large");
        expect(render(h(CollectionScreen, {
            snapshot: argumentSnapshot, collection: collection("contributors", argumentSnapshot), entry: undefined, onSelect: () => {}, onOpen: () => {},
        }))).toContain("class=\"avatar\">J</span>");
    });

    it("shows the first short text field other than the key as the primary attribute", () => {
        expect(primaryAttribute(entry("characters", "Mara Voss"), "name")).toEqual({ field: "role", value: "protagonist" });
        expect(primaryAttribute(entry("world", "Harbour"), "name")).toEqual({ field: "type", value: "town" });
        expect(primaryAttribute(entry("contributors", "jane", argumentSnapshot), null)).toEqual({ field: "name", value: "Jane Doe" });
        expect(primaryAttribute(entry("arguments", "Ports decline", argumentSnapshot), "title")).toBeNull();
        expect(primaryAttribute({ data: { note: "x".repeat(29), tag: "  ok  " } }, null)).toEqual({ field: "tag", value: "ok" });
        expect(primaryAttribute({ data: { note: "x".repeat(28) } }, null)?.value).toHaveLength(28);

        const page = text(screen("characters"));
        expect(page).toContain("Mara Voss protagonist");
        expect(page).toContain("Agnes Voss Mara's mother");
    });

    it("draws one cell per numbered chapter, filled where the entry appears, and says it in compact ranges", () => {
        const html = screen("characters");

        expect(chapterNumbers(collectionSnapshot.chapters)).toEqual([1, 2, 3, 4, 5, 6]);
        expect(text(html)).toContain("Chapters 1 → 6");
        expect(stripLabels(html)).toEqual([
            "Appears in chapters 1–4 and 6",
            "Appears in chapters 2 and 4",
            "Appears in chapters 1",
            "Appears in no chapter",
        ]);
        expect(html.match(/class="presence-strip__cell/g)).toHaveLength(4 * 6);
        expect(html.match(/class="presence-strip__cell presence-strip__cell--on"/g)).toHaveLength(5 + 2 + 1);
        expect(text(html)).toContain("Mara Voss protagonist 6 ch.");
        expect(entryChapters(entry("characters", "Mara Voss"))).toEqual([1, 2, 3, 4, 6, 7]);
    });

    it("groups runs of three or more chapters into ranges and switches to thin cells and then a bar", () => {
        expect(compactRanges([1, 2, 4, 5, 6, 9])).toEqual([{ from: 1, to: 1 }, { from: 2, to: 2 }, { from: 4, to: 6 }, { from: 9, to: 9 }]);
        expect(compactRanges([3, 1, 2, 2])).toEqual([{ from: 1, to: 3 }]);
        expect(compactRanges([])).toEqual([]);
        expect(stripMode(40)).toBe("cells");
        expect(stripMode(41)).toBe("dense");
        expect(stripMode(120)).toBe("dense");
        expect(stripMode(121)).toBe("bar");

        const many = (count: number): ProjectSnapshot => ({
            ...collectionSnapshot,
            chapters: Array.from({ length: count }, (_, index) => ({ ...collectionSnapshot.chapters[1], number: index + 1, path: `manuscript/${index + 1}.md`, anchor: `chapter-${index + 1}` })),
        });

        expect(screen("characters", { snapshot: many(50) })).toContain("presence-strip presence-strip--dense");
        const bar = screen("characters", { snapshot: many(130) });
        expect(bar).toContain("presence-strip presence-strip--bar");
        expect(bar).toContain("inline-size:5%");
        // With 130 chapters the outline's chapter 7 has its own place in the strip too.
        expect(stripLabels(bar)[0]).toBe("Appears in chapters 1–4, 6, and 7");
    });

    it("leaves out the strip when nothing appears anywhere or there are no numbered chapters", () => {
        expect(screen("arguments", { snapshot: argumentSnapshot })).not.toContain("presence-strip");
        expect(screen("characters", { snapshot: { ...collectionSnapshot, chapters: [] } })).not.toContain("presence-strip");
    });

    it("orders by presence when entries appear somewhere, ties by name, and offers both orders only then", () => {
        expect(rowNames(screen("characters"))).toEqual(["Mara Voss", "Tobias Wren", "Agnes Voss", "Élodie Brune"]);
        expect(sortEntries(collection("characters").entries, "name", "en").map((candidate) => candidate.key)).toEqual(["Agnes Voss", "Élodie Brune", "Mara Voss", "Tobias Wren"]);
        expect(sortEntries(collection("crew").entries, "presence", "en").slice(0, 4).map((candidate) => candidate.key)).toEqual(["Émile Dorn", "Sailor 01", "Sailor 02", "Sailor 03"]);
        expect(defaultOrder(collection("characters"))).toBe("presence");
        expect(defaultOrder(collection("arguments", argumentSnapshot))).toBe("name");
        expect(offersBothOrders(collection("characters"))).toBe(true);
        expect(offersBothOrders(collection("arguments", argumentSnapshot))).toBe(false);
        expect(offersBothOrders(collection("objects"))).toBe(false);

        const html = screen("characters");
        expect(html).toMatch(/<button type="button" class="segmented__button" aria-pressed="true">Most present<\/button>/);
        expect(html).toMatch(/<button type="button" class="segmented__button" aria-pressed="false">Name<\/button>/);
        expect(rowNames(screen("arguments", { snapshot: argumentSnapshot }))).toEqual(["Cities grow", "Ports decline"]);
        expect(screen("arguments", { snapshot: argumentSnapshot })).not.toContain("segmented__button");
    });

    it("filters a long list by name or primary attribute, ignoring case and accents", () => {
        const crew = collection("crew");
        const html = screen("crew");

        expect(crew.entries.length).toBeGreaterThan(FILTER_THRESHOLD);
        expect(html).toContain("<input type=\"search\" class=\"entry-filter__input\" placeholder=\"Filter by name\"");
        expect(html).toContain("<span class=\"visually-hidden\">Filter the entries</span>");
        expect(html).toContain("aria-live=\"polite\">Showing 30 of 30</span>");
        expect(screen("characters")).not.toContain("entry-filter");
        expect(matchable("Émile ÇA")).toBe("emile ca");
        expect(filterEntries(crew.entries, "EMILE", crew.keyField).map((candidate) => candidate.key)).toEqual(["Émile Dorn"]);
        expect(filterEntries(crew.entries, "cook's", crew.keyField).map((candidate) => candidate.key)).toEqual(["Zoe Fisher"]);
        expect(filterEntries(crew.entries, "COOK", crew.keyField)).toHaveLength(15);
        expect(filterEntries(crew.entries, "  ", crew.keyField)).toHaveLength(30);

        const empty = render(h(EntryList, {
            collection: crew, rows: [], stripChapters: null, issues: [], selected: undefined, onSelect: () => {},
            order: "name", onOrderChange: null, query: "zzz", onQueryChange: () => {},
        }));
        expect(text(empty)).toContain("Showing 0 of 30");
        expect(text(empty)).toContain("No entry matches.");
    });

    it("selects the entry the address names, else the first row, and marks its row", () => {
        const named = screen("characters", { entry: "tobias-wren" });
        const first = screen("characters");
        const unknown = screen("characters", { entry: "nobody" });
        const heading = (html: string) => html.match(/<h2 class="entry-card__name" dir="auto">(.*?)<\/h2>/)?.[1];

        expect(heading(named)).toBe("Tobias Wren");
        expect(heading(first)).toBe("Mara Voss");
        expect(heading(unknown)).toBe("Mara Voss");
        expect(named.match(/class="entry-list__row" aria-pressed="true"/g)).toHaveLength(1);
        expect(named).toMatch(/class="entry-list__row" aria-pressed="true"><span class="entry-list__name">.*?Tobias Wren/);
        expect(selectedEntry(collection("characters").entries, "elodie-brune")?.key).toBe("Élodie Brune");
    });

    it("puts the entry in the address by its file name, encoded", () => {
        expect(entryName("characters/mara-voss.md")).toBe("mara-voss");
        expect(entryName("crew/Émile Dorn.MD")).toBe("Émile Dorn");
        expect(collectionHref("characters")).toBe("#/collection/characters");
        expect(collectionHref("characters", "élodie brune")).toBe("#/collection/characters/%C3%A9lodie%20brune");
        expect(parseRoute("#/collection/characters/%C3%A9lodie%20brune")).toEqual({ kind: "collection", folder: "characters", entry: "élodie brune" });
        expect(parseRoute("#/collection/characters/")).toEqual({ kind: "collection", folder: "characters" });
        expect(parseRoute("#/collection/")).toEqual({ kind: "overview" });
        expect(parseRoute(collectionHref("my folder", "a/b"))).toEqual({ kind: "collection", folder: "my folder", entry: "a/b" });
    });

    it("shows a level badge on the row of an entry the check names", () => {
        const html = screen("characters");

        expect(html.match(/class="level-badge level-badge--warning"/g)?.length).toBeGreaterThanOrEqual(1);
        expect(html).toMatch(/Mara Voss.*?level-badge level-badge--warning.*?Tobias Wren/);
        expect(screen("world")).not.toContain("level-badge");
    });

    it("shows a calm empty state for a collection without entries", () => {
        const page = text(screen("objects"));

        expect(page).toContain("Nothing here yet.");
        expect(page).toMatch(/Entries live in objects\/ ?\./);
        expect(page).toContain("objects/ · 0 entries");
        expect(page).not.toContain("Appears in");
    });

    it("heads the screen with the folder, the count and the translated label", () => {
        expect(text(screen("characters"))).toContain("characters/ · 4 entries");
        expect(text(screen("world"))).toContain("Locations");
        expect(text(screen("crew"))).toContain("crew/ · 30 entries");
        expect(text(screen("crew"))).toContain("Crew");
    });
});

describe("dashboard collection entry", () => {
    it("shows the identity card with the frontmatter, without the key and the relationship fields", () => {
        const html = screen("characters", { entry: "mara-voss" });
        const page = text(html);

        expect(page).toContain("characters/mara-voss.md");
        expect(dataKeys(html)).toEqual(["age", "biography", "role", "aliases"]);
        expect(frontmatterFields(entry("characters", "Mara Voss"), "name")).toEqual({
            age: 27,
            biography: "Born in Saltmere, raised by the keeper of the light",
            role: "protagonist",
            aliases: ["the keeper's girl"],
        });
        expect(page).toContain("WARN relationship target \"Ghost\" not found in characters/");
        expect(page).not.toContain("characters/mara-voss.md: relationship");
    });

    it("lists the chapters that name the entry, once per group, linked to the manuscript and the outline", () => {
        const html = render(h(AppearancesCard, { entry: entry("characters", "Mara Voss"), chapters: collectionSnapshot.chapters, outline: collectionSnapshot.outline }));
        const page = text(html);
        const links = [...html.matchAll(/<a class="chip chip--regular chip--link" href="([^"]*)">/g)].map((match) => match[1]);

        expect(page).toContain("Appears in");
        expect(page).toContain("Manuscript");
        expect(page).toContain("Outline");
        expect(links).toEqual(["#/manuscript/chapter-1", "#/manuscript/chapter-2", "#/manuscript/chapter-3", "#/manuscript/chapter-4", "#/manuscript/chapter-6", "#/outline", "#/outline"]);
        expect(page).toContain("Ch. 2 · Salt and Rope");
        expect(page).toContain("Ch. 7 · The Lighthouse");
        expect(page).toContain("6 of 6 chapters");
        expect(appearanceGroups(entry("characters", "Mara Voss"), collectionSnapshot.chapters, collectionSnapshot.outline).manuscript.map((chapter) => chapter.number)).toEqual([1, 2, 3, 4, 6]);
    });

    it("shows one group without a heading, and nothing when the entry appears nowhere", () => {
        const single = text(render(h(AppearancesCard, { entry: entry("characters", "Agnes Voss"), chapters: collectionSnapshot.chapters, outline: collectionSnapshot.outline })));

        expect(single).toContain("Ch. 1 · The Harbour");
        expect(single).not.toContain("Manuscript");
        expect(single).toContain("1 of 6 chapters");
        expect(render(h(AppearancesCard, { entry: entry("characters", "Élodie Brune"), chapters: collectionSnapshot.chapters, outline: collectionSnapshot.outline }))).toBe("");
    });

    it("gathers outgoing, incoming, unresolved and cross-collection neighbours", () => {
        const characters = collection("characters");
        const mara = gatherNeighbours(entry("characters", "Mara Voss"), characters, collectionSnapshot.collections);

        expect(mara.map(({ name, outgoing, incoming, target }) => ({ name, outgoing, incoming, found: target !== undefined }))).toEqual([
            { name: "Tobias Wren", outgoing: ["ally"], incoming: ["friend"], found: true },
            { name: "Agnes Voss", outgoing: ["relationship target"], incoming: [], found: true },
            { name: "Ghost", outgoing: ["rival"], incoming: [], found: false },
        ]);
        expect(gatherNeighbours(entry("characters", "Agnes Voss"), characters, collectionSnapshot.collections).map(({ name, outgoing, incoming }) => ({ name, outgoing, incoming })))
            .toEqual([{ name: "Mara Voss", outgoing: [], incoming: ["relationship target"] }]);
        expect(gatherNeighbours(entry("characters", "Élodie Brune"), characters, collectionSnapshot.collections)).toEqual([]);

        const density = gatherNeighbours(entry("concepts", "Density", argumentSnapshot), collection("concepts", argumentSnapshot), argumentSnapshot.collections);
        expect(density.map(({ name, outgoing, incoming, target }) => ({ name, outgoing, incoming, folder: target?.collection.folder }))).toEqual([
            { name: "Cities grow", outgoing: ["related reference"], incoming: ["related reference"], folder: "arguments" },
        ]);
    });

    it("draws the graph with solid outgoing edges, dashed incoming ones and a dashed pill for a missing name", () => {
        const html = render(h(RelationshipsCard, {
            entry: entry("characters", "Mara Voss"), collection: collection("characters"), collections: collectionSnapshot.collections, issues: collectionSnapshot.check.issues, onOpen: () => {},
        }));
        const agnes = render(h(RelationshipsCard, {
            entry: entry("characters", "Agnes Voss"), collection: collection("characters"), collections: collectionSnapshot.collections, issues: [], onOpen: () => {},
        }));

        expect(html).toContain("role=\"group\" aria-label=\"Relationships of Mara Voss\" dir=\"ltr\"");
        expect(html).toMatch(/<svg class="relation-graph__edges" aria-hidden="true"/);
        expect(html.match(/<line class="relation-graph__edge"/g)).toHaveLength(3);
        expect(html).not.toContain("relation-graph__edge--incoming");
        expect(agnes.match(/relation-graph__edge relation-graph__edge--incoming/g)).toHaveLength(1);
        expect(html).toMatch(/<button type="button" class="relation-graph__pill" dir="auto" style="left:50%;top:10%;">Tobias Wren<\/button>/);
        expect(html).toMatch(/<span class="relation-graph__pill relation-graph__pill--missing" dir="auto" style="[^"]*">Ghost<\/span>/);
        expect(html).toContain(">ally</span>");
        expect(html).toContain(">relationship target</span>");
        expect(html).toContain("relation-graph__pill relation-graph__pill--centre");
    });

    it("repeats the relationships as text, with the folders a missing name was looked for in", () => {
        const page = text(render(h(RelationshipsCard, {
            entry: entry("characters", "Mara Voss"), collection: collection("characters"), collections: collectionSnapshot.collections, issues: collectionSnapshot.check.issues, onOpen: () => {},
        })));
        const essay = render(h(RelationshipsCard, {
            entry: entry("arguments", "Cities grow", argumentSnapshot), collection: collection("arguments", argumentSnapshot),
            collections: argumentSnapshot.collections, issues: argumentSnapshot.check.issues, onOpen: () => {},
        }));

        expect(page).toContain("ally → Tobias Wren");
        expect(page).toContain("relationship target → Agnes Voss");
        expect(page).toContain("rival → Ghost WARN not found in characters/");
        expect(page).toContain("Referenced by Tobias Wren friend");
        expect(text(essay)).toContain("related reference → Density");
        expect(text(essay)).toContain("related reference → Sprawl WARN not found in concepts/ or arguments/");
        expect(essay).toContain("<a class=\"relation-list__name\" href=\"#/collection/concepts/density\" dir=\"auto\">Density</a>");
        expect(notFoundFolders(argumentSnapshot.check.issues, "arguments/cities-grow.md", "Sprawl")).toEqual(["concepts/", "arguments/"]);
        expect(notFoundFolders([], "arguments/cities-grow.md", "Sprawl")).toEqual([]);
        expect(text(render(h(RelationshipsCard, {
            entry: entry("arguments", "Cities grow", argumentSnapshot), collection: collection("arguments", argumentSnapshot),
            collections: argumentSnapshot.collections, issues: [], onOpen: () => {},
        })))).toContain("Sprawl WARN not found");
    });

    it("draws at most twelve neighbours and counts the rest", () => {
        const html = render(h(RelationshipsCard, {
            entry: entry("crew", "Sailor 01"), collection: collection("crew"), collections: collectionSnapshot.collections, issues: [], onOpen: () => {},
        }));

        expect(GRAPH_LIMIT).toBe(12);
        expect(html.match(/<line /g)).toHaveLength(12);
        expect(html.match(/<button type="button" class="relation-graph__pill"/g)).toHaveLength(12);
        expect(text(html)).toContain("+2 more");
        expect(text(html)).toContain("crewmate → Sailor 15");
    });

    it("hides the relationships when the entry references nothing and nothing references it", () => {
        expect(render(h(RelationshipsCard, {
            entry: entry("characters", "Élodie Brune"), collection: collection("characters"), collections: collectionSnapshot.collections, issues: [], onOpen: () => {},
        }))).toBe("");
        expect(text(screen("world"))).not.toContain("Relationships");
    });

    it("places the neighbours evenly on an ellipse, starting at the top", () => {
        expect(ellipsePositions(4)).toEqual([{ x: 50, y: 10 }, { x: 90, y: 50 }, { x: 50, y: 90 }, { x: 10, y: 50 }]);
        expect(ellipsePositions(1)).toEqual([{ x: 50, y: 10 }]);
        expect(ellipsePositions(0)).toEqual([]);
    });

    it("lists the sheet's sections with their words, flags an empty one and renders the text", () => {
        const html = render(h(SheetCard, { entry: entry("characters", "Mara Voss") }));
        const page = text(html);

        expect(page).toContain("Sheet");
        expect(page).toContain("Appearance 6 words");
        expect(page).toContain("Backstory 5 words");
        expect(html).toMatch(/Arc<\/span><span class="chip chip--regular chip--warning">empty<\/span>/);
        expect(html).toContain("<strong>hair</strong>");
        expect(html).toContain("class=\"markdown reading-text\"");
        expect(html).not.toContain(">Mara Voss</h");
        expect(render(h(SheetCard, { entry: entry("characters", "Élodie Brune") }))).toBe("");
    });

    it("finds an entry by name across collections, preferring the given folder", () => {
        expect(findEntry(" density ", argumentSnapshot.collections)?.collection.folder).toBe("concepts");
        expect(findEntry("Nobody", argumentSnapshot.collections)).toBeUndefined();
        expect(entryLink("mara voss", collectionSnapshot.collections)).toEqual({ href: "#/collection/characters/mara-voss", icon: "characters" });
        expect(entryLink("Lighthouse", collectionSnapshot.collections)).toEqual({ href: "#/collection/world/lighthouse", icon: "locations" });
        expect(entryLink("Émile Dorn", collectionSnapshot.collections)).toEqual({ href: "#/collection/crew/emile-dorn", icon: undefined });
    });
});

describe("dashboard collection links elsewhere", () => {
    it("links the Manuscript's frontmatter chips to the entries they name", () => {
        const html = render(h(ChapterCard, { chapter: manuscriptSnapshot.chapters[2], chapters: manuscriptSnapshot.chapters, collections: manuscriptSnapshot.collections, issues: [] }));
        const links = [...html.matchAll(/<a class="chip chip--regular chip--link" href="([^"]*)">/g)].map((match) => match[1]);

        expect(links).toEqual(["#/collection/characters/mara-voss", "#/collection/characters/mara-voss", "#/collection/characters/tobias-wren", "#/collection/world/harbour"]);
        expect(collectionLink("Harbour", manuscriptSnapshot.collections)).toEqual({ href: "#/collection/world/harbour", icon: "locations" });
    });

    it("links the Outline's characters and location to their entries", () => {
        const snapshot = { ...planningSnapshot, collections: collectionSnapshot.collections };
        const rows = outlineRows([{ ...planningSnapshot.outline[0], characters: ["Mara Voss", "Old Ferro"], location: "Harbour" }]);
        const html = render(h(ChapterDetail, { row: rows[0], chapters: snapshot.chapters, issues: [], collections: snapshot.collections }));
        const unlinked = render(h(ChapterDetail, { row: outlineRows([{ ...planningSnapshot.outline[0], location: "Nowhere" }])[0], chapters: snapshot.chapters, issues: [] }));

        expect(html).toContain("<a class=\"chip chip--regular chip--link\" href=\"#/collection/characters/mara-voss\">");
        expect(html).toContain("<a class=\"chip chip--regular chip--link\" href=\"#/collection/world/harbour\">");
        expect(text(html)).toContain("Old Ferro");
        expect(html).not.toContain("href=\"#/collection/characters/old-ferro\"");
        expect(unlinked).not.toContain("chip--link");
        expect(text(unlinked)).toContain("Nowhere");
    });
});

describe("dashboard collection in other languages", () => {
    it("renders in Italian", () => {
        const page = text(screen("characters", { language: "it" }));

        expect(page).toContain("Personaggi");
        expect(page).toContain("characters/ · 4 voci");
        expect(page).toContain("Capitoli 1 → 6");
        expect(page).toContain("6 cap.");
        expect(page).toContain("Più presenti");
        expect(page).toContain("Compare in");
        expect(page).toContain("6 su 6 capitoli");
        expect(page).toContain("Relazioni");
        expect(page).toContain("Scheda");
        expect(page).toContain("vuota");
        expect(screen("characters", { language: "it" })).toContain("aria-label=\"Compare nei capitoli 1–4 e 6\"");
        expect(text(screen("objects", { language: "it" }))).toContain("Ancora niente qui.");
    });

    it("renders in Arabic", () => {
        const html = screen("characters", { language: "ar" });
        const page = text(html);

        expect(page).toContain("الشخصيات");
        expect(page).toContain("العلاقات");
        expect(page).toContain("يظهر في");
        expect(page).toContain("البطاقة");
        expect(html).toContain("aria-label=\"علاقات Mara Voss\" dir=\"ltr\"");
        expect(page).not.toContain("Relationships");
        expect(page).not.toContain("Appears in");
        expect(page).not.toContain("entries");
    });
});
