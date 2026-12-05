/** The initials of a name for an avatar: "Mara Voss" → "MV", "Capt. Dunmore" → "CD", "Ann" → "A". */
export function initials(name: string): string
{
    const words = name.split(/\s+/).map((word) => word.replace(/[^\p{L}\p{N}]/gu, "")).filter((word) => word.length > 0);

    if (words.length === 0) {
        return "?";
    }

    const first = words[0].charAt(0);
    const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
    return `${first}${last}`.toUpperCase();
}

/** A language code in words of `displayLanguage` where the browser knows it: ("en", "it") → "inglese"; otherwise the code itself. */
export function languageName(code: string, displayLanguage: string): string
{
    if (!code) {
        return "";
    }

    try {
        if (typeof Intl.DisplayNames === "function") {
            return new Intl.DisplayNames([displayLanguage, "en"], { type: "language" }).of(code) ?? code;
        }
    } catch {
        // An invalid language tag: show it as written.
    }

    return code;
}

/** A language in words with its code, "English (en)"; only the code when the browser has no name for it. */
export function languageWithCode(code: string, displayLanguage: string): string
{
    const name = languageName(code, displayLanguage);
    return name && name !== code ? `${name} (${code})` : code;
}

/** Names joined as the language joins a list: "A", "A and B", "A, B, and C" in English, "A, B e C" in Italian. */
export function joinNames(names: string[], language: string): string
{
    if (names.length <= 1) {
        return names.join("");
    }

    try {
        return new Intl.ListFormat(language, { type: "conjunction" }).format(names);
    } catch {
        return names.join(", ");
    }
}

/** One piece of a list as the language writes it: an item, or the words and commas between items. */
export interface ListPart
{
    value: string;
    item: boolean;
}

/** A list in pieces, so the items can be marked up: ["a/", " or ", "b/"] for alternatives in English. */
export function listParts(items: string[], language: string, type: "conjunction" | "disjunction"): ListPart[]
{
    try {
        return new Intl.ListFormat(language, { type }).formatToParts(items).map((part) => ({ value: part.value, item: part.type === "element" }));
    } catch {
        return items.flatMap((value, index) => (index === 0 ? [{ value, item: true }] : [{ value: ", ", item: false }, { value, item: true }]));
    }
}
