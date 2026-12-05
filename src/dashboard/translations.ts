import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { nativeNames, supportedLanguages } from "../support/i18n.js";

/** One language's dashboard texts: nested groups of strings, as in an i18next JSON file. */
export interface TranslationCatalog
{
    [key: string]: unknown;
}

/** What the page embeds: the languages of the picker in order, and each one's texts. */
export interface DashboardTranslations
{
    languages: { code: string; name: string }[];
    catalogs: Record<string, TranslationCatalog>;
}

const PROJECT_LOCALES_FOLDER = "locales";
const PROJECT_FILE = /^dashboard\.([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)\.json$/;

/**
 * The dashboard's translations shipped with writekit, each merged key by key with the project's own
 * `locales/dashboard.<code>.json` when `projectDir` is given; a project file for another code adds that language.
 */
export async function loadDashboardTranslations(projectDir?: string, warn: (message: string) => void = writeWarning): Promise<DashboardTranslations>
{
    const catalogs = await readShippedCatalogs();

    if (projectDir) {
        for (const [code, catalog] of await readProjectCatalogs(projectDir, warn)) {
            catalogs.set(code, mergeCatalogs(catalogs.get(code) ?? {}, catalog));
        }
    }

    const codes = [...catalogs.keys()].sort(byShippedOrderThenCode);

    return {
        languages: codes.map((code) => ({ code, name: languageName(code) })),
        catalogs: Object.fromEntries(codes.map((code) => [code, catalogs.get(code) ?? {}])),
    };
}

/** `extra` laid over `base`: groups merged deeply, any other value replaced. */
export function mergeCatalogs(base: TranslationCatalog, extra: TranslationCatalog): TranslationCatalog
{
    const merged: TranslationCatalog = { ...base };

    for (const [key, value] of Object.entries(extra)) {
        const current = merged[key];
        merged[key] = isCatalog(current) && isCatalog(value) ? mergeCatalogs(current, value) : value;
    }

    return merged;
}

/** The JSON files next to the compiled page: dist/dashboard/locales/<code>.json. */
async function readShippedCatalogs(): Promise<Map<string, TranslationCatalog>>
{
    const folder = fileURLToPath(new URL("./locales/", import.meta.url));
    const catalogs = new Map<string, TranslationCatalog>();
    let names: string[];

    try {
        names = await readdir(folder);
    } catch {
        throw new Error(`The dashboard translations are missing: ${folder} does not exist. Run \`npm run build\` in the writekit package.`);
    }

    for (const name of names.filter((file) => file.endsWith(".json"))) {
        catalogs.set(name.slice(0, -".json".length), JSON.parse(await readFile(join(folder, name), "utf-8")) as TranslationCatalog);
    }

    return catalogs;
}

/** The project's `locales/dashboard.<code>.json` files that parse to an object; the others are skipped with a warning. */
async function readProjectCatalogs(projectDir: string, warn: (message: string) => void): Promise<[string, TranslationCatalog][]>
{
    const folder = join(projectDir, PROJECT_LOCALES_FOLDER);
    let names: string[];

    try {
        names = await readdir(folder);
    } catch {
        return [];
    }

    const catalogs: [string, TranslationCatalog][] = [];

    for (const name of names.sort()) {
        const match = name.match(PROJECT_FILE);

        if (!match) {
            continue;
        }

        const path = join(folder, name);

        try {
            const parsed: unknown = JSON.parse(stripByteOrderMark(await readFile(path, "utf-8")));

            if (!isCatalog(parsed)) {
                throw new Error("the file must hold one JSON object of texts");
            }

            catalogs.push([match[1], parsed]);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            warn(`writekit: skipped the dashboard translation ${path}: ${reason}. Fix the JSON (see docs/dashboard-translations.md) and build again.`);
        }
    }

    return catalogs;
}

function isCatalog(value: unknown): value is TranslationCatalog
{
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** The languages writekit ships first, in its order, then any other by code. */
function byShippedOrderThenCode(first: string, second: string): number
{
    const rank = (code: string) => {
        const index = supportedLanguages.indexOf(code);
        return index === -1 ? supportedLanguages.length : index;
    };

    return rank(first) - rank(second) || first.localeCompare(second);
}

/** A language named in itself: writekit's own names, else what Intl knows ("eo" → "Esperanto"), else the code. */
function languageName(code: string): string
{
    if (nativeNames[code]) {
        return nativeNames[code];
    }

    try {
        const name = new Intl.DisplayNames([code], { type: "language" }).of(code);

        if (name && name !== code) {
            return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
        }
    } catch {
        // An unknown or invalid tag: the code is the best name there is.
    }

    return code;
}

/** Editors on Windows may save JSON with a byte order mark, which JSON.parse refuses. */
function stripByteOrderMark(text: string): string
{
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function writeWarning(message: string): void
{
    process.stderr.write(`${message}\n`);
}
