import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { Statistics, draftRows, frequentWordRows, longestAndShortest, projectHoldings, sharePercent, wordsByPart } from "../src/dashboard/ui/screens/statistics/index.ts";
import { Overview } from "../src/dashboard/ui/screens/overview/index.ts";
import { emptySnapshot, essaySnapshot, manuscriptSnapshot, novelSnapshot, statisticsSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

type Stats = NonNullable<ProjectSnapshot["stats"]>;

const NOW = new Date("2026-12-04T18:00:00");
const stats = statisticsSnapshot.stats as Stats;

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function statistics(snapshot: ProjectSnapshot, language = "en"): string {
    return render(h(Statistics, { snapshot }), language);
}

function withStats(changes: Partial<Stats>, snapshot: ProjectSnapshot = statisticsSnapshot): ProjectSnapshot {
    return { ...snapshot, stats: { ...(snapshot.stats as Stats), ...changes } };
}

describe("statistics figures", () => {
    it("rounds a share to a whole percent, and shares nothing of nothing", () => {
        expect(sharePercent(1, 3)).toBe(33);
        expect(sharePercent(2, 3)).toBe(67);
        expect(sharePercent(5, 0)).toBe(0);
    });

    it("adds the numbered chapters' words by part, the chapters outside any part on their own row, the front and back matter apart", () => {
        const parts = wordsByPart(manuscriptSnapshot.chapters);

        expect(parts?.rows).toHaveLength(3);
        expect(parts?.rows).toEqual(expect.arrayContaining([
            { part: { number: 1, title: "The Harbour" }, words: 6200, share: 31 },
            { part: { number: 2, title: "The Storm" }, words: 10000, share: 50 },
            { part: null, words: 4000, share: 20 },
        ]));
        expect(parts?.matterWords).toBe(1012);
    });

    it("has no parts to show when no chapter has a part, and no matter line without section files", () => {
        expect(wordsByPart(novelSnapshot.chapters)).toBeNull();
        expect(wordsByPart(manuscriptSnapshot.chapters.filter((chapter) => !chapter.sectionKind))?.matterWords).toBeNull();
    });

    it("lists the drafts lowest first in the chart's shades, then the chapters without one", () => {
        expect(draftRows(stats.drafts)).toEqual([
            { draft: 1, chapters: 1, shade: "previous" },
            { draft: 2, chapters: 3, shade: "latest" },
            { draft: null, chapters: 1, shade: "untracked" },
        ]);
        expect(draftRows({ tracked: 6, total: 6, latest: 3, average: 2, distribution: { "3": 2, "1": 2, "2": 2 } })).toEqual([
            { draft: 1, chapters: 2, shade: "earlier" },
            { draft: 2, chapters: 2, shade: "previous" },
            { draft: 3, chapters: 2, shade: "latest" },
        ]);
    });

    it("finds the longest and shortest chapters with their distance from the average, never the same chapter twice", () => {
        const extremes = longestAndShortest(stats.chapters, statisticsSnapshot.chapters);

        expect(extremes?.longest).toEqual([
            { number: 3, title: "Storm", words: 9000, difference: 123, anchor: "chapter-5" },
            { number: 5, title: "Loose", words: 4000, difference: -1, anchor: "chapter-7" },
        ]);
        expect(extremes?.shortest).toEqual([
            { number: 4, title: "Calm", words: 1000, difference: -75, anchor: "chapter-6" },
            { number: 1, title: "Arrival", words: 3000, difference: -26, anchor: "chapter-3" },
        ]);
    });

    it("shows three of each with six chapters or more, and none with fewer than four", () => {
        const many = Array.from({ length: 7 }, (_, index) => ({ number: index + 1, title: `C${index + 1}`, path: `manuscript/${index + 1}.md`, words: (index + 1) * 100 }));
        const extremes = longestAndShortest(many, []);

        expect(extremes?.longest.map((row) => row.number)).toEqual([7, 6, 5]);
        expect(extremes?.shortest.map((row) => row.number)).toEqual([1, 2, 3]);
        expect(extremes?.longest[0].anchor).toBeUndefined();
        expect(longestAndShortest(many.slice(0, 3), [])).toBeNull();
    });

    it("draws the most used words relative to the first", () => {
        expect(frequentWordRows(stats.frequentWords).map((row) => row.fraction)).toEqual([1, 0.75, 0.5, 0.25, 0.125]);
        expect(frequentWordRows([])).toEqual([]);
    });

    it("names each folder with files as the sidebar does, linking to its screen, and adds the contributors", () => {
        const holdings = projectHoldings(stats, statisticsSnapshot.navigation, english);

        expect(holdings.map((holding) => holding.key)).toEqual(["characters", "world", "notes", "research", "contributors"]);
        expect(holdings.find((holding) => holding.key === "characters")).toMatchObject({ count: 2, href: "#/collection/characters", icon: "characters" });
        expect(holdings.find((holding) => holding.key === "notes")).toMatchObject({ count: 3, href: "#/notes", label: english.translate("navigation.notes") });
        expect(holdings.find((holding) => holding.key === "research")).toEqual({ key: "research", label: "research", icon: "folder", count: 4 });
        expect(holdings.find((holding) => holding.key === "contributors")).toMatchObject({ count: 2, icon: "character" });
        expect(holdings.find((holding) => holding.key === "contributors")?.href).toBeUndefined();
    });
});

describe("statistics screen", () => {
    it("shows the totals, the tall chart and every card the project has figures for", () => {
        const html = statistics(statisticsSnapshot);
        const page = text(html);

        expect(page).toContain("21,212 words · 5 chapters");
        expect(page).toContain("Reading time");
        expect(page).toContain("Average chapter");
        expect(page).toContain("4,040 words");
        expect(page).toContain("Very uneven");
        expect(page).toContain("72% variation");
        expect(html).toContain("tone-text--error");
        expect(html).toContain("chapter-chart--tall");
        expect(page).toContain("Words by part");
        expect(page).toContain("No part");
        expect(page).toContain("6,200 words · 31%");
        expect(page).toContain("Front and back matter: 1,012 words");
        expect(page).toContain("Drafts");
        expect(page).toContain("Not tracked");
        expect(html).toContain("chart-shade--latest");
        expect(page).toContain("latest draft 2");
        expect(page).toContain("Most used words");
        expect(page).toContain("Common words are left out.");
        expect(page).toContain("harbour");
        expect(page).toContain("Longest and shortest");
        expect(page).toContain("123% above average");
        expect(page).toContain("75% below average");
        expect(html).toContain("href=\"#/manuscript/chapter-5\"");
        expect(page).toContain("What the project holds");
        expect(html).toContain("href=\"#/notes\"");
        expect(html).toContain("href=\"#/collection/characters\"");
        expect(page).toContain("research");
    });

    it("leaves out the cards without figures", () => {
        const page = text(statistics(withStats({
            drafts: { tracked: 0, total: 5, latest: null, average: null, distribution: {} },
            frequentWords: [],
            folders: { characters: 0 },
            contributors: 0,
        }, novelSnapshot)));

        expect(page).toContain("Chapter length");
        expect(page).not.toContain("Words by part");
        expect(page).not.toContain("Most used words");
        expect(page).not.toContain("What the project holds");
        expect(page).not.toContain(english.translate("statistics.drafts.title"));
        expect(page).toContain("Longest and shortest");
    });

    it("needs four numbered chapters for the longest and shortest", () => {
        const chapters = novelSnapshot.chapters.slice(0, 3);
        const snapshot = withStats({ chapters: chapters.map(({ frontmatter, issues, anchor, ...rest }) => rest) }, { ...novelSnapshot, chapters });

        expect(text(statistics(snapshot))).not.toContain("Longest and shortest");
    });

    it("says calmly that a broken project has no statistics, and leads to the problems", () => {
        const html = statistics(emptySnapshot);
        const page = text(html);

        expect(page).toContain("Statistics are not available while the project cannot be read.");
        expect(html).toContain("href=\"#/problems\"");
        expect(page).toContain("0 words · 0 chapters");
        expect(page).not.toContain("Chapter length");
    });

    it("renders in Italian", () => {
        const italian = translatorFor("it");
        const page = text(statistics(statisticsSnapshot, "it"));

        expect(page).toContain(italian.translate("statistics.parts.title"));
        expect(page).toContain(italian.translate("statistics.holdings.title"));
        expect(page).toContain("21.212");
        expect(page).not.toContain("Words by part");
        expect(page).not.toContain("Longest and shortest");
    });

    it("renders in Arabic", () => {
        const arabic = translatorFor("ar");
        const page = text(statistics(statisticsSnapshot, "ar"));

        expect(page).toContain(arabic.translate("statistics.frequent.title"));
        expect(page).toContain(arabic.translate("statistics.extremes.title"));
        expect(page).not.toContain("Most used words");
        expect(text(statistics(emptySnapshot, "ar"))).toContain(arabic.translate("statistics.unavailable"));
    });
});

describe("overview links to the new screens", () => {
    function overview(snapshot: ProjectSnapshot): string {
        return render(h(Overview, { snapshot, live: false, now: NOW, building: false, onBuild: () => {} }));
    }

    it("links the chapter chart to Statistics when the project has the screen, and the output card to Builds", () => {
        const html = overview(novelSnapshot);

        expect(html).toContain("href=\"#/statistics\"");
        expect(html).toContain("href=\"#/builds\"");
    });

    it("has no Statistics link when the project has no such screen", () => {
        expect(overview(essaySnapshot)).not.toContain("href=\"#/statistics\"");
    });
});
