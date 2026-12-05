import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import { Overview, gridlineStep, gridlineValues, presentDrafts, draftShade, draftLegend, mostPresent, changeRows, buildStatus, formatLabel } from "../src/dashboard/ui/screens/overview/index.ts";
import { Problems, filterIssues, toggleArea, noFilter, issueMessage, hintFor, areasWithoutIssues } from "../src/dashboard/ui/screens/problems/index.ts";
import { Placeholder } from "../src/dashboard/ui/screens/placeholder/index.ts";
import { Sidebar, navigationGroups, parseRoute, routeHref } from "../src/dashboard/ui/navigation/index.ts";
import { formatReadingTime, formatRelativeTime, initials, formatWordDelta, formatAxisValue, languageName, projectTitle } from "../src/dashboard/ui/format/index.ts";
import { iconName } from "../src/dashboard/ui/components/index.ts";
import { editorLinkFor } from "../src/dashboard/ui/data/index.ts";
import { emptySnapshot, novelSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage } from "./fixtures/dashboard-translations";

const NOW = new Date("2026-12-04T18:00:00");

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/\s+/g, " ");
}

function renderOverview(snapshot = novelSnapshot, live = false): string {
    return renderToString(inLanguage(english, h(Overview, { snapshot, live, now: NOW, building: false, onBuild: () => {} })));
}

function renderProblems(snapshot = novelSnapshot, live = false): string {
    return renderToString(inLanguage(english, h(Problems, { snapshot, live, now: NOW, onRefresh: () => {} })));
}

describe("dashboard overview", () => {
    it("shows the totals, the reading time and the chapter count against the outline", () => {
        const page = text(renderOverview());

        expect(page).toContain("17,400");
        expect(page).toContain("1h 10m reading time");
        expect(page).toContain("5 of 8 outlined");
        expect(page).toContain("4 of 5 chapters");
        expect(page).toContain("latest draft 3 · average 2.5");
    });

    it("shows the project header with chips, title, subtitle and authors", () => {
        const page = text(renderOverview());

        expect(page).toContain("The Salt Road");
        expect(page).toContain("A sample voyage");
        expect(page).toContain("by Sample Author and Second Writer");
        expect(page).toContain("English");
        expect(page).toContain("Theme default");
        expect(page).toContain("Preset a5");
    });

    it("shows the first collection as the big figure and the others with the timeline on the small line", () => {
        const page = text(renderOverview());

        expect(page).toContain("2 characters");
        expect(page).toContain("1 location · 2 timeline events");
    });

    it("writes the balance sentence with the variation and the longest chapter", () => {
        const page = text(renderOverview());

        expect(page).toContain("Somewhat uneven — 46% variation. Chapter 4 is the longest (6,120 words).");
    });

    it("caps the chapter bars at 56px, kept together at the start with their numbers under them", () => {
        const styles = readFileSync(join(process.cwd(), "src", "dashboard", "ui", "styles", "overview.css"), "utf-8");
        const tokens = readFileSync(join(process.cwd(), "src", "dashboard", "ui", "styles", "tokens.css"), "utf-8");
        const rule = (selector: string) => styles.slice(styles.indexOf(`${selector} {`), styles.indexOf("}", styles.indexOf(`${selector} {`)));

        expect(tokens).toContain("--chart-bar-max: 56px;");
        expect(rule(".chapter-chart__bar")).toContain("max-inline-size: var(--chart-bar-max);");
        expect(rule(".chapter-chart__numbers > span")).toContain("max-inline-size: var(--chart-bar-max);");
        expect(rule(".chapter-chart")).not.toContain("justify-content");
    });

    it("describes the chapter chart for screen readers", () => {
        const html = renderOverview();

        expect(html).toContain("role=\"img\"");
        expect(html).toContain("Longest chapter 4 with 6,120 words, shortest chapter 5 with 880. Average 3,480.");
    });

    it("lists the outputs with their status", () => {
        const page = text(renderOverview());

        expect(page).toContain("HTML today 10:05 Up to date");
        expect(page).toContain("ePub yesterday 2 chapters behind");
        expect(page).toContain("PDF Nov 20 Out of date");
    });

    it("lists the changes since the last build with word deltas", () => {
        const page = text(renderOverview());

        expect(page).toContain("Added 5 · Ashes at Dawn +880 words");
        expect(page).toContain("Removed 6 · The Wreck");
        expect(page).toContain("Modified 4 · The Ferryman +412 words");
        expect(page).toContain("Modified 2 · Salt and Rope −96 words");
    });

    it("shows the errors first in the problems card, without the leading path", () => {
        const page = text(renderOverview());

        expect(page).toContain("View all 5");
        expect(page.indexOf("Missing required file")).toBeLessThan(page.indexOf("pov \"Tobias\""));
        expect(page).toContain("pov \"Tobias\" not found in characters/ manuscript/03-low-tide.md");
    });

    it("shows the most present entries of the collection that appears most", () => {
        const page = text(renderOverview());

        expect(page).toContain("Most present · Characters");
        expect(page).toContain("MV Mara Voss");
        expect(page).toContain("3 ch.");
    });

    it("offers Build all only when live", () => {
        expect(text(renderOverview(novelSnapshot, true))).toContain("Build all");
        expect(text(renderOverview(novelSnapshot, true))).toContain("Live · updated 14:32");
        expect(text(renderOverview(novelSnapshot, false))).not.toContain("Build all");
        expect(text(renderOverview(novelSnapshot, false))).toContain("Snapshot · Dec 4, 2026, 14:32");
    });

    it("renders the empty states of a broken project without throwing", () => {
        const page = text(renderOverview(emptySnapshot));

        expect(page).toContain("Untitled project");
        expect(page).toContain("No chapters yet");
        expect(page).toContain("No build yet");
        expect(page).toContain("Nothing built yet — run wk build");
        expect(page).toContain("Nothing to fix");
        expect(page).toContain("No problems");
        expect(page).toContain("Not used");
        expect(page).not.toContain("Most present");
        expect(page).not.toContain(" by ");
    });

    it("says nothing changed when the last build is current", () => {
        const snapshot = { ...novelSnapshot, changes: { comparedWith: "2026-12-03T09:00:00", added: [], removed: [], updated: [] } };

        expect(text(renderOverview(snapshot))).toContain("Nothing changed since the last build");
    });

    it("renders user text as text, never as markup", () => {
        const snapshot = { ...novelSnapshot, project: { ...novelSnapshot.project, title: "<img src=x onerror=alert(1)>" } };
        const html = renderOverview(snapshot);

        expect(html).not.toContain("<img src=x");
        expect(html).toContain("&lt;img src=x onerror=alert(1)>");
    });
});

describe("dashboard problems", () => {
    it("lists every issue with the leading path stripped and the file shown under it", () => {
        const page = text(renderProblems());

        expect(page).toContain("Showing 5 of 5");
        expect(page).toContain("missing draft while draft tracking is enabled in other chapters manuscript/05-ashes-at-dawn.md");
        expect(page).not.toContain("manuscript/05-ashes-at-dawn.md: missing draft");
        expect(page).toContain("style.yaml:4");
    });

    it("shows a hint with its command", () => {
        const page = text(renderProblems());

        expect(page).toContain("Chapter files are named NN-slug.md; renumbering renames them in order. Run wk sync");
        expect(page).toContain("Fix the YAML at line 4; style.yaml is ignored until it parses.");
    });

    it("shows the summary and the filters with their counts", () => {
        const html = renderProblems();
        const page = text(html);

        expect(page).toContain("All 5");
        expect(page).toContain("Errors 2");
        expect(page).toContain("Warnings 3");
        expect(page).toContain("Structure 2");
        expect(page).not.toContain("Timeline 0");
        expect(page).toContain("Files affected 5");
        expect(page).toContain("Areas without problems 5 of 9");
        expect(html).toContain("aria-pressed=\"true\"");
        expect(html).toContain("aria-live=\"polite\"");
    });

    it("offers Check again only when live", () => {
        expect(text(renderProblems(novelSnapshot, true))).toContain("Check again");
        expect(text(renderProblems(novelSnapshot, false))).not.toContain("Check again");
    });

    it("writes zero errors in the normal text colour, as the overview does", () => {
        const warningsOnly = novelSnapshot.check.issues.filter((issue) => issue.level === "warning");
        const snapshot = { ...novelSnapshot, check: { ...novelSnapshot.check, errors: 0, warnings: warningsOnly.length, issues: warningsOnly } };

        expect(renderProblems(snapshot)).not.toContain("stat-card__value--error");
        expect(renderProblems()).toContain("stat-card__value--error");
    });

    it("shows the calm empty state when the check found nothing", () => {
        const page = text(renderProblems(emptySnapshot));

        expect(page).toContain("No problems. wk check found nothing to fix.");
        expect(page).not.toContain("Showing");
    });
});

describe("dashboard shell", () => {
    it("groups the sidebar items and hides the problems badge at zero", () => {
        const html = renderToString(inLanguage(english, h(Sidebar, { snapshot: emptySnapshot, route: { kind: "overview" }, live: false })));
        const page = text(html);

        expect(page).toContain("Project");
        expect(page).toContain("Quality");
        expect(page).not.toContain("World");
        expect(html).not.toContain("count-badge");
        expect(html).toContain("aria-current=\"page\"");
    });

    it("shows the problems count as a badge and the live footer", () => {
        const html = renderToString(inLanguage(english, h(Sidebar, { snapshot: novelSnapshot, route: { kind: "problems" }, live: true })));

        expect(html).toContain("<span class=\"count-badge\">5</span>");
        expect(text(html)).toContain("Live · updated 14:32");
        expect(text(html)).toContain("Novel · English");
    });

    it("renders a placeholder for the screens of later phases", () => {
        const item = novelSnapshot.navigation.find((entry) => entry.kind === "timeline");
        const page = text(renderToString(inLanguage(english, h(Placeholder, { item }))));

        expect(page).toContain("Timeline");
        expect(page).toContain("This screen arrives in a later version of the dashboard.");
    });

    it("parses the routes and builds their links", () => {
        expect(parseRoute("")).toEqual({ kind: "overview" });
        expect(parseRoute("#/problems")).toEqual({ kind: "problems" });
        expect(parseRoute("#/collection/world")).toEqual({ kind: "collection", folder: "world" });
        expect(parseRoute("#/nonsense")).toEqual({ kind: "overview" });
        expect(routeHref({ kind: "collection", folder: "world" })).toBe("#/collection/world");
        expect(routeHref({ kind: "builds" })).toBe("#/builds");
    });

    it("keeps the groups in order and leaves out the empty ones", () => {
        expect(navigationGroups(emptySnapshot.navigation).map((group) => group.id)).toEqual(["project", "quality", "output"]);
        expect(navigationGroups(novelSnapshot.navigation).map((group) => group.id)).toEqual(["project", "world", "quality", "output"]);
    });

    it("falls back to the file icon for unknown icons", () => {
        expect(iconName("characters")).toBe("characters");
        expect(iconName("dragons")).toBe("file");
        expect(iconName(null)).toBe("file");
        expect(iconName("toString")).toBe("file");
    });
});

describe("dashboard pure functions", () => {
    it("picks a gridline step that draws two to four lines", () => {
        expect(gridlineStep(6120)).toBe(2000);
        expect(gridlineStep(1800)).toBe(500);
        expect(gridlineStep(3900)).toBe(1000);
        expect(gridlineStep(19000)).toBe(5000);
        expect(gridlineStep(0)).toBe(500);
        expect(gridlineValues(6120)).toEqual([2000, 4000, 6000]);
        expect(formatAxisValue(2000, "en")).toBe("2K");
        expect(formatAxisValue(1500, "en")).toBe("1.5K");
        expect(formatAxisValue(500, "en")).toBe("500");
    });

    it("shades the highest draft darkest, the next one lighter, the rest lightest", () => {
        const drafts = presentDrafts([1, 3, undefined, 2, 4, 3]);

        expect(drafts).toEqual([4, 3, 2, 1]);
        expect(draftShade(4, drafts)).toBe("latest");
        expect(draftShade(3, drafts)).toBe("previous");
        expect(draftShade(2, drafts)).toBe("earlier");
        expect(draftShade(1, drafts)).toBe("earlier");
        expect(draftShade(undefined, drafts)).toBe("untracked");
        expect(draftLegend(drafts, true, english).map((entry) => entry.label)).toEqual(["Draft 4", "Draft 3", "Drafts 1–2", "Not tracked"]);
        expect(draftLegend([2], false, english).map((entry) => entry.label)).toEqual(["Draft 2"]);
    });

    it("measures relative time from the injected now", () => {
        expect(formatRelativeTime("2026-12-04T14:32:00", NOW, "en")).toBe("today 14:32");
        expect(formatRelativeTime("2026-12-03T23:59:00", NOW, "en")).toBe("yesterday");
        expect(formatRelativeTime("2026-11-20T09:00:00", NOW, "en")).toBe("Nov 20");
        expect(formatRelativeTime("2025-11-20T09:00:00", NOW, "en")).toBe("Nov 20, 2025");
        expect(formatRelativeTime("not a date", NOW, "en")).toBe("");
        expect(formatRelativeTime("2026-12-03T23:59:00", NOW, "it")).toBe("ieri");
        expect(formatRelativeTime("2026-11-20T09:00:00", NOW, "it")).toBe("20 nov");
    });

    it("writes initials for avatars", () => {
        expect(initials("Mara Voss")).toBe("MV");
        expect(initials("Capt. Dunmore")).toBe("CD");
        expect(initials("Ilse Maria Harrow")).toBe("IH");
        expect(initials("ann")).toBe("A");
        expect(initials("  ")).toBe("?");
    });

    it("writes reading times as wk stats does", () => {
        expect(formatReadingTime(24, english)).toBe("24 min");
        expect(formatReadingTime(60, english)).toBe("1h");
        expect(formatReadingTime(193, english)).toBe("3h 13m");
    });

    it("filters issues by level and area, and toggles an area", () => {
        const issues = novelSnapshot.check.issues;

        expect(filterIssues(issues, noFilter)).toHaveLength(5);
        expect(filterIssues(issues, { level: "error", area: null })).toHaveLength(2);
        expect(filterIssues(issues, { level: "all", area: "structure" })).toHaveLength(2);
        expect(filterIssues(issues, { level: "warning", area: "structure" })).toHaveLength(1);
        expect(filterIssues(issues, { level: "error", area: "drafts" })).toHaveLength(0);
        expect(toggleArea(noFilter, "drafts")).toEqual({ level: "all", area: "drafts" });
        expect(toggleArea({ level: "all", area: "drafts" }, "drafts")).toEqual(noFilter);
    });

    it("strips the leading path only when it is the issue's file", () => {
        const base = { level: "warning" as const, code: "x", area: "other" as const };

        expect(issueMessage({ ...base, file: "a.md", message: "a.md: broken" })).toBe("broken");
        expect(issueMessage({ ...base, file: "b.md", message: "a.md: broken" })).toBe("a.md: broken");
        expect(issueMessage({ ...base, message: "no file" })).toBe("no file");
    });

    it("gives hints only for known codes, with commands only where verified", () => {
        const base = { level: "warning" as const, area: "references" as const, message: "" };

        expect(hintFor({ ...base, code: "timeline.order" }, english)?.text).toContain("allow_non_linear: true");
        expect(hintFor({ ...base, code: "references.contributor.no-sheet" }, english)?.command).toBeUndefined();
        expect(hintFor({ ...base, code: "config.theme.unknown" }, english)?.command).toBe("wk theme list");
        expect(hintFor({ ...base, code: "frontmatter.field.missing", message: "a.md: missing required field \"title\"" }, english)?.text).toBe("Add \"title\" to the frontmatter.");
        expect(hintFor({ ...base, code: "unknown.code" }, english)).toBeUndefined();
        expect(hintFor({ ...base, code: "constructor" }, english)).toBeUndefined();
    });

    it("counts the nine checked areas without problems", () => {
        expect(areasWithoutIssues([])).toHaveLength(9);
        expect(areasWithoutIssues(novelSnapshot.check.issues).map((area) => area.area)).toEqual(["config", "frontmatter", "timeline", "text", "plugins"]);
    });

    it("finds the most present collection and its top entries", () => {
        const present = mostPresent(novelSnapshot.collections);

        expect(present?.collection.folder).toBe("characters");
        expect(present?.entries).toEqual([{ name: "Mara Voss", chapters: 3 }, { name: "Tobias Wren", chapters: 1 }]);
        expect(mostPresent(emptySnapshot.collections)).toBeNull();
    });

    it("turns the changes into rows", () => {
        const rows = changeRows(novelSnapshot.changes!, novelSnapshot.chapters);

        expect(rows[0]).toEqual({ kind: "added", title: "5 · Ashes at Dawn", delta: 880 });
        expect(rows[1]).toEqual({ kind: "removed", title: "6 · The Wreck" });
        expect(formatWordDelta(-96, english)).toBe("−96 words");
        expect(formatWordDelta(1, english)).toBe("+1 word");
    });

    it("names the build status and the format", () => {
        expect(buildStatus(novelSnapshot.builds[0], english).label).toBe("Up to date");
        expect(buildStatus(novelSnapshot.builds[1], english).label).toBe("2 chapters behind");
        expect(buildStatus(novelSnapshot.builds[2], english).label).toBe("Out of date");
        expect(formatLabel("epub")).toBe("ePub");
        expect(formatLabel("docx")).toBe("DOCX");
    });

    it("names languages and untitled projects", () => {
        expect(languageName("en", "en")).toBe("English");
        expect(languageName("en", "it")).toBe("inglese");
        expect(languageName("", "en")).toBe("");
        expect(projectTitle(emptySnapshot.project, english)).toBe("Untitled project");
    });
});

describe("dashboard links to the editor", () => {
    const windows = { live: true, projectDir: "C:\\Users\\Ann Lee\\My Novel", editor: "vscode" };
    const posix = { live: true, projectDir: "/home/ann/my novel/", editor: "cursor" };

    it("opens a file of a Windows project in VS Code, keeping the drive letter and encoding each segment", () => {
        expect(editorLinkFor(windows, "manuscript/01-arrival.md", 12)).toBe("vscode://file/C:/Users/Ann%20Lee/My%20Novel/manuscript/01-arrival.md:12");
        expect(editorLinkFor(windows, "notes/idée #1.md")).toBe("vscode://file/C:/Users/Ann%20Lee/My%20Novel/notes/id%C3%A9e%20%231.md");
    });

    it("opens a file of a POSIX project in Cursor", () => {
        expect(editorLinkFor(posix, "characters/mara.md", 3)).toBe("cursor://file/home/ann/my%20novel/characters/mara.md:3");
        expect(editorLinkFor(posix, "characters/mara.md", 0)).toBe("cursor://file/home/ann/my%20novel/characters/mara.md");
    });

    it("gives no link on the static copy, with the editor none or without the project folder", () => {
        expect(editorLinkFor({ ...windows, live: false }, "config.yaml")).toBeNull();
        expect(editorLinkFor({ ...windows, editor: "none" }, "config.yaml")).toBeNull();
        expect(editorLinkFor({ ...windows, editor: "notepad" }, "config.yaml")).toBeNull();
        expect(editorLinkFor({ ...windows, projectDir: undefined }, "config.yaml")).toBeNull();
    });
});

describe("dashboard book and translations routes", () => {
    it("routes the book and the translations to their own kinds, in the project and output groups", () => {
        expect(parseRoute("#/book")).toEqual({ kind: "book" });
        expect(parseRoute("#/translations")).toEqual({ kind: "translations" });

        const navigation = [
            { id: "overview", kind: "overview", label: "Overview", icon: "overview" },
            { id: "book", kind: "book", label: "Book", icon: "novel" },
            { id: "statistics", kind: "statistics", label: "Statistics", icon: "statistics" },
            { id: "translations", kind: "translations", label: "Translations", icon: "language", count: 1 },
            { id: "builds", kind: "builds", label: "Builds", icon: "builds", count: 0 },
        ] as const;
        expect(navigationGroups([...navigation]).map((group) => [group.id, group.items.map((item) => item.id)])).toEqual([
            ["project", ["overview", "book"]],
            ["quality", ["statistics"]],
            ["output", ["translations", "builds"]],
        ]);
    });
});
