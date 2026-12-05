import type { Translation, TranslationFile } from "../../data/index.ts";

export type FileState = TranslationFile["status"];

/** What the file list shows: every file, or the files in one state other than translated. */
export type StateFilter = "all" | Exclude<FileState, "translated">;

/** The filters in the order the pills show them. */
export const STATE_FILTERS: StateFilter[] = ["all", "outdated", "untranslated", "missing-source"];

/** The name a translation has in the address: its language, or its folder's name when translation.yaml gives none. */
export function translationKey(translation: Translation): string
{
    return translation.language || translation.directory.slice(translation.directory.lastIndexOf("/") + 1);
}

/** The translation the address names, else the first one; undefined when there is none. */
export function selectedTranslation(translations: Translation[], key: string | undefined): Translation | undefined
{
    return translations.find((translation) => translationKey(translation) === key) ?? translations[0];
}

/** The share of files translated, 0 to 100, rounded down so 100 means every file. */
export function translatedPercent(translation: Translation): number
{
    const { total, translated } = translation.files;
    return total === 0 ? 0 : Math.floor((translated / total) * 100);
}

/** How many files are in `state`; "all" counts every file. */
export function stateCount(items: TranslationFile[], filter: StateFilter): number
{
    return filter === "all" ? items.length : items.filter((item) => item.status === filter).length;
}

/** The filters worth offering: "All" and each state that occurs; none when every file is translated. */
export function availableFilters(items: TranslationFile[]): StateFilter[]
{
    const present = STATE_FILTERS.filter((filter) => filter !== "all" && stateCount(items, filter) > 0);
    return present.length > 0 ? ["all", ...present] : [];
}

/** The files the filter keeps, in their order. */
export function filterFiles(items: TranslationFile[], filter: StateFilter): TranslationFile[]
{
    return filter === "all" ? items : items.filter((item) => item.status === filter);
}

/** A file's title, else its file name without extension. */
export function fileTitle(item: TranslationFile): string
{
    return item.title.trim() || item.path.slice(item.path.lastIndexOf("/") + 1).replace(/\.md$/i, "");
}
