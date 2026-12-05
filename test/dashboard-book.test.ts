import { describe, expect, it } from "vitest";
import { h, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";
import { Book, detailFields, extensionGroups, layoutOverrides, optionGroups } from "../src/dashboard/ui/screens/book/index.ts";
import { BookCover } from "../src/dashboard/ui/components/index.ts";
import { coverAddress, shownCover } from "../src/dashboard/ui/data/index.ts";
import { parseRoute } from "../src/dashboard/ui/navigation/index.ts";
import { bareBookSnapshot, bookSnapshot, novelSnapshot, unreadableBookSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").replace(/ ([.,])(?= |$)/g, "$1");
}

function render(node: VNode, language = "en"): string {
    return renderToString(inLanguage(language === "en" ? english : translatorFor(language), node));
}

function book(snapshot: ProjectSnapshot, live = false, language = "en"): string {
    return render(h(Book, { snapshot, live }), language);
}

/** The HTML of the card whose title is `title`, up to the next card. */
function card(html: string, title: string): string {
    const start = html.indexOf(`>${title}<`);
    expect(start).toBeGreaterThan(-1);
    const end = html.indexOf("<section", start);
    return html.slice(start, end < 0 ? undefined : end);
}

const config = bookSnapshot.book!.config;

describe("book details", () => {
    it("routes #/book to the Book screen", () => {
        expect(parseRoute("#/book")).toEqual({ kind: "book" });
    });

    it("keeps in Details only the settings no other card shows", () => {
        expect(detailFields(config)).toEqual({ type: "novel", language: "en", isbn: "978-0-00-000000-0", cover: "assets/cover art.jpg" });
        expect(detailFields({ title: "Only a title", theme: "default" })).toEqual({});
    });

    it("finds the layout overrides and the options that are set", () => {
        expect(layoutOverrides(config)).toEqual({ margin_inner: "22mm", drop_caps: true });
        expect(layoutOverrides({ layout: {} })).toBeNull();
        expect(layoutOverrides({})).toBeNull();
        expect(optionGroups(config).map((group) => group.key)).toEqual(["type_options", "format_options", "dashboard"]);
        expect(optionGroups({ type_options: {}, dashboard: null, format_options: { epub: {} } }).map((group) => group.key)).toEqual(["format_options"]);
    });

    it("groups the extensions by kind, the builtin ones not in use apart", () => {
        const groups = extensionGroups(bookSnapshot.book!.plugins);

        expect(groups.map((group) => group.kind)).toEqual(["type", "format", "preset", "theme"]);
        expect(groups.map((group) => group.shown.map((plugin) => plugin.name))).toEqual([
            ["novel"],
            ["html", "epub", "pdf", "kindle-kit"],
            ["a5", "pocket-press"],
            ["harbour"],
        ]);
        expect(groups.map((group) => group.builtin.map((plugin) => plugin.name))).toEqual([["essay", "paper"], ["markdown"], [], ["default"]]);
        expect(extensionGroups([])).toEqual([]);
    });
});

describe("book screen", () => {
    const html = book(bookSnapshot);
    const page = text(html);

    it("heads the screen with config.yaml, the book's title, subtitle and authors", () => {
        expect(html).toContain("screen-title--book");
        expect(page).toContain("config.yaml");
        expect(page).toContain("The Salt Road");
        expect(page).toContain("A sample voyage");
        expect(page).toContain("by Sample Author and Second Writer");
    });

    it("shows the settings of config.yaml in Details, never those shown elsewhere", () => {
        const details = text(card(html, "Details"));

        expect(details).toContain("isbn");
        expect(details).toContain("978-0-00-000000-0");
        expect(details).not.toContain("build_formats");
        expect(details).not.toContain("print_preset");
        expect(details).not.toContain("Second Writer");
    });

    it("shows the typography in two columns with where it comes from", () => {
        expect(html).toContain("data-view--columns");
        const typography = text(card(html, "Typography"));
        expect(typography).toContain("Libertinus Serif");
        expect(typography).toContain("Defaults of the project type, changed by style.yaml → typography.");
    });

    it("shows the print preset with its source, its settings and the overrides of config.yaml", () => {
        const layout = text(card(html, "Print layout"));

        expect(layout).toContain("a5");
        expect(layout).toContain("built in");
        expect(layout).toContain("page_size");
        expect(layout).toContain("Overrides in config.yaml");
        expect(layout).toContain("margin_inner");
        expect(layout).toContain("Set with print_preset in config.yaml.");
    });

    it("shows each option under its key", () => {
        const options = text(card(html, "Options"));

        expect(options).toContain("type_options");
        expect(options).toContain("scene_break");
        expect(options).toContain("format_options");
        expect(options).toContain("toc_depth");
        expect(options).toContain("dashboard");
    });

    it("shows the cover on the static copy from the project folder, path segments encoded", () => {
        expect(html).toContain("src=\"../../assets/cover%20art.jpg\"");
        expect(html).toContain("alt=\"Cover of The Salt Road\"");
        expect(html).toContain("loading=\"lazy\"");
        expect(text(card(html, "Cover"))).toContain("assets/cover art.jpg");
    });

    it("shows the cover on a live page from the server, with the snapshot's time", () => {
        const live = book(bookSnapshot, true);

        expect(live).toContain(`src="/files/cover?v=${encodeURIComponent(bookSnapshot.generatedAt)}"`);
        expect(live).not.toContain("../../assets");
    });

    it("shows the theme with its source and the formats, with a link to the builds", () => {
        const theme = card(html, "Theme and formats");

        expect(text(theme)).toContain("harbour");
        expect(text(theme)).toContain("this project");
        expect(text(theme)).toContain("ePub");
        expect(theme).toContain("href=\"#/builds\"");
    });

    it("lists the extensions by kind with their source, marking those in use, the other builtin ones collapsed", () => {
        const extensions = card(html, "Extensions");
        const shown = text(extensions);

        expect(shown).toContain("Types");
        expect(shown).toContain("Formats");
        expect(shown).toContain("Presets");
        expect(shown).toContain("Themes");
        expect(shown).toContain("kindle-kit");
        expect(shown).toContain("npm package");
        expect(shown).toContain("pocket-press");
        expect(shown).toContain("in use");
        expect(extensions).toContain("<details");
        expect(shown).toContain("Built in (2)");
        expect(shown).toContain("Extensions come from the project's own folders or from npm packages.");
    });

    it("leaves out the cards with nothing to show and draws a cover when there is none", () => {
        const bare = book(bareBookSnapshot);
        const shown = text(bare);

        expect(shown).not.toContain("Details");
        expect(shown).not.toContain("Typography");
        expect(shown).not.toContain("Options");
        expect(shown).not.toContain("Overrides in");
        expect(shown).toContain("No cover image. Set cover in config.yaml.");
        expect(bare).toContain("cover--drawn");
        expect(bare).not.toContain("<img");
        expect(bare).not.toContain("<details");
    });

    it("says calmly why there is nothing to show when config.yaml cannot be read", () => {
        const unreadable = book(unreadableBookSnapshot);

        expect(text(unreadable)).toContain("The book's details are not available while config.yaml cannot be read.");
        expect(unreadable).toContain("href=\"#/problems\"");
        expect(unreadable).not.toContain("class=\"book__columns\"");
    });

    it("speaks Italian", () => {
        const italian = text(book(bookSnapshot, false, "it"));

        expect(italian).toContain("Impaginazione di stampa");
        expect(italian).toContain("Modifiche in config.yaml");
        expect(italian).toContain("Integrati (2)");
        expect(italian).toContain("Copertina");
    });

    it("speaks Arabic, keeping file names left to right", () => {
        const arabic = book(bookSnapshot, false, "ar");

        expect(text(arabic)).toContain("تخطيط الطباعة");
        expect(text(arabic)).toContain("الإضافات");
        expect(arabic).toContain("<span dir=\"ltr\">config.yaml</span>");
    });
});

describe("cover", () => {
    it("is the server's address on a live page and the file next to build/ on the static copy", () => {
        expect(coverAddress("assets/cover.jpg", true, "2026-12-04T14:32:00")).toBe("/files/cover?v=2026-12-04T14%3A32%3A00");
        expect(coverAddress("assets/my cover#1.jpg", false, "x")).toBe("../../assets/my%20cover%231.jpg");
    });

    it("falls back to the drawn cover when the image fails to load", () => {
        expect(shownCover("/files/cover?v=1", null)).toBe("/files/cover?v=1");
        expect(shownCover("/files/cover?v=1", "/files/cover?v=1")).toBeNull();
        // A new snapshot gives a new address: the image is tried again.
        expect(shownCover("/files/cover?v=2", "/files/cover?v=1")).toBe("/files/cover?v=2");
        expect(shownCover(null, null)).toBeNull();
    });

    it("shows the image in the sidebar and the overview when the project has a cover, the drawn one otherwise", () => {
        const withCover = render(h(BookCover, { cover: "assets/cover.jpg", live: false, version: "v", title: "The Salt Road", author: "Sample Author", size: "small" }));
        const without = render(h(BookCover, { cover: null, live: false, version: "v", title: "The Salt Road", author: "Sample Author", size: "large" }));

        expect(withCover).toContain("<img");
        expect(withCover).toContain("cover--small");
        expect(withCover).toContain("src=\"../../assets/cover.jpg\"");
        expect(without).not.toContain("<img");
        expect(without).toContain("cover--large");
        expect(novelSnapshot.book).toBeNull();
    });
});
