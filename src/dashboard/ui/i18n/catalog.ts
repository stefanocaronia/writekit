/** One language's translations as in its i18next JSON file: nested groups of strings. */
export interface Catalog
{
    [key: string]: string | Catalog;
}

/** A language the page offers, with its own name for the picker. */
export interface LanguageOption
{
    code: string;
    name: string;
}

/** What the page carries in `<script type="application/json" id="writekit-locales">`. */
export interface EmbeddedLocales
{
    languages: LanguageOption[];
    catalogs: Record<string, Catalog>;
}

const LOCALES_ELEMENT_ID = "writekit-locales";

/** The translations the page carries; none when the element is missing or broken, so the page still shows its keys. */
export function readEmbeddedLocales(): EmbeddedLocales
{
    const element = document.getElementById(LOCALES_ELEMENT_ID);

    try {
        const parsed = JSON.parse(element?.textContent ?? "") as Partial<EmbeddedLocales>;
        return { languages: parsed.languages ?? [], catalogs: parsed.catalogs ?? {} };
    } catch {
        return { languages: [], catalogs: {} };
    }
}
