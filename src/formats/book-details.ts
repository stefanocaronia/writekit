import { relative, sep } from "node:path";
import { loadConfig, resolveCover, type BookConfig } from "../project/parse.js";
import { allTypeNames, hasType, loadType, resolveTypeFile } from "../project/project-type.js";
import { listThemes, resolveThemeLocation } from "../support/theme.js";
import { loadTypography } from "../support/typography.js";
import { allFormatNames, formatSource, resolveConfiguredFormats } from "./format-registry.js";
import { DEFAULT_PRESET, listPresetSources, presetSource, resolvePrintPreset } from "./print-presets.js";

/** Where an extension comes from: shipped with writekit, a folder of the project, or an npm package in node_modules. */
export type ExtensionSource = "builtin" | "project" | "package";

/** One type, format, preset or theme available to the project. */
export interface BookExtension {
    kind: "type" | "format" | "preset" | "theme";
    name: string;
    source: ExtensionSource;
    /** True for the one this project uses (its type, theme, preset, each configured format). */
    active: boolean;
}

/** How the book is set up and what it is built with, as `wk build` resolves it. */
export interface BookDetails {
    /** config.yaml as written (a mapping), JSON-safe. */
    config: Record<string, unknown>;
    /** Project-relative path of the cover image the build would use, or null. */
    cover: string | null;
    /** The typography the build resolves (type defaults + style.yaml overrides), as a flat mapping. */
    typography: Record<string, unknown> | null;
    /** The theme in use and where it comes from. */
    theme: { name: string; source: ExtensionSource } | null;
    /** The print preset in use, resolved: its name, where it comes from and its settings (page size, margins, layout flags…). */
    printPreset: { name: string; source: ExtensionSource; settings: Record<string, unknown> } | null;
    /** Formats `wk build` produces for this project (config or default). */
    buildFormats: string[];
    /** Every extension available to this project. */
    plugins: BookExtension[];
}

const DEFAULT_TYPE = "novel";

const sources: Record<"builtin" | "local" | "package", ExtensionSource> = {
    builtin: "builtin",
    local: "project",
    package: "package",
};

/**
 * Reads the book's settings without writing anything. Throws when config.yaml cannot be read as a mapping;
 * any other part that cannot be resolved is null (or empty) on its own.
 */
export async function loadBookDetails(projectDir: string): Promise<BookDetails> {
    const config = await loadConfig(projectDir);

    if (config === null || typeof config !== "object" || Array.isArray(config)) {
        throw new Error("config.yaml is not a mapping of settings.");
    }

    const typeName = textOf(config.type) || DEFAULT_TYPE;
    const typeKnown = await orFallback(() => hasType(typeName, projectDir), false);
    const defaultPreset = typeKnown ? await orFallback(async () => (await loadType(typeName, projectDir)).default_preset, undefined) : undefined;
    const theme = await orFallback(() => bookTheme(config, projectDir), null);
    const printPreset = await orFallback(() => bookPrintPreset(config, defaultPreset, projectDir), null);
    const buildFormats = await orFallback(() => resolveConfiguredFormats(projectDir, config.build_formats), []);
    const active = { type: typeKnown ? typeName : null, theme, printPreset, buildFormats };

    return {
        config: jsonSafe(config) as Record<string, unknown>,
        cover: await orFallback(() => coverPath(projectDir, config), null),
        typography: await orFallback(async () => jsonSafe(await loadTypography(projectDir)) as Record<string, unknown>, null),
        theme,
        printPreset,
        buildFormats,
        plugins: await orFallback(() => availableExtensions(projectDir, active), []),
    };
}

/** The value of `load`, or `fallback` when it throws: one part that cannot be resolved must not hide the others. */
async function orFallback<T>(load: () => Promise<T>, fallback: T): Promise<T> {
    try {
        return await load();
    } catch {
        return fallback;
    }
}

async function coverPath(projectDir: string, config: BookConfig): Promise<string | null> {
    const cover = await resolveCover(projectDir, { ...config, cover: textOf(config.cover) || undefined });
    return cover === null ? null : relative(projectDir, cover).split(sep).join("/");
}

async function bookTheme(config: BookConfig, projectDir: string): Promise<BookDetails["theme"]> {
    const theme = await resolveThemeLocation(textOf(config.theme) || undefined, projectDir);
    return { name: theme.name, source: sources[theme.location] };
}

/** The preset `resolvePrintPreset` uses: the configured one, else the type's default, else the default; an unknown one falls back to the default. */
async function bookPrintPreset(config: BookConfig, defaultPreset: string | undefined, projectDir: string): Promise<BookDetails["printPreset"]> {
    const name = config.print_preset ?? defaultPreset ?? DEFAULT_PRESET;
    const found = await presetSource(name, projectDir) ?? { key: DEFAULT_PRESET, source: "builtin" as const };
    const settings = await resolvePrintPreset(config, defaultPreset, projectDir);
    return { name: found.key, source: sources[found.source], settings: jsonSafe(settings) as Record<string, unknown> };
}

interface ActiveExtensions {
    type: string | null;
    theme: BookDetails["theme"];
    printPreset: BookDetails["printPreset"];
    buildFormats: string[];
}

/** The types, formats, presets and themes the registries know for this project, in that order. */
async function availableExtensions(projectDir: string, active: ActiveExtensions): Promise<BookExtension[]> {
    const extensions: BookExtension[] = [];

    for (const name of await allTypeNames(projectDir)) {
        const resolved = await resolveTypeFile(name, projectDir);
        if (resolved) {
            extensions.push({ kind: "type", name, source: sources[resolved.source], active: name === active.type });
        }
    }

    for (const name of await allFormatNames(projectDir)) {
        const source = await formatSource(name, projectDir);
        if (source) {
            extensions.push({ kind: "format", name, source: sources[source], active: active.buildFormats.includes(name) });
        }
    }

    for (const { key, source } of await listPresetSources(projectDir)) {
        const isActive = key === active.printPreset?.name && sources[source] === active.printPreset.source;
        extensions.push({ kind: "preset", name: key, source: sources[source], active: isActive });
    }

    for (const theme of await listThemes(projectDir)) {
        const isActive = theme.folder === active.theme?.name && sources[theme.location] === active.theme.source;
        extensions.push({ kind: "theme", name: theme.folder, source: sources[theme.location], active: isActive });
    }

    return extensions;
}

/** The value as JSON would carry it: no Date, undefined or function left. */
function jsonSafe(value: unknown): unknown {
    return JSON.parse(JSON.stringify(value)) as unknown;
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}
