import type { ProjectSnapshot } from "../../src/snapshot/index";

const GENERATED_AT = "2026-12-04T14:32:00";

function chapter(number: number, title: string, words: number, draft?: number) {
    const slug = title.toLowerCase().replace(/\s+/g, "-");
    const path = `manuscript/${String(number).padStart(2, "0")}-${slug}.md`;
    const base = { number, title, path, words, frontmatter: { chapter: number, title }, issues: 0 };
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
    chapters,
    outline: Array.from({ length: 8 }, (_, index) => ({
        chapter: index + 1,
        title: `Outline ${index + 1}`,
        characters: [],
        path: `outline/chapters/${String(index + 1).padStart(2, "0")}.md`,
        words: 50,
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
                    path: "characters/mara-voss.md", key: "Mara Voss", data: { name: "Mara Voss" }, words: 120, sections: [], references: [],
                    appearsIn: [
                        { path: "manuscript/01-the-harbour.md", chapter: 1, field: "pov" },
                        { path: "manuscript/02-salt-and-rope.md", chapter: 2, field: "pov" },
                        { path: "outline/chapters/02.md", chapter: 2, field: "characters" },
                        { path: "manuscript/04-the-ferryman.md", chapter: 4, field: "pov" },
                    ],
                },
                {
                    path: "characters/tobias-wren.md", key: "Tobias Wren", data: { name: "Tobias Wren" }, words: 80, sections: [], references: [],
                    appearsIn: [{ path: "manuscript/03-low-tide.md", chapter: 3, field: "pov" }],
                },
            ],
        },
        {
            folder: "world",
            label: "Locations",
            icon: "locations",
            keyField: "name",
            entries: [{ path: "world/harbour.md", key: "Harbour", data: {}, words: 40, sections: [], references: [], appearsIn: [] }],
        },
    ],
    timeline: [
        { date: "1840", description: "The ship sails", chapter: "1" },
        { date: "1841", description: "The storm", chapter: "2" },
    ],
    notes: [],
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
    chapters: [],
    outline: [],
    collections: [],
    timeline: [],
    notes: [],
    stats: null,
    check: { errors: 0, warnings: 0, issues: [] },
    builds: [],
    changes: null,
};
