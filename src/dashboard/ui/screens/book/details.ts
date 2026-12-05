import type { BookExtension } from "../../data/index.ts";

/** Keys of config.yaml the Book screen shows in their own place: the header, the cover, theme and formats, print layout, options. */
const KEYS_SHOWN_ELSEWHERE = new Set(["title", "subtitle", "author", "build_formats", "theme", "print_preset", "layout", "type_options", "format_options", "dashboard"]);

/** The settings the Options card shows, each under its own key, in this order. */
export const OPTION_KEYS = ["type_options", "format_options", "dashboard"] as const;

const EXTENSION_KINDS: BookExtension["kind"][] = ["type", "format", "preset", "theme"];

/** config.yaml as written, without the keys the screen shows elsewhere; empty when nothing else is set. */
export function detailFields(config: Record<string, unknown>): Record<string, unknown>
{
    return Object.fromEntries(Object.entries(config).filter(([key]) => !KEYS_SHOWN_ELSEWHERE.has(key)));
}

/** The per-project overrides of the print preset, `layout` in config.yaml, when it has any. */
export function layoutOverrides(config: Record<string, unknown>): Record<string, unknown> | null
{
    const layout = config.layout;
    return isFilledMapping(layout) ? layout : null;
}

/** The option settings config.yaml has, by key, in the Options card's order; values that are empty are left out. */
export function optionGroups(config: Record<string, unknown>): { key: string; value: unknown }[]
{
    return OPTION_KEYS
        .filter((key) => Object.prototype.hasOwnProperty.call(config, key) && !isEmptyValue(config[key]))
        .map((key) => ({ key, value: config[key] }));
}

/** The extensions of one kind: those that stand out (from the project or a package, or in use) and the other builtin ones. */
export interface ExtensionGroup
{
    kind: BookExtension["kind"];
    shown: BookExtension[];
    /** Builtin extensions not in use: collapsed behind "Built in (n)". */
    builtin: BookExtension[];
}

/** The extensions by kind (types, formats, presets, themes), kinds without any left out. */
export function extensionGroups(plugins: BookExtension[]): ExtensionGroup[]
{
    return EXTENSION_KINDS
        .map((kind) => {
            const ofKind = plugins.filter((plugin) => plugin.kind === kind);
            return {
                kind,
                shown: ofKind.filter((plugin) => plugin.source !== "builtin" || plugin.active),
                builtin: ofKind.filter((plugin) => plugin.source === "builtin" && !plugin.active),
            };
        })
        .filter((group) => group.shown.length + group.builtin.length > 0);
}

export function isFilledMapping(value: unknown): value is Record<string, unknown>
{
    return value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length > 0;
}

function isEmptyValue(value: unknown): boolean
{
    if (value === null || value === undefined || value === "") {
        return true;
    }

    if (Array.isArray(value)) {
        return value.length === 0;
    }

    return typeof value === "object" && Object.keys(value).length === 0;
}
