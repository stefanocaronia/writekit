import { baseLanguage, textDirection } from "./translator.ts";

/** Where the person's earlier choice is kept in `localStorage`. */
export const languageStorageKey = "writekit.dashboard.language";

const DEFAULT_LANGUAGE = "en";

/** Everything the choice looks at, read from the page by the caller. */
export interface LanguageSources
{
    /** `?lang=` in the page's address: forces a language, for a preview. */
    requested?: string | null;
    /** The language picked before and saved. */
    stored?: string | null;
    /** `navigator.languages`, most wanted first. */
    preferred?: readonly string[];
    /** The project's `language` from config.yaml. */
    project?: string | null;
}

/**
 * The language to show, the first that has a translation of: the address's `?lang=`, the saved choice,
 * the browser's languages in order, the project's language; English otherwise.
 */
export function chooseLanguage(available: readonly string[], sources: LanguageSources): string
{
    const candidates = [sources.requested, sources.stored, ...(sources.preferred ?? []), sources.project];

    for (const candidate of candidates) {
        const match = candidate ? matchLanguage(available, candidate) : undefined;

        if (match) {
            return match;
        }
    }

    return DEFAULT_LANGUAGE;
}

/** `?lang=it` → "it"; null when the address has none. */
export function requestedLanguage(search: string): string | null
{
    return new URLSearchParams(search).get("lang");
}

/** The saved choice; null when there is none or the storage cannot be read (private mode, a file page that forbids it). */
export function readStoredLanguage(storage: () => Pick<Storage, "getItem"> | undefined): string | null
{
    try {
        return storage()?.getItem(languageStorageKey) ?? null;
    } catch {
        return null;
    }
}

/** Remembers the choice; a storage that refuses is ignored. */
export function storeLanguage(storage: () => Pick<Storage, "setItem"> | undefined, language: string): void
{
    try {
        storage()?.setItem(languageStorageKey, language);
    } catch {
        // The choice then lasts until the page is closed.
    }
}

/** Sets `lang` and `dir` on the root element, `<html>` in the page. */
export function applyDocumentLanguage(root: { lang: string; dir: string }, language: string): void
{
    root.lang = language;
    root.dir = textDirection(language);
}

/** The available code for a wanted one: the exact code, else its base code ("pt-BR" → "pt"). */
function matchLanguage(available: readonly string[], wanted: string): string | undefined
{
    const lower = wanted.toLowerCase();
    return available.find((code) => code.toLowerCase() === lower) ?? available.find((code) => code.toLowerCase() === baseLanguage(lower));
}
