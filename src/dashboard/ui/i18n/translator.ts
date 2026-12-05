import type { Catalog } from "./catalog.ts";

/** Values for the `{{placeholders}}` of a text; numbers are written in the language's format, `count` also picks the plural form. */
export type TranslationValues = Record<string, string | number>;

export interface Translator
{
    /** The language the texts are in, e.g. "it". */
    language: string;
    direction: "ltr" | "rtl";
    /** The text of a key such as "overview.chart.title", with its placeholders filled; the key itself when no language has it. */
    translate(key: string, values?: TranslationValues): string;
    /** Like `translate`, but placeholders may also be filled with elements: returns the pieces in order. */
    translateParts<Part>(key: string, values: Record<string, string | number | Part>): (string | Part)[];
    /** True when the language or English has the key. */
    has(key: string, count?: number): boolean;
}

const FALLBACK_LANGUAGE = "en";
const PLACEHOLDER = /\{\{\s*([\w.]+)\s*\}\}/g;
// Languages written right to left, by base code.
const RIGHT_TO_LEFT = new Set(["ar", "fa", "he", "ur", "ps", "sd", "ug", "yi", "dv", "ckb"]);

/** A translator for `language` over the given catalogs: missing keys fall back to English, then to the key itself. */
export function createTranslator(language: string, catalogs: Record<string, Catalog>): Translator
{
    const numberFormat = safeNumberFormat(language);

    const template = (key: string, count: number | undefined): string | undefined => {
        return lookup(catalogs[language], key, count, language) ?? lookup(catalogs[FALLBACK_LANGUAGE], key, count, FALLBACK_LANGUAGE);
    };

    const written = (value: string | number): string => (typeof value === "number" ? numberFormat.format(value) : value);

    const translateParts = <Part>(key: string, values: Record<string, string | number | Part>): (string | Part)[] => {
        const count = typeof values.count === "number" ? values.count : undefined;
        const text = template(key, count) ?? key;
        const parts: (string | Part)[] = [];
        let last = 0;

        for (const match of text.matchAll(PLACEHOLDER)) {
            const index = match.index ?? 0;
            parts.push(text.slice(last, index));
            const value = Object.prototype.hasOwnProperty.call(values, match[1]) ? values[match[1]] : match[0];
            parts.push(typeof value === "string" || typeof value === "number" ? written(value) : value);
            last = index + match[0].length;
        }

        parts.push(text.slice(last));
        return joinText(parts);
    };

    return {
        language,
        direction: textDirection(language),
        translate: (key, values = {}) => translateParts<never>(key, values).join(""),
        translateParts,
        has: (key, count) => template(key, count) !== undefined,
    };
}

/** "rtl" for the languages written right to left (Arabic, Hebrew, Persian…), else "ltr". */
export function textDirection(language: string): "ltr" | "rtl"
{
    return RIGHT_TO_LEFT.has(baseLanguage(language)) ? "rtl" : "ltr";
}

/** "pt-BR" → "pt". */
export function baseLanguage(language: string): string
{
    return language.toLowerCase().split(/[-_]/)[0];
}

/** The text of `key` in one catalog; with a count, the plural form the language uses for it (`key_one`, `key_few`…), else `key`. */
function lookup(catalog: Catalog | undefined, key: string, count: number | undefined, language: string): string | undefined
{
    if (!catalog) {
        return undefined;
    }

    if (count !== undefined) {
        const plural = valueAt(catalog, `${key}_${pluralForm(language, count)}`);

        if (plural !== undefined) {
            return plural;
        }
    }

    return valueAt(catalog, key);
}

function valueAt(catalog: Catalog, key: string): string | undefined
{
    let node: string | Catalog | undefined = catalog;

    for (const part of key.split(".")) {
        if (typeof node !== "object" || !Object.prototype.hasOwnProperty.call(node, part)) {
            return undefined;
        }

        node = node[part];
    }

    return typeof node === "string" ? node : undefined;
}

function pluralForm(language: string, count: number): string
{
    try {
        return new Intl.PluralRules(language).select(count);
    } catch {
        return count === 1 ? "one" : "other";
    }
}

function safeNumberFormat(language: string): Intl.NumberFormat
{
    try {
        return new Intl.NumberFormat(language);
    } catch {
        return new Intl.NumberFormat(FALLBACK_LANGUAGE);
    }
}

/** Adjacent strings merged and empty ones dropped, so a text without elements is one string. */
function joinText<Part>(parts: (string | Part)[]): (string | Part)[]
{
    const joined: (string | Part)[] = [];

    for (const part of parts) {
        const previous = joined[joined.length - 1];

        if (typeof part === "string" && typeof previous === "string") {
            joined[joined.length - 1] = previous + part;
        } else if (part !== "") {
            joined.push(part);
        }
    }

    return joined;
}
