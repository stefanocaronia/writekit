import type { PlanningDocument, ProjectSnapshot, SnapshotOutlineChapter } from "../../src/snapshot/index";

const GENERATED_AT = "2026-12-04T14:32:00";

function chapter(number: number, title: string, words: number, draft?: number) {
    const slug = title.toLowerCase().replace(/\s+/g, "-");
    const path = `manuscript/${String(number).padStart(2, "0")}-${slug}.md`;
    const base = { number, title, path, words, anchor: `chapter-${number}`, frontmatter: { chapter: number, title }, issues: 0 };
    return draft === undefined ? base : { ...base, draft };
}

const chapters = [
    chapter(1, "The Harbour", 3400, 3),
    chapter(2, "Salt and Rope", 4100, 3),
    chapter(3, "Low Tide", 2900, 2),
    chapter(4, "The Ferryman", 6120, 2),
    chapter(5, "Ashes at Dawn", 880),
];

const issues: ProjectSnapshot["check"]["issues"] = [
    { level: "warning", code: "references.missing", area: "references", file: "manuscript/03-low-tide.md", message: "manuscript/03-low-tide.md: pov \"Tobias\" not found in characters/" },
    { level: "error", code: "structure.file.missing", area: "structure", file: "backcover.md", message: "Missing required file: backcover.md" },
    { level: "warning", code: "drafts.missing", area: "drafts", file: "manuscript/05-ashes-at-dawn.md", message: "manuscript/05-ashes-at-dawn.md: missing draft while draft tracking is enabled in other chapters" },
    { level: "error", code: "syntax.yaml.invalid", area: "syntax", file: "style.yaml", line: 4, message: "style.yaml (line 4): invalid YAML — bad indentation" },
    { level: "warning", code: "structure.naming.manuscript", area: "structure", file: "manuscript/chapter.md", message: "manuscript/chapter.md: doesn't follow naming convention NN-slug.md" },
];

/** A novel in progress: five chapters, drafts, an outline, two collections, problems, builds and changes. */
export const novelSnapshot: ProjectSnapshot = {
    generatedAt: GENERATED_AT,
    writekitVersion: "1.0.9",
    project: {
        title: "The Salt Road",
        subtitle: "A sample voyage",
        authors: ["Sample Author", "Second Writer"],
        type: "novel",
        typeLabel: "Novel",
        language: "en",
        theme: "default",
        printPreset: "a5",
    },
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "manuscript", kind: "manuscript", label: "Manuscript", icon: "manuscript", count: 5 },
        { id: "outline", kind: "outline", label: "Outline", icon: "outline", count: 8 },
        { id: "timeline", kind: "timeline", label: "Timeline", icon: "timeline", count: 2 },
        { id: "characters", kind: "collection", label: "Characters", icon: "characters", folder: "characters", count: 2 },
        { id: "world", kind: "collection", label: "Locations", icon: "locations", folder: "world", count: 1 },
        { id: "notes", kind: "notes", label: "Notes", icon: "notes", count: 0 },
        { id: "problems", kind: "problems", label: "Problems", icon: "problems", count: issues.length },
        { id: "statistics", kind: "statistics", label: "Statistics", icon: "statistics" },
        { id: "builds", kind: "builds", label: "Builds", icon: "builds", count: 2 },
    ],
    documents: [],
    chapters,
    outline: Array.from({ length: 8 }, (_, index) => ({
        chapter: index + 1,
        title: `Outline ${index + 1}`,
        characters: [],
        path: `outline/chapters/${String(index + 1).padStart(2, "0")}.md`,
        words: 50,
        body: "",
        written: index < 5,
    })),
    collections: [
        {
            folder: "characters",
            label: "Characters",
            icon: "characters",
            keyField: "name",
            entries: [
                {
                    path: "characters/mara-voss.md", key: "Mara Voss", data: { name: "Mara Voss" }, body: "", words: 120, sections: [], references: [],
                    appearsIn: [
                        { path: "manuscript/01-the-harbour.md", chapter: 1, field: "pov" },
                        { path: "manuscript/02-salt-and-rope.md", chapter: 2, field: "pov" },
                        { path: "outline/chapters/02.md", chapter: 2, field: "characters" },
                        { path: "manuscript/04-the-ferryman.md", chapter: 4, field: "pov" },
                    ],
                },
                {
                    path: "characters/tobias-wren.md", key: "Tobias Wren", data: { name: "Tobias Wren" }, body: "", words: 80, sections: [], references: [],
                    appearsIn: [{ path: "manuscript/03-low-tide.md", chapter: 3, field: "pov" }],
                },
            ],
        },
        {
            folder: "world",
            label: "Locations",
            icon: "locations",
            keyField: "name",
            entries: [{ path: "world/harbour.md", key: "Harbour", data: {}, body: "", words: 40, sections: [], references: [], appearsIn: [] }],
        },
    ],
    timeline: [
        { date: "1840", description: "The ship sails", chapter: "1", position: 1, chapterNumber: 1 },
        { date: "1841", description: "The storm", chapter: "2", position: 2, chapterNumber: 2 },
    ],
    notes: [],
    reference: [],
    book: null,
    translations: [],
    translationOf: null,
    stats: {
        title: "The Salt Road",
        authors: ["Sample Author", "Second Writer"],
        type: "novel",
        language: "en",
        chapters: chapters.map(({ frontmatter, issues: chapterIssues, ...stats }) => stats),
        totalWords: 17400,
        readingMinutes: 70,
        averageWords: 3480,
        variation: 46,
        balance: "uneven",
        drafts: { tracked: 4, total: 5, latest: 3, average: 2.5, distribution: { "2": 2, "3": 2 } },
        folders: { characters: 2, world: 1 },
        contributors: 1,
        frequentWords: [],
    },
    check: { errors: 2, warnings: 3, issues },
    builds: [
        { format: "html", path: "build/salt-road.html", builtAt: "2026-12-04T10:05:00", sizeBytes: 1000, chaptersBehind: 0, stale: false },
        { format: "epub", path: "build/salt-road.epub", builtAt: "2026-12-03T09:00:00", sizeBytes: 2000, chaptersBehind: 2, stale: true },
        { format: "pdf", path: "build/salt-road.pdf", builtAt: "2026-11-20T09:00:00", sizeBytes: 3000, chaptersBehind: 0, stale: true },
    ],
    changes: {
        comparedWith: "2026-12-03T09:00:00",
        added: [{ filename: "05-ashes-at-dawn.md", title: "Ashes at Dawn" }],
        removed: [{ filename: "06-the-wreck.md", title: "The Wreck" }],
        updated: [
            { filename: "04-the-ferryman.md", title: "The Ferryman", wordsChange: { from: 5708, to: 6120, delta: 412 } },
            { filename: "02-salt-and-rope.md", title: "Salt and Rope", wordsChange: { from: 4196, to: 4100, delta: -96 } },
        ],
    },
};

/** A project that could not be read: no statistics, nothing in any list, no title, no authors, no language. */
export const emptySnapshot: ProjectSnapshot = {
    generatedAt: GENERATED_AT,
    writekitVersion: "1.0.9",
    project: { title: "", authors: [], type: "mystery", typeLabel: "Novel", language: "", theme: "default", printPreset: null },
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "manuscript", kind: "manuscript", label: "Manuscript", icon: "manuscript", count: 0 },
        { id: "problems", kind: "problems", label: "Problems", icon: "problems", count: 0 },
        { id: "statistics", kind: "statistics", label: "Statistics", icon: "statistics" },
        { id: "builds", kind: "builds", label: "Builds", icon: "builds", count: 0 },
    ],
    documents: [],
    chapters: [],
    outline: [],
    collections: [],
    timeline: [],
    notes: [],
    reference: [],
    book: null,
    translations: [],
    translationOf: null,
    stats: null,
    check: { errors: 0, warnings: 0, issues: [] },
    builds: [],
    changes: null,
};

function planningDocument(path: string, state: PlanningDocument["state"], extra: Partial<PlanningDocument> = {}): PlanningDocument {
    const file = path.split("/").pop() ?? path;
    const name = file.replace(/\.[^.]+$/, "");
    const format = path.endsWith(".yaml") ? "yaml" : "markdown";
    const modifiedAt = state === "missing" ? null : "2026-12-02T09:00:00";
    return { path, name: name.charAt(0).toUpperCase() + name.slice(1), format, state, words: 0, modifiedAt, data: {}, body: "", ...extra };
}

function outlineChapter(chapter: number, title: string, written: boolean, extra: Partial<SnapshotOutlineChapter> = {}): SnapshotOutlineChapter {
    const path = `outline/chapters/${String(chapter).padStart(2, "0")}.md`;
    return { chapter, title, characters: [], path, words: 20, body: "", written, ...extra };
}

const planningChapters = [
    { ...chapter(1, "The Harbour", 3400, 2), pov: "Mara Voss" },
    { ...chapter(2, "Salt and Rope", 4100), pov: "Tobias Wren" },
    chapter(3, "Low Tide", 2900, 1),
];

const planningIssues: ProjectSnapshot["check"]["issues"] = [
    { level: "error", code: "structure.file.missing", area: "structure", file: "backcover.md", message: "Missing required file: backcover.md" },
    { level: "error", code: "syntax.yaml.invalid", area: "syntax", file: "bibliography.yaml", line: 2, message: "bibliography.yaml (line 2): invalid YAML — unexpected end of the stream" },
    {
        level: "warning", code: "timeline.order", area: "timeline", file: "timeline.yaml", entry: 3,
        message: "timeline.yaml: event 3 (\"Tobias writes home\") points back to chapter 2 after chapter 3 — timeline chronology diverges from chapter order",
    },
    { level: "warning", code: "timeline.chapter.missing", area: "timeline", file: "timeline.yaml", entry: 6, message: "timeline.yaml: event 6 refers to missing chapter 9" },
    { level: "warning", code: "references.missing", area: "references", file: "outline/chapters/04.md", message: "outline/chapters/04.md: location \"Lighthouse\" not found in world/" },
];

/** A novel being planned: documents in every state, acts, a style sheet, an outline ahead of the manuscript, a timeline with problems. */
export const planningSnapshot: ProjectSnapshot = {
    ...emptySnapshot,
    project: { title: "The Salt Road", authors: ["Sample Author"], type: "novel", typeLabel: "Novel", language: "en", theme: "default", printPreset: "a5" },
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "plan", kind: "plan", label: "Plan", icon: "plan", count: 7 },
        { id: "manuscript", kind: "manuscript", label: "Manuscript", icon: "manuscript", count: 3 },
        { id: "outline", kind: "outline", label: "Outline", icon: "outline", count: 5 },
        { id: "timeline", kind: "timeline", label: "Timeline", icon: "timeline", count: 6 },
        { id: "problems", kind: "problems", label: "Problems", icon: "problems", count: planningIssues.length },
    ],
    documents: [
        planningDocument("style.yaml", "ok", {
            data: { tone: "Spare and salty", tense: "past", rules: ["No adverbs", "Short scenes"], voice: { person: "third", distance: "close" }, dialect: true },
        }),
        planningDocument("timeline.yaml", "ok", { data: { events: [] } }),
        planningDocument("synopsis.md", "ok", {
            words: 31,
            body: "# Synopsis\n\nMara Voss comes back to **Saltmere** after ten years, looking for her _brother_.\n\n## Threads\n\n- The lost ship\n- The ferryman's debt\n\n> Nobody leaves the harbour twice.",
        }),
        planningDocument("backcover.md", "missing"),
        planningDocument("outline/plot.md", "ok", {
            words: 12,
            data: {
                acts: [
                    { name: "Return", summary: "Mara lands in Saltmere." },
                    { name: "Storm", summary: "The town turns on her." },
                    { name: "Wreck", summary: "The ship is found." },
                ],
            },
            body: "The plot turns on what the tide gives back.",
        }),
        planningDocument("outline/themes.md", "sample", { words: 9, body: "Write here the themes of your story." }),
        planningDocument("bibliography.yaml", "invalid", { modifiedAt: "2026-12-01T09:00:00" }),
    ],
    chapters: planningChapters,
    outline: [
        outlineChapter(1, "The Harbour", true, {
            pov: "Mara Voss", characters: ["Mara Voss", "Tobias Wren", "Old Ferro", "Ines Salt"], location: "Saltmere",
            body: "Mara lands at **dawn** and finds the harbour empty.",
        }),
        outlineChapter(2, "Salt and Rope", true, { pov: "Mara Voss", characters: ["Tobias Wren"], location: "The docks" }),
        outlineChapter(3, "Low Tide", true, { location: "The flats" }),
        outlineChapter(4, "The Lighthouse", false, { pov: "Tobias Wren", location: "Lighthouse", body: "Tobias climbs the tower." }),
        outlineChapter(5, "", false),
    ],
    timeline: [
        { date: "2 March 1847", description: "Mara lands in Saltmere", chapter: "1", position: 1, chapterNumber: 1 },
        { date: "5 March 1847", description: "The storm breaks", chapter: "3", position: 2, chapterNumber: 3 },
        { date: "9 March 1847", description: "Tobias writes home", chapter: "2", position: 3, chapterNumber: 2 },
        { date: "1 April 1847", description: "The lighthouse goes dark", chapter: "4", position: 4, chapterNumber: 4 },
        { date: "", description: "A wedding in the square", chapter: "", position: 5, chapterNumber: null },
        { date: "2 May 1847", description: "The wreck is found", chapter: "9", position: 6, chapterNumber: 9 },
    ],
    check: { errors: 2, warnings: 3, issues: planningIssues },
};

/** An essay: a thesis and a style sheet, no timeline and no chapter outline. */
export const essaySnapshot: ProjectSnapshot = {
    ...emptySnapshot,
    project: { title: "On Tides", authors: ["Sample Author"], type: "essay", typeLabel: "Essay", language: "en", theme: "default", printPreset: "a5" },
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "plan", kind: "plan", label: "Plan", icon: "plan", count: 4 },
        { id: "manuscript", kind: "manuscript", label: "Manuscript", icon: "manuscript", count: 0 },
        { id: "problems", kind: "problems", label: "Problems", icon: "problems", count: 0 },
    ],
    documents: [
        planningDocument("style.yaml", "ok", { data: {} }),
        planningDocument("synopsis.md", "sample", { words: 6, body: "Summarise the essay in a page." }),
        planningDocument("thesis.md", "ok", { words: 8, body: "Tides are the oldest clock we have." }),
        planningDocument("backcover.md", "ok", { words: 0, body: "" }),
    ],
};

type SnapshotChapter = ProjectSnapshot["chapters"][number];

function manuscriptFile(index: number, fields: Partial<SnapshotChapter> & Pick<SnapshotChapter, "path" | "title" | "words">): SnapshotChapter {
    return { number: 0, frontmatter: {}, issues: 0, anchor: `chapter-${index}`, ...fields };
}

const manuscriptIssues: ProjectSnapshot["check"]["issues"] = [
    { level: "warning", code: "references.missing", area: "references", file: "manuscript/part-01/02-rope.md", message: "manuscript/part-01/02-rope.md: location \"Pier\" not found in world/" },
    { level: "error", code: "frontmatter.field.missing", area: "frontmatter", file: "manuscript/part-01/02-rope.md", message: "manuscript/part-01/02-rope.md: missing required field title" },
    { level: "error", code: "structure.file.missing", area: "structure", file: "backcover.md", message: "Missing required file: backcover.md" },
];

/** A manuscript in two parts with front and back matter, a chapter outside the parts, drafts, issues, an outline and every build. */
export const manuscriptSnapshot: ProjectSnapshot = {
    ...novelSnapshot,
    chapters: [
        manuscriptFile(1, { path: "manuscript/dedication.md", title: "", words: 12, sectionKind: "dedication" }),
        manuscriptFile(2, { path: "manuscript/prologue.md", title: "The Night Before", words: 600, sectionKind: "prologue", frontmatter: { title: "The Night Before" } }),
        manuscriptFile(3, {
            number: 1, path: "manuscript/part-01/01-arrival.md", title: "Arrival", words: 3000, draft: 2, pov: "Mara Voss", part: "The Harbour", partNumber: 1,
            frontmatter: { title: "Arrival", pov: "Mara Voss", characters: ["mara voss", "Tobias Wren", "Nobody"], location: "Harbour", draft: 2 },
        }),
        manuscriptFile(4, {
            number: 2, path: "manuscript/part-01/02-rope.md", title: "Rope", words: 3200, draft: 2, part: "The Harbour", partNumber: 1, issues: 2,
            frontmatter: { draft: 2 },
        }),
        manuscriptFile(5, {
            number: 3, path: "manuscript/part-02/03-storm.md", title: "Storm", words: 9000, draft: 1, pov: "Mara Voss", part: "The Storm", partNumber: 2,
            frontmatter: { title: "Storm", pov: "Mara Voss", draft: 1 },
        }),
        manuscriptFile(6, { number: 4, path: "manuscript/part-02/04-calm.md", title: "Calm", words: 1000, part: "The Storm", partNumber: 2, frontmatter: { title: "Calm" } }),
        manuscriptFile(7, { number: 5, path: "manuscript/05-loose.md", title: "Loose", words: 4000, draft: 2, frontmatter: { title: "Loose" } }),
        manuscriptFile(8, { path: "manuscript/epilogue.md", title: "", words: 400, sectionKind: "epilogue" }),
    ],
    outline: [
        {
            chapter: 1, title: "Arrival", characters: [], path: "outline/chapters/01.md", words: 10, written: true, pov: "Mara Voss",
            body: "# Chapter 1 — Arrival\n\nMara **arrives** at the harbour.",
        },
        { chapter: 3, title: "Storm", characters: [], path: "outline/chapters/03.md", words: 4, written: true, pov: "Tobias Wren", body: "The storm breaks." },
    ],
    check: { errors: 2, warnings: 1, issues: manuscriptIssues },
    builds: [
        { format: "docx", path: "build/salt-road.docx", builtAt: "2026-12-04T10:05:00", sizeBytes: 2_500_000, chaptersBehind: 0, stale: false },
        { format: "epub", path: "build/salt-road.epub", builtAt: "2026-12-03T09:00:00", sizeBytes: 840_000, chaptersBehind: 2, stale: true },
        { format: "html", path: "build/salt road.html", builtAt: "2026-12-03T09:00:00", sizeBytes: 120_000, chaptersBehind: 2, stale: true },
        { format: "pdf", path: "build/salt-road.pdf", builtAt: "2026-11-20T09:00:00", sizeBytes: 3_000_000, chaptersBehind: 0, stale: true },
    ],
};

type Collection = ProjectSnapshot["collections"][number];
type CollectionEntry = Collection["entries"][number];
type Reference = CollectionEntry["references"][number];

function entry(path: string, key: string, fields: Partial<CollectionEntry> = {}): CollectionEntry {
    return { path, key, data: {}, body: "", words: 0, sections: [], references: [], appearsIn: [], ...fields };
}

function relationship(target: string, resolved: boolean, kind?: string): Reference {
    const reference: Reference = { field: "relationships", label: "relationship target", target, resolved };
    return kind === undefined ? reference : { ...reference, kind };
}

function inManuscript(number: number, field = "pov"): CollectionEntry["appearsIn"][number] {
    const slug = collectionChapters[number - 1].path;
    return { path: slug, chapter: number, field };
}

const collectionChapters = [
    chapter(1, "The Harbour", 3400, 2),
    chapter(2, "Salt and Rope", 4100, 2),
    chapter(3, "Low Tide", 2900, 1),
    chapter(4, "The Ferryman", 6120, 1),
    chapter(5, "Ashes at Dawn", 880, 1),
    chapter(6, "The Wreck", 2000, 1),
];

const sailorNames = Array.from({ length: 28 }, (_, index) => `Sailor ${String(index + 1).padStart(2, "0")}`);

/** A novel's collections: people with roles, relationships both ways and an unresolved one, places, a crowd of 30 and an empty folder. */
export const collectionSnapshot: ProjectSnapshot = {
    ...emptySnapshot,
    project: { title: "The Salt Road", authors: ["Sample Author"], type: "novel", typeLabel: "Novel", language: "en", theme: "default", printPreset: "a5" },
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "manuscript", kind: "manuscript", label: "Manuscript", icon: "manuscript", count: 6 },
        { id: "outline", kind: "outline", label: "Outline", icon: "outline", count: 2 },
        { id: "characters", kind: "collection", label: "Characters", icon: "characters", folder: "characters", count: 4 },
        { id: "world", kind: "collection", label: "Locations", icon: "locations", folder: "world", count: 2 },
        { id: "crew", kind: "collection", label: "Crew", icon: null, folder: "crew", count: 30 },
        { id: "objects", kind: "collection", label: "Objects", icon: "collection", folder: "objects", count: 0 },
    ],
    chapters: [
        { number: 0, title: "Before", path: "manuscript/prologue.md", words: 300, anchor: "chapter-0", frontmatter: { title: "Before" }, issues: 0, sectionKind: "prologue" },
        ...collectionChapters,
    ],
    outline: [
        outlineChapter(2, "Salt and Rope", true, { characters: ["Tobias Wren", "Mara Voss"] }),
        outlineChapter(7, "The Lighthouse", false, { pov: "Mara Voss" }),
    ],
    collections: [
        {
            folder: "characters",
            label: "Characters",
            icon: "characters",
            keyField: "name",
            entries: [
                entry("characters/agnes-voss.md", "Agnes Voss", {
                    data: { name: "Agnes Voss", role: "Mara's mother" },
                    appearsIn: [inManuscript(1, "characters")],
                }),
                entry("characters/elodie-brune.md", "Élodie Brune", { data: { name: "Élodie Brune", role: "smuggler" } }),
                entry("characters/mara-voss.md", "Mara Voss", {
                    data: {
                        name: "Mara Voss",
                        age: 27,
                        biography: "Born in Saltmere, raised by the keeper of the light",
                        role: "protagonist",
                        aliases: ["the keeper's girl"],
                        relationships: [{ character: "Tobias Wren", type: "ally" }, "Agnes Voss", { character: "Ghost", type: "rival" }],
                    },
                    body: "# Mara Voss\n\n## Appearance\n\nTall, with salt in her **hair**.\n\n## Backstory\n\nShe left Saltmere at seventeen.\n\n## Arc\n",
                    words: 14,
                    sections: [{ heading: "Appearance", words: 6 }, { heading: "Backstory", words: 5 }, { heading: "Arc", words: 0 }],
                    references: [relationship("Tobias Wren", true, "ally"), relationship("Agnes Voss", true), relationship("Ghost", false, "rival")],
                    appearsIn: [
                        inManuscript(1),
                        inManuscript(2),
                        inManuscript(2, "characters"),
                        inManuscript(3),
                        inManuscript(4),
                        inManuscript(6),
                        { path: "outline/chapters/02.md", chapter: 2, field: "characters" },
                        { path: "outline/chapters/07.md", chapter: 7, field: "pov" },
                    ],
                }),
                entry("characters/tobias-wren.md", "Tobias Wren", {
                    data: { name: "Tobias Wren", role: "ally", relationships: [{ character: "mara voss", type: "friend" }] },
                    references: [relationship("mara voss", true, "friend")],
                    appearsIn: [inManuscript(2), inManuscript(4), { path: "outline/chapters/02.md", chapter: 2, field: "characters" }],
                }),
            ],
        },
        {
            folder: "world",
            label: "Locations",
            icon: "locations",
            keyField: "name",
            entries: [
                entry("world/lighthouse.md", "Lighthouse", { data: { name: "Lighthouse", type: "building" } }),
                entry("world/harbour.md", "Harbour", { data: { name: "Harbour", type: "town", population: 300 }, appearsIn: [inManuscript(1, "location")] }),
            ],
        },
        {
            folder: "crew",
            label: "Crew",
            icon: null,
            keyField: "name",
            entries: [
                ...sailorNames.map((name, index) => entry(`crew/sailor-${String(index + 1).padStart(2, "0")}.md`, name, {
                    data: { name, duty: index % 2 === 0 ? "deckhand" : "cook" },
                    references: index === 0
                        ? sailorNames.slice(1, 15).map((target) => ({ field: "crewmates", label: "crewmate", target, resolved: true }))
                        : [],
                    appearsIn: index < 3 ? [inManuscript(index + 1, "characters")] : [],
                })),
                entry("crew/emile-dorn.md", "Émile Dorn", { data: { name: "Émile Dorn", duty: "bosun" }, appearsIn: [inManuscript(5, "characters"), inManuscript(6, "characters")] }),
                entry("crew/zoe-fisher.md", "Zoe Fisher", { data: { name: "Zoe Fisher", duty: "Cook's mate" } }),
            ],
        },
        { folder: "objects", label: "Objects", icon: "collection", keyField: "name", entries: [] },
    ],
    check: {
        errors: 0,
        warnings: 1,
        issues: [
            {
                level: "warning", code: "references.missing", area: "references", file: "characters/mara-voss.md",
                message: "characters/mara-voss.md: relationship target \"Ghost\" not found in characters/",
            },
        ],
    },
};

/** An essay's arguments and concepts that reference each other, one name missing, and contributors without a key field. */
export const argumentSnapshot: ProjectSnapshot = {
    ...essaySnapshot,
    navigation: [
        { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
        { id: "arguments", kind: "collection", label: "Arguments", icon: "arguments", folder: "arguments", count: 2 },
        { id: "concepts", kind: "collection", label: "Concepts", icon: "concepts", folder: "concepts", count: 1 },
        { id: "contributors", kind: "collection", label: "Contributors", icon: "character", folder: "contributors", count: 1 },
    ],
    collections: [
        {
            folder: "arguments",
            label: "Arguments",
            icon: "arguments",
            keyField: "title",
            entries: [
                entry("arguments/cities-grow.md", "Cities grow", {
                    data: { title: "Cities grow", claim: "Density follows trade", related: ["Density", "Sprawl"] },
                    body: "Cities grow where roads meet.",
                    words: 5,
                    references: [
                        { field: "related", label: "related reference", target: "Density", resolved: true },
                        { field: "related", label: "related reference", target: "Sprawl", resolved: false },
                    ],
                }),
                entry("arguments/ports-decline.md", "Ports decline", { data: { title: "Ports decline" } }),
            ],
        },
        {
            folder: "concepts",
            label: "Concepts",
            icon: "concepts",
            keyField: "term",
            entries: [
                entry("concepts/density.md", "Density", {
                    data: { term: "Density", related: ["Cities grow"] },
                    references: [{ field: "related", label: "related reference", target: "Cities grow", resolved: true }],
                }),
            ],
        },
        {
            folder: "contributors",
            label: "Contributors",
            icon: "character",
            keyField: null,
            entries: [entry("contributors/jane.md", "jane", { data: { name: "Jane Doe", roles: ["editor"] } })],
        },
    ],
    check: {
        errors: 0,
        warnings: 1,
        issues: [
            {
                level: "warning", code: "references.missing", area: "references", file: "arguments/cities-grow.md",
                message: "arguments/cities-grow.md: related reference \"Sprawl\" not found in concepts/ or arguments/",
            },
        ],
    },
};

/** A manuscript in parts whose statistics count it: drafts with a chapter untracked, the most used words, folders and contributors. */
export const statisticsSnapshot: ProjectSnapshot = {
    ...manuscriptSnapshot,
    stats: {
        ...(novelSnapshot.stats as NonNullable<ProjectSnapshot["stats"]>),
        chapters: manuscriptSnapshot.chapters.map(({ frontmatter, issues: chapterIssues, anchor, pov, partNumber, ...stats }) => stats),
        totalWords: 21212,
        readingMinutes: 85,
        averageWords: 4040,
        variation: 72,
        balance: "very-uneven",
        drafts: { tracked: 4, total: 5, latest: 2, average: 1.8, distribution: { "1": 1, "2": 3 } },
        folders: { characters: 2, world: 1, notes: 3, research: 4, drafts: 0 },
        contributors: 2,
        frequentWords: [
            { word: "harbour", count: 40 },
            { word: "salt", count: 30 },
            { word: "rope", count: 20 },
            { word: "tide", count: 10 },
            { word: "storm", count: 5 },
        ],
    },
};

/** Builds and the formats config.yaml asks for: three built, one never built. */
export const buildsSnapshot: ProjectSnapshot = {
    ...manuscriptSnapshot,
    book: {
        config: { title: "The Salt Road" },
        cover: null,
        typography: null,
        theme: { name: "default", source: "builtin" },
        printPreset: null,
        buildFormats: ["html", "epub", "pdf", "markdown"],
        plugins: [],
    },
};

type SnapshotNote = ProjectSnapshot["notes"][number];

function note(file: string, title: string, modifiedAt: string, fields: Partial<SnapshotNote> = {}): SnapshotNote {
    return { path: `notes/${file}`, title, words: 30, frontmatter: {}, body: "", modifiedAt, ...fields };
}

/** Ten notes edited at different moments, one with frontmatter and a heading repeating its title, and two reference files. */
export const notesSnapshot: ProjectSnapshot = {
    ...novelSnapshot,
    navigation: novelSnapshot.navigation.map((item) => (item.kind === "notes" ? { ...item, count: 10 } : item)),
    notes: [
        note("old-map.md", "Old map", "2026-11-01T09:00:00"),
        note("ferry-times.md", "Ferry times", "2026-12-04T09:00:00", {
            words: 42,
            frontmatter: { source: "Harbour office", tags: ["ferry", "schedule"] },
            body: "# Ferry times\n\nThe first ferry leaves at **six**.\n\n- Monday\n- Thursday",
        }),
        note("cafe-scene.md", "Café scene", "2026-12-03T09:00:00", { body: "Mara waits in the cafe." }),
        note("names.md", "Names", "2026-12-02T09:00:00"),
        note("weather.md", "Weather", "2026-12-01T09:00:00"),
        note("songs.md", "Songs", "2026-11-30T09:00:00"),
        note("boats.md", "Boats", "2026-11-29T09:00:00"),
        note("food.md", "Food", "2026-11-28T09:00:00"),
        note("letters.md", "Letters", "2026-11-27T09:00:00"),
        note("empty.md", "Empty", "2026-11-26T09:00:00", { words: 0 }),
    ],
    reference: [
        { path: "reference/harbour-plan.pdf", name: "harbour-plan.pdf", sizeBytes: 2_400_000, modifiedAt: "2026-11-15T09:00:00" },
        { path: "reference/tides.csv", name: "tides.csv", sizeBytes: 12_000, modifiedAt: "2026-12-04T08:00:00" },
    ],
};

type SnapshotBook = NonNullable<ProjectSnapshot["book"]>;

/** A book set up in full: a cover, typography, a preset with overrides, options, and extensions from the project and from npm. */
export const bookSnapshot: ProjectSnapshot = {
    ...novelSnapshot,
    navigation: [
        novelSnapshot.navigation[0],
        { id: "book", kind: "book", label: "Book", icon: "novel" },
        ...novelSnapshot.navigation.slice(1),
    ],
    book: {
        config: {
            title: "The Salt Road",
            subtitle: "A sample voyage",
            author: ["Sample Author", "Second Writer"],
            type: "novel",
            language: "en",
            isbn: "978-0-00-000000-0",
            cover: "assets/cover art.jpg",
            build_formats: ["html", "epub", "pdf"],
            theme: "harbour",
            print_preset: "a5",
            layout: { margin_inner: "22mm", drop_caps: true },
            type_options: { scene_break: "* * *" },
            format_options: { epub: { toc_depth: 2 } },
            dashboard: { language: "it" },
        },
        cover: "assets/cover art.jpg",
        typography: { font_family: "Libertinus Serif", font_size: "11pt", line_height: 1.4 },
        theme: { name: "harbour", source: "project" },
        printPreset: { name: "a5", source: "builtin", settings: { page_size: "A5", margin_top: "20mm", running_heads: true } },
        buildFormats: ["html", "epub", "pdf"],
        plugins: [
            { kind: "type", name: "novel", source: "builtin", active: true },
            { kind: "type", name: "essay", source: "builtin", active: false },
            { kind: "type", name: "paper", source: "builtin", active: false },
            { kind: "format", name: "html", source: "builtin", active: true },
            { kind: "format", name: "epub", source: "builtin", active: true },
            { kind: "format", name: "pdf", source: "builtin", active: true },
            { kind: "format", name: "markdown", source: "builtin", active: false },
            { kind: "format", name: "kindle-kit", source: "package", active: false },
            { kind: "preset", name: "a5", source: "builtin", active: true },
            { kind: "preset", name: "pocket-press", source: "project", active: false },
            { kind: "theme", name: "default", source: "builtin", active: false },
            { kind: "theme", name: "harbour", source: "project", active: true },
        ],
    },
};

const bareBook: SnapshotBook = {
    config: { title: "The Salt Road" },
    cover: null,
    typography: null,
    theme: { name: "default", source: "builtin" },
    printPreset: { name: "a5", source: "builtin", settings: { page_size: "A5" } },
    buildFormats: ["html"],
    plugins: [
        { kind: "type", name: "novel", source: "builtin", active: true },
        { kind: "format", name: "html", source: "builtin", active: true },
        { kind: "theme", name: "default", source: "builtin", active: true },
    ],
};

/** The same book with only what `wk init` writes: no cover, no layout overrides, no options, nothing from a project folder or npm. */
export const bareBookSnapshot: ProjectSnapshot = { ...bookSnapshot, book: bareBook };

/** config.yaml cannot be read: the book's details are null. */
export const unreadableBookSnapshot: ProjectSnapshot = { ...bookSnapshot, book: null };

type SnapshotTranslation = ProjectSnapshot["translations"][number];

function translationFile(number: number, title: string, status: SnapshotTranslation["items"][number]["status"]) {
    return { path: `manuscript/${String(number).padStart(2, "0")}-${title.toLowerCase().replace(/\s+/g, "-")}.md`, status, title };
}

/** Italian: every state a file can be in, and a glossary half done. */
const italian: SnapshotTranslation = {
    directory: "translations/it",
    language: "it",
    files: { total: 5, translated: 2, untranslated: 1, outdated: 1, missingSource: 1 },
    items: [
        translationFile(1, "Il porto", "translated"),
        translationFile(2, "Sale e corda", "translated"),
        translationFile(3, "Bassa marea", "outdated"),
        translationFile(4, "Il traghettatore", "untranslated"),
        { path: "manuscript/06-the-wreck.md", status: "missing-source", title: "" },
    ],
    glossary: { total: 12, translated: 6 },
};

/** German: complete, no glossary. */
const german: SnapshotTranslation = {
    directory: "translations/de",
    language: "de",
    files: { total: 2, translated: 2, untranslated: 0, outdated: 0, missingSource: 0 },
    items: [translationFile(1, "Der Hafen", "translated"), translationFile(2, "Salz und Seil", "translated")],
    glossary: null,
};

const translationsItem = { id: "translations", kind: "translations", label: "Translations", icon: "language" } as const;

/** A project with two translations. */
export const translationsSnapshot: ProjectSnapshot = {
    ...novelSnapshot,
    navigation: [...novelSnapshot.navigation.slice(0, -1), { ...translationsItem, count: 2 }, novelSnapshot.navigation[novelSnapshot.navigation.length - 1]],
    translations: [german, italian],
};

/** A project with one translation. */
export const singleTranslationSnapshot: ProjectSnapshot = {
    ...translationsSnapshot,
    navigation: translationsSnapshot.navigation.map((item) => (item.kind === "translations" ? { ...item, count: 1 } : item)),
    translations: [italian],
};

/** A translation project: it says what it translates and has no translations of its own. */
export const translationOfSnapshot: ProjectSnapshot = {
    ...translationsSnapshot,
    navigation: translationsSnapshot.navigation.map((item) => (item.kind === "translations" ? { ...item, count: 0 } : item)),
    translations: [],
    translationOf: { sourceProject: "../../", sourceLanguage: "en", targetLanguage: "it" },
};
