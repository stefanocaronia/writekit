import { readFile, readdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { dirExists, fileExists } from "../support/fs-utils.js";
import {
    findInstalledPluginPackage,
    listInstalledPluginPackages,
    packageWritekitConfig,
    resolvePluginPackageFile,
} from "../support/plugin-packages.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TYPES_DIR = join(__dirname, "..", "types");

export interface SampleFile {
    frontmatter?: Record<string, unknown>;
    body: string;
}

export interface ReferenceTarget {
    /** Folder(s) whose entries the field must name. */
    to: string[];
    /** Word used in the message; defaults to the field name. */
    label: string;
}

export interface FrontmatterSchema {
    required: string[];
    optional: string[];
    /** Frontmatter field that identifies an entry of this folder, e.g. "name". */
    key?: string;
    /** Field → folders it must point to. */
    references?: Record<string, ReferenceTarget>;
    /** Name shown for this folder's entries, e.g. "Characters". */
    label?: string;
    /** Icon name a reader such as the dashboard may show next to the label. */
    icon?: string;
}

export type Section = "cover" | "title_page" | "title_block" | "abstract" | "toc" | "content" | "backcover" | "about" | "colophon" | "bibliography";

export interface TypeFeatures {
    show_chapter_author: boolean;  // show per-chapter author in TOC and headings (collection)
    supports_parts: boolean;       // allow manuscript/part-NN/ directories
}

const DEFAULT_FEATURES: TypeFeatures = {
    show_chapter_author: false,
    supports_parts: true,
};

export interface ProjectType {
    name: string;
    description: string;
    sections: Section[];
    features: TypeFeatures;
    default_preset?: string;
    config_extra?: Record<string, Record<string, unknown>>;
    dirs: string[];
    files: string[];
    add_commands: string[];
    reports: string[];
    schemas: Record<string, FrontmatterSchema>;
    sample_files: Record<string, SampleFile>;
}

export function hasSection(typeDef: ProjectType, section: Section): boolean {
    return typeDef.sections.includes(section);
}

const BUILTIN_TYPES = ["novel", "collection", "essay", "paper"] as const;
export type TypeName = (typeof BUILTIN_TYPES)[number];

export function isValidType(name: string): name is TypeName {
    return BUILTIN_TYPES.includes(name as TypeName);
}

export function builtinTypeNames(): readonly string[] {
    return BUILTIN_TYPES;
}

function folderList(value: unknown): string[] {
    const entries = Array.isArray(value) ? value : [value];
    return entries.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0);
}

/** Accepts `field: folder`, `field: [folders]` or `field: { to, label }`. */
function normalizeReference(field: string, raw: unknown): ReferenceTarget | null {
    const isObject = raw !== null && typeof raw === "object" && !Array.isArray(raw);
    const spec = isObject ? raw as Record<string, unknown> : { to: raw };
    const to = folderList(spec.to);
    if (to.length === 0) return null;
    const label = typeof spec.label === "string" && spec.label.trim() ? spec.label : field;
    return { to, label };
}

function normalizeSchema(raw: unknown): FrontmatterSchema {
    const schema = (raw ?? {}) as Record<string, unknown>;
    const normalized: FrontmatterSchema = {
        required: Array.isArray(schema.required) ? schema.required as string[] : [],
        optional: Array.isArray(schema.optional) ? schema.optional as string[] : [],
    };
    if (typeof schema.key === "string" && schema.key.trim()) {
        normalized.key = schema.key;
    }
    if (typeof schema.label === "string" && schema.label.trim()) {
        normalized.label = schema.label.trim();
    }
    if (typeof schema.icon === "string" && schema.icon.trim()) {
        normalized.icon = schema.icon.trim();
    }
    const references = schema.references;
    if (references !== null && typeof references === "object" && !Array.isArray(references)) {
        const targets: Record<string, ReferenceTarget> = {};
        for (const [field, target] of Object.entries(references)) {
            const reference = normalizeReference(field, target);
            if (reference) targets[field] = reference;
        }
        normalized.references = targets;
    }
    return normalized;
}

async function loadTypeFromFile(typeFile: string): Promise<ProjectType> {
    const raw = await readFile(typeFile, "utf-8");
    const parsed = parseYaml(raw) as ProjectType;
    parsed.features = { ...DEFAULT_FEATURES, ...(parsed.features ?? {}) };
    const schemas: Record<string, FrontmatterSchema> = {};
    for (const [folder, schema] of Object.entries(parsed.schemas ?? {})) {
        schemas[folder] = normalizeSchema(schema);
    }
    parsed.schemas = schemas;
    return parsed;
}

function localTypesDir(projectDir: string): string {
    return join(projectDir, "types");
}

async function listLocalTypeNames(projectDir: string): Promise<string[]> {
    const dir = localTypesDir(projectDir);
    if (!(await dirExists(dir))) return [];

    const entries = await readdir(dir, { withFileTypes: true });
    const names: string[] = [];
    for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (await fileExists(join(dir, entry.name, "type.yaml"))) {
            names.push(entry.name);
        }
    }
    return names.sort();
}

export async function allTypeNames(projectDir?: string): Promise<string[]> {
    const names = new Set<string>(builtinTypeNames());
    if (projectDir) {
        for (const name of await listLocalTypeNames(projectDir)) {
            names.add(name);
        }
        for (const pluginPackage of await listInstalledPluginPackages("type", projectDir)) {
            names.add(pluginPackage.pluginName);
        }
    }
    return [...names].sort();
}

export async function hasType(name: string, projectDir?: string): Promise<boolean> {
    if (projectDir && await fileExists(join(localTypesDir(projectDir), name, "type.yaml"))) {
        return true;
    }
    if (isValidType(name)) {
        return true;
    }
    if (!projectDir) {
        return false;
    }
    return (await findInstalledPluginPackage("type", name, projectDir)) !== null;
}

export async function resolveTypeFile(
    name: string,
    projectDir?: string,
): Promise<{ path: string; source: "local" | "builtin" | "package" } | null> {
    if (projectDir) {
        const localTypeFile = join(localTypesDir(projectDir), name, "type.yaml");
        if (await fileExists(localTypeFile)) {
            return { path: localTypeFile, source: "local" };
        }
    }

    if (isValidType(name)) {
        return { path: join(TYPES_DIR, name, "type.yaml"), source: "builtin" };
    }

    if (projectDir) {
        const pluginPackage = await findInstalledPluginPackage("type", name, projectDir);
        if (pluginPackage) {
            const definition = packageWritekitConfig(pluginPackage)?.type?.definition ?? "type.yaml";
            return {
                path: resolvePluginPackageFile(pluginPackage, definition),
                source: "package",
            };
        }
    }

    return null;
}

export async function loadType(name: string, projectDir?: string): Promise<ProjectType> {
    const resolved = await resolveTypeFile(name, projectDir);
    if (resolved) {
        return loadTypeFromFile(resolved.path);
    }

    const valid = await allTypeNames(projectDir);
    throw new Error(`Unknown project type: "${name}". Valid types: ${valid.join(", ")}`);
}

// Commands that operate on YAML entries, not individual files — not removable
const YAML_ONLY_COMMANDS = new Set(["event", "source"]);

export function getRemoveCommands(typeDef: ProjectType): string[] {
    return typeDef.add_commands.filter((cmd) => !YAML_ONLY_COMMANDS.has(cmd));
}

export async function listTypes(): Promise<{ name: string; description: string }[]> {
    const result: { name: string; description: string }[] = [];

    for (const typeName of BUILTIN_TYPES) {
        const type = await loadType(typeName);
        result.push({ name: typeName, description: type.description });
    }

    return result;
}
