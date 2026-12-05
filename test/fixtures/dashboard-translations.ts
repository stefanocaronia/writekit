import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { h, type VNode } from "preact";
import { createTranslator, TranslatorContext, type Catalog, type Translator } from "../../src/dashboard/ui/i18n/index.ts";

const LOCALES_DIR = join(process.cwd(), "src", "dashboard", "locales");

/** Every translation file writekit ships, by language code. */
export const catalogs: Record<string, Catalog> = Object.fromEntries(
    readdirSync(LOCALES_DIR)
        .filter((name) => name.endsWith(".json"))
        .map((name) => [name.replace(/\.json$/, ""), JSON.parse(readFileSync(join(LOCALES_DIR, name), "utf-8")) as Catalog]),
);

export function translatorFor(language: string, own: Record<string, Catalog> = catalogs): Translator {
    return createTranslator(language, own);
}

export const english = translatorFor("en");

/** A component rendered in a language, as the app's provider would. */
export function inLanguage(translator: Translator, node: VNode): VNode {
    return h(TranslatorContext.Provider, { value: translator }, node);
}
