import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { Builds, LastBuildCard, configuredFormats, outputLink } from "../src/dashboard/ui/screens/builds/index.ts";
import { ChangesCard } from "../src/dashboard/ui/screens/overview/index.ts";
import { buildsSnapshot, emptySnapshot, manuscriptSnapshot, novelSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { BuildStatus } from "../src/dashboard/ui/data/index.ts";
import type { ProjectSnapshot } from "../src/snapshot/index";

const NOW = new Date("2026-12-04T18:00:00");

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function builds(snapshot: ProjectSnapshot, live: boolean, language = "en"): string {
    return render(h(Builds, { snapshot, live, now: NOW, building: false, onBuild: () => {} }), language);
}

function lastBuild(status: BuildStatus | null): string {
    return render(h(LastBuildCard, { status, now: NOW }));
}

describe("build outputs", () => {
    const [docx, , html, pdf] = manuscriptSnapshot.builds;

    it("opens HTML and PDF in a new tab and downloads the other formats, from the server or next to the static copy", () => {
        expect(outputLink(docx, true)).toEqual({ href: "/files/build/salt-road.docx", target: "download", fileName: "salt-road.docx" });
        expect(outputLink(docx, false)).toEqual({ href: "../salt-road.docx", target: "download", fileName: "salt-road.docx" });
        expect(outputLink(html, true)).toEqual({ href: "/files/build/salt%20road.html", target: "tab", fileName: "salt road.html" });
        expect(outputLink(pdf, false).target).toBe("tab");
    });

    it("marks each configured format built when build/ has an output of it", () => {
        expect(configuredFormats(["html", "EPUB", "markdown"], manuscriptSnapshot.builds)).toEqual([
            { format: "html", built: true },
            { format: "EPUB", built: true },
            { format: "markdown", built: false },
        ]);
        expect(configuredFormats([], manuscriptSnapshot.builds)).toEqual([]);
    });
});

describe("builds screen", () => {
    it("lists every output with its size, age, status and a way to open it", () => {
        const page = builds(buildsSnapshot, true);
        const words = text(page);

        expect(words).toContain("4 outputs");
        expect(words).toContain("DOCX");
        expect(words).toContain("ePub");
        expect(words).toContain("salt-road.docx");
        expect(words).toContain("Up to date");
        expect(words).toContain("2 chapters behind");
        expect(words).toContain("Out of date");
        expect(page).toContain("href=\"/files/build/salt-road.docx\" download=\"salt-road.docx\"");
        expect(page).toContain("href=\"/files/build/salt%20road.html\" target=\"_blank\" rel=\"noopener\"");
        expect(page).toContain("aria-label=\"Open salt-road.pdf\"");
    });

    it("offers Build all and the last build only on the live page, and links next to the static copy", () => {
        const live = text(builds(buildsSnapshot, true));
        const staticPage = builds(buildsSnapshot, false);

        expect(live).toContain("Build all");
        expect(live).toContain("Last build");
        expect(live).toContain("No build has run since the dashboard started.");
        expect(text(staticPage)).not.toContain("Build all");
        expect(text(staticPage)).not.toContain("Last build");
        expect(staticPage).toContain("href=\"../salt-road.docx\"");
        expect(staticPage).not.toContain("/files/build/");
    });

    it("shows the configured formats, built or not yet, and where to change them", () => {
        const page = text(builds(buildsSnapshot, false));

        expect(page).toContain("Configured formats");
        expect(page).toContain("HTML · built");
        expect(page).toContain("ePub · built");
        expect(page).toContain("MARKDOWN · not built yet");
        expect(page).toContain("wk build produces these. Change them in config.yaml → build_formats .");
    });

    it("leaves out the formats when config.yaml cannot be read", () => {
        expect(text(builds(manuscriptSnapshot, false))).not.toContain("Configured formats");
    });

    it("shows the changes since the last build and the static copy's note", () => {
        const page = text(builds(novelSnapshot, false));

        expect(page).toContain(english.translate("overview.changes.title"));
        expect(page).toContain("The Ferryman");
        expect(page).toContain("wk build also writes this dashboard as a page you can open or share: build/dashboard/index.html .");
    });

    it("says nothing was built yet", () => {
        const page = text(builds(emptySnapshot, true));

        expect(page).toContain("Nothing built yet");
        expect(page).toContain("wk build");
        expect(page).not.toContain("outputs");
    });

    it("lists up to thirty changes, then how many more", () => {
        const updated = Array.from({ length: 34 }, (_, index) => ({ filename: `${index}.md`, title: `Chapter ${index}`, wordsChange: { from: 100, to: 110, delta: 10 } }));
        const changes = { comparedWith: "2026-12-03T09:00:00", added: [], removed: [], updated };
        const page = text(render(h(ChangesCard, { changes, chapters: [], limit: 30 })));

        expect(page).toContain("Chapter 29");
        expect(page).not.toContain("Chapter 30 ");
        expect(page).toContain("and 4 more");
    });

    it("renders in Italian", () => {
        const italian = translatorFor("it");
        const page = text(builds(buildsSnapshot, true, "it"));

        expect(page).toContain(italian.translate("builds.formats"));
        expect(page).toContain(italian.translate("builds.lastBuild"));
        expect(page).toContain(italian.translate("builds.count", { count: 4 }));
        expect(page).not.toContain("Configured formats");
    });

    it("renders in Arabic", () => {
        const arabic = translatorFor("ar");
        const page = text(builds(buildsSnapshot, true, "ar"));

        expect(page).toContain(arabic.translate("builds.outputs"));
        expect(page).toContain(arabic.translate("builds.noBuildYet"));
        expect(page).not.toContain("Outputs");
    });
});

describe("last build", () => {
    it("shows a build in progress with a quiet indicator", () => {
        const page = lastBuild({ state: "running", startedAt: "2026-12-04T17:59:00" });

        expect(text(page)).toContain("Building…");
        expect(page).toContain("build-state__spinner");
        expect(page).not.toContain("<details");
    });

    it("shows a build that succeeded, with its output to open", () => {
        const page = lastBuild({ state: "succeeded", startedAt: "2026-12-04T17:00:00", finishedAt: "2026-12-04T17:01:00", exitCode: 0, output: "Wrote <build/salt-road.epub>" });

        expect(text(page)).toContain("Built");
        expect(page).toContain("tone-text--ok");
        expect(page).toContain("<details");
        expect(text(page)).toContain("Show output");
        expect(page).toContain("dir=\"ltr\"");
        expect(page).toContain("Wrote &lt;build/salt-road.epub>");
    });

    it("shows a build that failed with its exit code, written as it is", () => {
        const page = text(lastBuild({ state: "failed", startedAt: "2026-12-04T17:00:00", exitCode: 1234, output: "Error" }));

        expect(page).toContain("The last build failed (exit code 1234)");
        expect(page).toContain("Show output");
    });

    it("shows a build that could not start, without an exit code or output", () => {
        const page = lastBuild({ state: "failed", startedAt: "2026-12-04T17:00:00" });

        expect(text(page)).toContain("The last build failed");
        expect(text(page)).not.toContain("exit code");
        expect(page).not.toContain("<details");
    });

    it("says no build ran yet", () => {
        expect(text(lastBuild(null))).toContain("No build has run since the dashboard started.");
    });
});
