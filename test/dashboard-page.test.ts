import { beforeAll, describe, expect, it, vi } from "vitest";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ProjectSnapshot } from "../src/snapshot/index";
// The built package: the page inlines dist/dashboard/ui/app.js and app.css, found next to the compiled page.
import { renderDashboardPage } from "../dist/dashboard/index.js";
import { loadProjectSnapshot } from "../dist/snapshot/index.js";
import { supportedLanguages } from "../dist/support/i18n.js";
import { checkProject } from "../dist/check/index.js";

const ROOT = process.cwd();
const CLI = `node ${join(ROOT, "dist", "cli.js")}`;
const SANDBOX = join(ROOT, "sandbox");
const PROJECT_NAME = "test-dashboard-page";
const PROJECT_DIR = join(SANDBOX, PROJECT_NAME);
// Namespace names of SVG and MathML in the bundled Preact: identifiers, never fetched.
const NAMESPACE_URIS = ["http://www.w3.org/2000/svg", "http://www.w3.org/1999/xhtml", "http://www.w3.org/1998/Math/MathML", "http://www.w3.org/1999/xlink"];

interface EmbeddedLocales {
    languages: { code: string; name: string }[];
    catalogs: Record<string, Record<string, Record<string, string>>>;
}

function embeddedLocales(html: string): EmbeddedLocales {
    const match = html.match(/<script type="application\/json" id="writekit-locales">([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    return JSON.parse(match![1]) as EmbeddedLocales;
}

function embeddedSnapshot(html: string): ProjectSnapshot {
    const match = html.match(/<script type="application\/json" id="writekit-snapshot">([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    return JSON.parse(match![1]) as ProjectSnapshot;
}

describe("renderDashboardPage", () => {
    let snapshot: ProjectSnapshot;

    beforeAll(async () => {
        mkdirSync(SANDBOX, { recursive: true });
        rmSync(PROJECT_DIR, { recursive: true, force: true });
        execSync(`${CLI} init ${PROJECT_NAME} --yes --type novel`, { cwd: SANDBOX, encoding: "utf-8", timeout: 60_000 });
        snapshot = await loadProjectSnapshot(PROJECT_DIR);
    });

    it("writes one document with the snapshot embedded and parseable", async () => {
        const html = await renderDashboardPage(snapshot, { live: false });

        expect(html.startsWith("<!doctype html>")).toBe(true);
        expect(html).toContain("<html lang=\"en\" data-live=\"false\">");
        expect(html).toContain("<meta charset=\"utf-8\">");
        expect(html).toContain("<meta name=\"viewport\"");
        expect(html).toContain("<div id=\"app\"></div>");
        expect(html).toMatch(/<style>[^<]+/);
        expect(embeddedSnapshot(html)).toStrictEqual(JSON.parse(JSON.stringify(snapshot)));
    });

    it("titles the page after the project", async () => {
        const html = await renderDashboardPage(snapshot, { live: true });

        expect(html).toContain(`<title>${snapshot.project.title} — writekit</title>`);
        expect(html).toContain("data-live=\"true\"");
    });

    it("calls an untitled project by that name", async () => {
        const html = await renderDashboardPage({ ...snapshot, project: { ...snapshot.project, title: "" } }, { live: false });

        expect(html).toContain("<title>Untitled project — writekit</title>");
    });

    it("references no remote host", async () => {
        let html = await renderDashboardPage(snapshot, { live: false });

        for (const uri of NAMESPACE_URIS) {
            html = html.split(uri).join("");
        }

        expect(html).not.toMatch(/https?:\/\//);
    });

    it("keeps a hostile title from closing the script element", async () => {
        const title = "</script><script>alert(1)</script>";
        const hostile = { ...snapshot, project: { ...snapshot.project, title } };
        const html = await renderDashboardPage(hostile, { live: false });

        expect(html).not.toContain("</script><script>alert");
        expect(embeddedSnapshot(html).project.title).toBe(title);
        expect(html).toContain("<title>&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; — writekit</title>");
    });

    it("escapes line and paragraph separators in the embedded JSON", async () => {
        const separators = `a${String.fromCharCode(0x2028)}b${String.fromCharCode(0x2029)}c & d`;
        const html = await renderDashboardPage({ ...snapshot, project: { ...snapshot.project, subtitle: separators } }, { live: false });

        expect(html).not.toContain(String.fromCharCode(0x2028));
        expect(html).toContain("\\u2028");
        expect(embeddedSnapshot(html).project.subtitle).toBe(separators);
    });

    it("carries the project folder and the editor on a live page, for the open-in-editor links", async () => {
        const html = await renderDashboardPage(snapshot, { live: true, projectDir: PROJECT_DIR });

        expect(html).toContain(`<html lang="en" data-live="true" data-project-dir="${PROJECT_DIR}" data-editor="vscode">`);
    });

    it("never puts the project folder in the static copy, which may be shared", async () => {
        const html = await renderDashboardPage(snapshot, { live: false, projectDir: PROJECT_DIR });

        expect(html).toContain("<html lang=\"en\" data-live=\"false\">");
        expect(html).not.toContain("data-project-dir");
        expect(html).not.toContain("data-editor");

        for (const folder of [PROJECT_DIR, PROJECT_DIR.replace(/\\/g, "/"), JSON.stringify(PROJECT_DIR).slice(1, -1), SANDBOX, SANDBOX.replace(/\\/g, "/")]) {
            expect(html).not.toContain(folder);
        }
    });

    it("takes the editor from dashboard.editor and warns about one it does not know", async () => {
        const config = join(PROJECT_DIR, "config.yaml");
        const original = readFileSync(config, "utf-8");

        try {
            writeFileSync(config, `${original}\ndashboard:\n  editor: cursor\n`, "utf-8");
            const cursor = await renderDashboardPage(await loadProjectSnapshot(PROJECT_DIR), { live: true, projectDir: PROJECT_DIR });
            expect(cursor).toContain("data-editor=\"cursor\"");
            expect((await checkProject(PROJECT_DIR)).issues.filter((issue) => issue.code.startsWith("config.dashboard"))).toEqual([]);

            writeFileSync(config, `${original}\ndashboard:\n  editor: notepad\n  theme: dark\n`, "utf-8");
            const unknown = await renderDashboardPage(await loadProjectSnapshot(PROJECT_DIR), { live: true, projectDir: PROJECT_DIR });
            expect(unknown).toContain("data-editor=\"vscode\"");

            const issues = (await checkProject(PROJECT_DIR)).issues.filter((issue) => issue.code.startsWith("config.dashboard"));
            expect(issues).toEqual([
                expect.objectContaining({ level: "warning", code: "config.dashboard.unknown", file: "config.yaml" }),
                expect.objectContaining({ level: "warning", code: "config.dashboard.editor", file: "config.yaml" }),
            ]);
            expect(issues[1].message).toContain("\"notepad\"");
            expect(issues[1].message).toContain("vscode, cursor, none");
        } finally {
            writeFileSync(config, original, "utf-8");
        }
    });

    it("embeds every language writekit ships, named in itself", async () => {
        const html = await renderDashboardPage(snapshot, { live: false });
        const locales = embeddedLocales(html);

        expect(locales.languages.map((language) => language.code)).toEqual(supportedLanguages);
        expect(locales.languages.find((language) => language.code === "ar")?.name).toBe("العربية");
        expect(locales.catalogs.en.common.untitledProject).toBe("Untitled project");
        expect(Object.keys(locales.catalogs)).toEqual(supportedLanguages);
    });

    it("lets a project improve a translation and add a language", async () => {
        const locales = join(PROJECT_DIR, "locales");
        mkdirSync(locales, { recursive: true });
        writeFileSync(join(locales, "dashboard.it.json"), JSON.stringify({ overview: { buildAll: "Compila il libro" } }));
        writeFileSync(join(locales, "dashboard.eo.json"), JSON.stringify({ navigation: { overview: "Superrigardo" } }));

        try {
            const embedded = embeddedLocales(await renderDashboardPage(snapshot, { live: false, projectDir: PROJECT_DIR }));
            const shipped = embeddedLocales(await renderDashboardPage(snapshot, { live: false }));

            expect(embedded.catalogs.it.overview.buildAll).toBe("Compila il libro");
            expect(embedded.catalogs.it.overview.building).toBe(shipped.catalogs.it.overview.building);
            expect(embedded.catalogs.it.navigation).toEqual(shipped.catalogs.it.navigation);
            expect(embedded.catalogs.eo.navigation.overview).toBe("Superrigardo");
            expect(embedded.languages[embedded.languages.length - 1]).toEqual({ code: "eo", name: "Esperanto" });
        } finally {
            rmSync(locales, { recursive: true, force: true });
        }
    });

    it("skips a broken project translation with a warning, never breaking the page", async () => {
        const locales = join(PROJECT_DIR, "locales");
        mkdirSync(locales, { recursive: true });
        writeFileSync(join(locales, "dashboard.it.json"), "{ \"overview\": ");
        writeFileSync(join(locales, "dashboard.fr.json"), "[\"not\", \"an object\"]");
        const stderr = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

        try {
            const html = await renderDashboardPage(snapshot, { live: false, projectDir: PROJECT_DIR });
            const shipped = embeddedLocales(await renderDashboardPage(snapshot, { live: false }));
            const warnings = stderr.mock.calls.map((call) => String(call[0]));

            expect(embeddedLocales(html).catalogs).toEqual(shipped.catalogs);
            expect(warnings.some((warning) => warning.includes("dashboard.it.json"))).toBe(true);
            expect(warnings.some((warning) => warning.includes("dashboard.fr.json"))).toBe(true);
        } finally {
            stderr.mockRestore();
            rmSync(locales, { recursive: true, force: true });
        }
    });
});
