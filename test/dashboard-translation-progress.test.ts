import { describe, expect, it } from "vitest";
import { h } from "preact";
import { renderToString } from "preact-render-to-string";
import {
    Translations,
    availableFilters,
    fileTitle,
    filterFiles,
    selectedTranslation,
    stateCount,
    translatedPercent,
    translationKey,
} from "../src/dashboard/ui/screens/translations/index.ts";
import { parseRoute, translationsHref } from "../src/dashboard/ui/navigation/index.ts";
import { singleTranslationSnapshot, translationOfSnapshot, translationsSnapshot, novelSnapshot } from "./fixtures/dashboard-snapshots";
import { english, inLanguage, translatorFor } from "./fixtures/dashboard-translations";
import type { ProjectSnapshot } from "../src/snapshot/index";

function text(html: string): string {
    return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").replace(/ ([.,])(?= |$)/g, "$1");
}

function translations(snapshot: ProjectSnapshot, language?: string, uiLanguage = "en"): string {
    return renderToString(inLanguage(uiLanguage === "en" ? english : translatorFor(uiLanguage), h(Translations, { snapshot, language, onSelect: () => {} })));
}

const [german, italian] = translationsSnapshot.translations;

describe("translation progress", () => {
    it("reads the translation from the address and writes it back encoded", () => {
        expect(parseRoute("#/translations")).toEqual({ kind: "translations" });
        expect(parseRoute("#/translations/it")).toEqual({ kind: "translations", language: "it" });
        expect(parseRoute("#/translations/pt-BR")).toEqual({ kind: "translations", language: "pt-BR" });
        expect(translationsHref("pt BR")).toBe("#/translations/pt%20BR");
    });

    it("names a translation by its language, else its folder, and selects the one the address names, else the first", () => {
        expect(translationKey(italian)).toBe("it");
        expect(translationKey({ ...italian, language: "" })).toBe("it");
        expect(translationKey({ ...italian, language: "", directory: "translations/italiano" })).toBe("italiano");
        expect(selectedTranslation(translationsSnapshot.translations, "it")).toBe(italian);
        expect(selectedTranslation(translationsSnapshot.translations, "fr")).toBe(german);
        expect(selectedTranslation(translationsSnapshot.translations, undefined)).toBe(german);
        expect(selectedTranslation([], "it")).toBeUndefined();
    });

    it("rounds the translated share down, so 100 means every file", () => {
        expect(translatedPercent(italian)).toBe(40);
        expect(translatedPercent(german)).toBe(100);
        expect(translatedPercent({ ...italian, files: { ...italian.files, total: 3, translated: 2 } })).toBe(66);
        expect(translatedPercent({ ...italian, files: { ...italian.files, total: 0, translated: 0 } })).toBe(0);
    });

    it("offers a filter for each state that occurs, none when every file is translated", () => {
        expect(availableFilters(italian.items)).toEqual(["all", "outdated", "untranslated", "missing-source"]);
        expect(availableFilters(italian.items.filter((item) => item.status !== "outdated"))).toEqual(["all", "untranslated", "missing-source"]);
        expect(availableFilters(german.items)).toEqual([]);
        expect(stateCount(italian.items, "all")).toBe(5);
        expect(stateCount(italian.items, "outdated")).toBe(1);
        expect(filterFiles(italian.items, "untranslated").map((item) => item.title)).toEqual(["Il traghettatore"]);
        expect(filterFiles(italian.items, "all")).toBe(italian.items);
    });

    it("titles a file by its title, else its file name", () => {
        expect(fileTitle(italian.items[0])).toBe("Il porto");
        expect(fileTitle(italian.items[4])).toBe("06-the-wreck");
    });
});

describe("translations screen", () => {
    it("offers one button per translation with its percent, the selected one pressed", () => {
        const html = translations(translationsSnapshot, "it");
        const page = text(html);

        expect(page).toContain("translations/ · 2 languages");
        expect(html).toContain("aria-label=\"Choose a translation\"");
        expect(page).toContain("German 100%");
        expect(page).toContain("Italian 40%");
        expect(html).toMatch(/aria-pressed="true"[^>]*>\s*<span>Italian/);
        expect(html).toMatch(/aria-pressed="false"[^>]*>\s*<span>German/);
    });

    it("sums up the selected translation in tiles", () => {
        const page = text(translations(translationsSnapshot, "it"));

        expect(page).toContain("Translated 2 of 5 40%");
        expect(page).toContain("Out of date 1");
        expect(page).toContain("Not translated 1");
        expect(page).toContain("Missing source 1");
        expect(page).toContain("Glossary 6 of 12 terms");
    });

    it("lists every file with its state and offers a filter for each state that occurs", () => {
        const html = translations(translationsSnapshot, "it");
        const page = text(html);

        expect(page).toContain("Il porto manuscript/01-il-porto.md Translated");
        expect(page).toContain("Bassa marea manuscript/03-bassa-marea.md Out of date");
        expect(page).toContain("Il traghettatore manuscript/04-il-traghettatore.md Not translated");
        expect(page).toContain("06-the-wreck manuscript/06-the-wreck.md Missing source");
        expect(html).toContain("aria-label=\"Filter by status\"");
        expect(page).toContain("All 5 Out of date 1 Not translated 1 Missing source 1");
        expect(page).toContain("Showing 5 of 5");
        expect(page).toContain("In translations/it/, run wk translate status, wk translate verify, and wk translate sync.");
    });

    it("offers no filter and says there is no glossary for a complete translation without one", () => {
        const html = translations(translationsSnapshot, "de");
        const page = text(html);

        expect(page).toContain("Translated 2 of 2 100%");
        expect(page).toContain("Glossary No glossary");
        expect(html).not.toContain("Filter by status");
        expect(page).toContain("translations/de/");
    });

    it("names the only translation in a heading instead of buttons", () => {
        const html = translations(singleTranslationSnapshot, undefined);

        expect(text(html)).toContain("translations/ · 1 language");
        expect(text(html)).toContain("Italian (it)");
        expect(html).not.toContain("Choose a translation");
    });

    it("tells a translation what it translates and where to follow every translation", () => {
        const page = text(translations(translationOfSnapshot, undefined));

        expect(page).toContain("Translation of ../../");
        expect(page).toContain("This project is a translation");
        expect(page).toContain("Source project ../../");
        expect(page).toContain("Source language English (en)");
        expect(page).toContain("Target language Italian (it)");
        expect(page).toContain("Open the source project's dashboard to follow every translation.");
        expect(page).not.toContain("No translations yet.");
    });

    it("says calmly how to start when there is no translation", () => {
        const page = text(translations(novelSnapshot, undefined));

        expect(page).toContain("No translations yet.");
        expect(page).toContain("wk translate init creates one in translations/.");
    });

    it("speaks Italian", () => {
        const page = text(translations(translationsSnapshot, "it", "it"));

        expect(page).toContain("translations/ · 2 lingue");
        expect(page).toContain("Originale mancante");
        expect(page).toContain("6 di 12 termini");
        expect(page).toContain("5 di 5 visualizzati");
    });

    it("speaks Arabic, keeping paths left to right", () => {
        const html = translations(translationsSnapshot, "it", "ar");

        expect(text(html)).toContain("المصدر مفقود");
        expect(text(html)).toContain("المسرد");
        expect(html).toContain("<span dir=\"ltr\">translations/</span>");
        expect(html).toContain("dir=\"ltr\">manuscript/01-il-porto.md</span>");
    });
});
