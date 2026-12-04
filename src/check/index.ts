import { readdir, readFile, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import { fileExists, dirExists } from "../support/fs-utils.js";
import { DASHBOARD_EDITORS, SECTION_FILE_MAP, loadChapters, parseFrontmatter, type BookConfig } from "../project/parse.js";
import { parse as parseYaml, YAMLParseError } from "yaml";
import { listThemes } from "../support/theme.js";
import { supportedLanguages } from "../support/i18n.js";
import { loadType, hasType, allTypeNames, type FrontmatterSchema, type ProjectType } from "../project/project-type.js";
import { loadTypePlugin, typeOptions as resolveTypeOptions } from "../project/type-plugin.js";
import {
    validateData,
    configSchema,
    styleSchema,
    timelineSchema,
    type CheckIssue,
    type IssueArea,
    type ValidationIssue,
} from "../project/schema.js";
import { resolveFormatPlugin } from "../formats/format-registry.js";
import { loadNormalizationConfig, checkNormalization } from "../support/text-normalize.js";
import { collectKeyValues, normalizedReference, referenceValues } from "../project/references.js";
import { eventChapterNumber } from "../project/timeline.js";

export interface CheckResult {
    warnings: string[];
    errors: string[];
    /** Every issue in detection order, with code and area always set. */
    issues: CheckIssue[];
}

function issue(
    level: ValidationIssue["level"],
    code: string,
    area: IssueArea,
    file: string | undefined,
    message: string,
): ValidationIssue {
    const result: ValidationIssue = { level, message, code, area };
    if (file !== undefined) result.file = file;
    return result;
}

function withArea(issues: ValidationIssue[], area: IssueArea): ValidationIssue[] {
    return issues.map((item) => (item.area ? item : { ...item, area }));
}

function allowNonLinearTimeline(typeOptions: Record<string, unknown>): boolean {
    const timeline = typeOptions.timeline;
    return isPlainObject(timeline) && timeline.allow_non_linear === true;
}

async function getMdFiles(dir: string): Promise<string[]> {
    try {
        const entries = await readdir(dir);
        return entries.filter((f) => extname(f) === ".md");
    } catch {
        return [];
    }
}

function pushMissingReferenceWarning(
    issues: ValidationIssue[],
    filePath: string,
    label: string,
    value: string,
    destination: string,
): void {
    issues.push(issue("warning", "references.missing", "references", filePath,
        `${filePath}: ${label} "${value}" not found in ${destination}`));
}

/** A timeline warning about the event at 1-based position `entry` of timeline.yaml. */
function timelineIssue(code: string, entry: number, message: string): ValidationIssue {
    return { ...issue("warning", code, "timeline", "timeline.yaml", message), entry };
}

async function validateCrossReferences(
    projectDir: string,
    typeDef: ProjectType,
    issues: ValidationIssue[],
): Promise<void> {
    const keyValues = new Map<string, Set<string>>();
    const keysOf = async (folder: string): Promise<Set<string>> => {
        let values = keyValues.get(folder);
        if (!values) {
            const key = typeDef.schemas[folder]?.key;
            values = key ? await collectKeyValues(projectDir, folder, key) : new Set<string>();
            keyValues.set(folder, values);
        }
        return values;
    };

    for (const [folder, schema] of Object.entries(typeDef.schemas)) {
        const references = Object.entries(schema.references ?? {});
        if (references.length === 0) continue;

        const dir = join(projectDir, folder);
        const files = await getMdFiles(dir);
        for (const file of files) {
            if (folder === "manuscript" && file in SECTION_FILE_MAP) continue;
            const content = await readFile(join(dir, file), "utf-8");
            const { data } = parseFrontmatter(content);
            const filePath = `${folder}/${file}`;

            for (const [field, target] of references) {
                const known = await Promise.all(target.to.map(keysOf));
                const destination = target.to.map((name) => `${name}/`).join(" or ");
                for (const value of referenceValues(data[field])) {
                    const ref = normalizedReference(value);
                    if (!known.some((values) => values.has(ref))) {
                        pushMissingReferenceWarning(issues, filePath, target.label, value, destination);
                    }
                }
            }
        }
    }
}

async function validateDraftTracking(
    projectDir: string,
    issues: ValidationIssue[],
): Promise<void> {
    const chapters = (await loadChapters(projectDir))
        .filter((chapter) => !chapter.sectionKind && chapter.number > 0);

    if (chapters.length === 0) return;

    let draftTrackingEnabled = false;

    for (const chapter of chapters) {
        if (chapter.draft === undefined) continue;
        draftTrackingEnabled = true;

        if (!Number.isInteger(chapter.draft) || chapter.draft < 1) {
            issues.push(issue("warning", "drafts.invalid", "drafts", chapter.path,
                `manuscript/${chapter.filename}: draft should be a positive integer`));
        }
    }

    if (!draftTrackingEnabled) return;

    for (const chapter of chapters) {
        if (chapter.draft !== undefined) continue;
        issues.push(issue("warning", "drafts.missing", "drafts", chapter.path,
            `manuscript/${chapter.filename}: missing draft while draft tracking is enabled in other chapters`));
    }
}

async function validateTimelineTracking(
    projectDir: string,
    typeOptions: Record<string, unknown>,
    issues: ValidationIssue[],
): Promise<void> {
    const timelinePath = join(projectDir, "timeline.yaml");
    if (!(await fileExists(timelinePath))) return;

    const raw = await readFile(timelinePath, "utf-8");
    const parsed = parseYaml(raw) as { events?: unknown[] } | null;
    const events = Array.isArray(parsed?.events) ? parsed.events : [];
    if (events.length === 0) return;

    const chapterNumbers = new Set(
        (await loadChapters(projectDir))
            .filter((chapter) => !chapter.sectionKind && chapter.number > 0)
            .map((chapter) => chapter.number),
    );
    const nonLinear = allowNonLinearTimeline(typeOptions);

    let previousChapter: number | null = null;

    for (let index = 0; index < events.length; index++) {
        const event = events[index];
        if (!isPlainObject(event)) continue;

        const rawChapter = event.chapter;
        if (rawChapter === undefined || rawChapter === null || rawChapter === "") continue;

        const position = index + 1;
        const filePath = `timeline.yaml: event ${position}`;
        const currentChapter = eventChapterNumber(rawChapter);

        if (currentChapter === null) {
            issues.push(timelineIssue("timeline.chapter.invalid", position,
                `${filePath} chapter "${String(rawChapter)}" is not a valid chapter number`));
            continue;
        }

        if (!chapterNumbers.has(currentChapter)) {
            issues.push(timelineIssue("timeline.chapter.missing", position,
                `${filePath} refers to missing chapter ${currentChapter}`));
            continue;
        }

        if (!nonLinear && previousChapter !== null && currentChapter < previousChapter) {
            const label = typeof event.description === "string" && event.description.trim()
                ? `"${event.description.trim()}"`
                : `event ${position}`;
            issues.push(timelineIssue("timeline.order", position,
                `${filePath} (${label}) points back to chapter ${currentChapter} after chapter ${previousChapter} — timeline chronology diverges from chapter order`));
        }

        previousChapter = currentChapter;
    }
}

function tryParseYaml(
    raw: string,
    file: string,
): { data: Record<string, unknown> | null; issues: ValidationIssue[] } {
    try {
        const data = parseYaml(raw) as Record<string, unknown>;
        if (!data || typeof data !== "object") {
            return {
                data: null,
                issues: [issue("error", "syntax.yaml.empty", "syntax", file, `${file}: YAML parsed but is empty or not an object`)],
            };
        }
        return { data, issues: [] };
    } catch (e) {
        if (e instanceof YAMLParseError) {
            const lineMatch = e.message.match(/at line (\d+)/);
            const line = lineMatch ? ` (line ${lineMatch[1]})` : "";
            const invalid = issue("error", "syntax.yaml.invalid", "syntax", file, `${file}${line}: invalid YAML — ${e.message.split("\n")[0]}`);
            if (lineMatch) invalid.line = Number.parseInt(lineMatch[1], 10);
            return { data: null, issues: [invalid] };
        }
        return {
            data: null,
            issues: [issue("error", "syntax.yaml.invalid", "syntax", file, `${file}: invalid YAML`)],
        };
    }
}

function validateFrontmatter(
    data: Record<string, unknown>,
    schema: FrontmatterSchema,
    filePath: string,
): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    for (const field of schema.required) {
        if (!(field in data)) {
            issues.push(issue("warning", "frontmatter.field.missing", "frontmatter", filePath,
                `${filePath}: missing required field "${field}"`));
        }
    }

    // Warn about unknown fields (translation metadata is always allowed)
    const knownFields = new Set([...schema.required, ...schema.optional, "source_path", "source_hash"]);
    for (const key of Object.keys(data)) {
        if (!knownFields.has(key)) {
            issues.push(issue("warning", "frontmatter.field.unknown", "frontmatter", filePath,
                `${filePath}: unknown field "${key}"`));
        }
    }

    return issues;
}

function validateLayoutOverrides(data: unknown): ValidationIssue[] {
    const issues: ValidationIssue[] = [];

    if (data === undefined) return issues;

    if (!data || typeof data !== "object" || Array.isArray(data)) {
        return [issue("error", "config.layout.invalid", "config", "config.yaml", "config.yaml: layout should be an object")];
    }

    const layout = data as Record<string, unknown>;
    const allowedKeys = new Set(["page_numbers", "running_header", "recto_start", "margin"]);
    for (const key of Object.keys(layout)) {
        if (!allowedKeys.has(key)) {
            issues.push(issue("warning", "config.layout.unknown", "config", "config.yaml",
                `config.yaml: layout.${key} is unknown`));
        }
    }

    for (const key of ["page_numbers", "running_header", "recto_start"]) {
        const value = layout[key];
        if (value !== undefined && typeof value !== "boolean") {
            issues.push(issue("error", "config.layout.invalid", "config", "config.yaml",
                `config.yaml: layout.${key} should be boolean`));
        }
    }

    if (layout.margin !== undefined) {
        if (!layout.margin || typeof layout.margin !== "object" || Array.isArray(layout.margin)) {
            issues.push(issue("error", "config.layout.invalid", "config", "config.yaml",
                "config.yaml: layout.margin should be an object"));
        } else {
            const margin = layout.margin as Record<string, unknown>;
            const allowedMarginKeys = new Set(["inner", "outer"]);
            for (const key of Object.keys(margin)) {
                if (!allowedMarginKeys.has(key)) {
                    issues.push(issue("warning", "config.layout.unknown", "config", "config.yaml",
                        `config.yaml: layout.margin.${key} is unknown`));
                }
            }

            for (const key of ["inner", "outer"]) {
                const value = margin[key];
                if (value !== undefined) {
                    if (typeof value !== "number" || !Number.isFinite(value)) {
                        issues.push(issue("error", "config.layout.invalid", "config", "config.yaml",
                            `config.yaml: layout.margin.${key} should be a number`));
                    } else if (value <= 0) {
                        issues.push(issue("error", "config.layout.invalid", "config", "config.yaml",
                            `config.yaml: layout.margin.${key} should be greater than 0`));
                    }
                }
            }
        }
    }

    return issues;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateTypeOptions(data: unknown): ValidationIssue[] {
    if (data === undefined) return [];
    if (!isPlainObject(data)) {
        return [issue("error", "config.options.invalid", "config", "config.yaml", "config.yaml: type_options should be an object")];
    }
    return [];
}

function validateFormatOptions(data: unknown): ValidationIssue[] {
    if (data === undefined) return [];
    if (!isPlainObject(data)) {
        return [issue("error", "config.options.invalid", "config", "config.yaml", "config.yaml: format_options should be an object")];
    }

    const issues: ValidationIssue[] = [];
    for (const [formatName, options] of Object.entries(data)) {
        if (!isPlainObject(options)) {
            issues.push(issue("error", "config.options.invalid", "config", "config.yaml",
                `config.yaml: format_options.${formatName} should be an object`));
        }
    }
    return issues;
}

/** `dashboard:` in config.yaml: only `editor`, one of `DASHBOARD_EDITORS`. Its type as a whole is checked by the config schema. */
function validateDashboardSettings(data: unknown): ValidationIssue[] {
    if (!isPlainObject(data)) return [];

    const issues: ValidationIssue[] = [];
    for (const key of Object.keys(data)) {
        if (key !== "editor") {
            issues.push(issue("warning", "config.dashboard.unknown", "config", "config.yaml",
                `config.yaml: dashboard.${key} is unknown — the only dashboard setting is editor`));
        }
    }

    const editor = data.editor;
    if (editor !== undefined && !(DASHBOARD_EDITORS as readonly unknown[]).includes(editor)) {
        issues.push(issue("warning", "config.dashboard.editor", "config", "config.yaml",
            `config.yaml: dashboard.editor "${String(editor)}" is not supported — use one of: ${DASHBOARD_EDITORS.join(", ")}. The dashboard uses ${DASHBOARD_EDITORS[0]} meanwhile.`));
    }

    return issues;
}

export async function checkProject(projectDir: string): Promise<CheckResult> {
    const issues: ValidationIssue[] = [];

    // Read config to determine project type
    let projectTypeName = "novel";
    if (await fileExists(join(projectDir, "config.yaml"))) {
        try {
            const raw = await readFile(join(projectDir, "config.yaml"), "utf-8");
            const cfg = parseYaml(raw) as Record<string, unknown>;
            if (cfg.type && typeof cfg.type === "string") {
                if (await hasType(cfg.type, projectDir)) {
                    projectTypeName = cfg.type;
                } else {
                    const validTypes = await allTypeNames(projectDir);
                    issues.push(issue("error", "config.type.unknown", "config", "config.yaml",
                        `config.yaml: unknown type "${cfg.type}" — valid types: ${validTypes.join(", ")}`));
                }
            }
        } catch { /* will be caught by config validation below */ }
    }

    const typeDef = await loadType(projectTypeName, projectDir);
    const typePlugin = await loadTypePlugin(projectTypeName, projectDir);
    let resolvedTypeOptions: Record<string, unknown> = {};

    // Check required files (config.yaml always + type-specific files)
    // Some files are optional (created by build or user choice)
    const optionalFiles = new Set(["backcover.md", "bibliography.yaml", "thesis.md", "abstract.md"]);
    const requiredFiles = ["config.yaml", ...typeDef.files.filter((f) => !optionalFiles.has(f))];
    for (const file of requiredFiles) {
        if (!(await fileExists(join(projectDir, file)))) {
            issues.push(issue("error", "structure.file.missing", "structure", file, `Missing required file: ${file}`));
        }
    }
    // Warn (not error) for optional files
    for (const file of typeDef.files.filter((f) => optionalFiles.has(f))) {
        if (!(await fileExists(join(projectDir, file)))) {
            issues.push(issue("warning", "structure.file.optional-missing", "structure", file, `Optional file missing: ${file}`));
        }
    }

    // Check required directories (build/ and assets/ are created automatically)
    const optionalDirs = new Set(["build", "assets"]);
    for (const dir of typeDef.dirs) {
        if (optionalDirs.has(dir)) continue;
        if (!(await dirExists(join(projectDir, dir)))) {
            issues.push(issue("error", "structure.directory.missing", "structure", `${dir}/`, `Missing required directory: ${dir}/`));
        }
    }

    // Validate config.yaml
    if (await fileExists(join(projectDir, "config.yaml"))) {
        const raw = await readFile(join(projectDir, "config.yaml"), "utf-8");
        const { data, issues: parseIssues } = tryParseYaml(raw, "config.yaml");
        issues.push(...parseIssues);
        if (data) {
            issues.push(...withArea(validateData(data, configSchema, "config.yaml"), "config"));

            // Validate language is supported
            const lang = data.language as string;
            if (lang && !supportedLanguages.includes(lang)) {
                issues.push(issue("warning", "config.language.unsupported", "config", "config.yaml",
                    `config.yaml: language "${lang}" is not supported for editorial labels — supported: ${supportedLanguages.join(", ")}. English will be used as fallback.`));
            }

            // Validate print preset
            const presetName = data.print_preset as string;
            if (presetName) {
                const { getPreset, presetNames } = await import("../formats/print-presets.js");
                if (!(await getPreset(presetName, projectDir))) {
                    issues.push(issue("error", "config.preset.unknown", "config", "config.yaml",
                        `config.yaml: print_preset "${presetName}" not found — available: ${(await presetNames(projectDir)).join(", ")}`));
                }
            }

            issues.push(...validateLayoutOverrides(data.layout));
            issues.push(...validateTypeOptions(data.type_options));
            issues.push(...validateFormatOptions(data.format_options));
            issues.push(...validateDashboardSettings(data.dashboard));
            resolvedTypeOptions = resolveTypeOptions(data as unknown as BookConfig);

            if (typePlugin?.configSchema && isPlainObject(data.type_options)) {
                issues.push(...withArea(validateData(data.type_options, typePlugin.configSchema, "config.yaml:type_options"), "config"));
            }

            // Validate theme exists
            const themeName = (data.theme as string) || "default";
            const themes = await listThemes(projectDir);
            const themeNames = themes.map((t) => t.name.toLowerCase());
            if (!themeNames.includes(themeName.toLowerCase())) {
                issues.push(issue("error", "config.theme.unknown", "config", "config.yaml",
                    `config.yaml: theme "${themeName}" not found — available: ${themes.map((t) => t.name).join(", ")}`));
            }

            // Validate build formats
            if (Array.isArray(data.build_formats)) {
                const { allFormatNames, hasFormat } = await import("../formats/format-registry.js");
                const validFormats = await allFormatNames(projectDir);
                for (const entry of data.build_formats) {
                    if (typeof entry !== "string") continue;
                    if (!(await hasFormat(entry, projectDir))) {
                        issues.push(issue("error", "config.format.unknown", "config", "config.yaml",
                            `config.yaml: build format "${entry}" not found — available: ${validFormats.join(", ")}`));
                    }
                }
            }

            if (isPlainObject(data.format_options)) {
                for (const [formatName, formatOptions] of Object.entries(data.format_options)) {
                    const plugin = await resolveFormatPlugin(formatName, projectDir);
                    if (!plugin) {
                        issues.push(issue("error", "config.format.unknown", "config", "config.yaml",
                            `config.yaml: format_options.${formatName} refers to an unknown format`));
                        continue;
                    }

                    if (plugin.configSchema && isPlainObject(formatOptions)) {
                        issues.push(...withArea(validateData(formatOptions, plugin.configSchema, `config.yaml:format_options.${formatName}`), "config"));
                    }
                }
            }

            if (typePlugin?.onCheck) {
                const config = data as unknown as BookConfig;
                const pluginIssues = await typePlugin.onCheck({
                    projectDir,
                    typeName: projectTypeName,
                    typeDef,
                    config,
                    typeOptions: resolveTypeOptions(config),
                });
                for (const pluginIssue of pluginIssues ?? []) {
                    issues.push({ ...pluginIssue, code: pluginIssue.code ?? "plugin.check", area: pluginIssue.area ?? "plugins" });
                }
            }
        }
    }

    // Validate style.yaml (if type requires it)
    if (typeDef.files.includes("style.yaml") && await fileExists(join(projectDir, "style.yaml"))) {
        const raw = await readFile(join(projectDir, "style.yaml"), "utf-8");
        const { data, issues: parseIssues } = tryParseYaml(raw, "style.yaml");
        issues.push(...parseIssues);
        if (data) {
            issues.push(...withArea(validateData(data, styleSchema, "style.yaml"), "config"));
        }
    }

    // Validate timeline.yaml (if type requires it)
    if (typeDef.files.includes("timeline.yaml") && await fileExists(join(projectDir, "timeline.yaml"))) {
        const raw = await readFile(join(projectDir, "timeline.yaml"), "utf-8");
        const { data, issues: parseIssues } = tryParseYaml(raw, "timeline.yaml");
        issues.push(...parseIssues);
        if (data) {
            issues.push(...withArea(validateData(data, timelineSchema, "timeline.yaml"), "timeline"));
        }
    }

    // Validate frontmatter using type-defined schemas
    const sectionFileNames = Object.keys(SECTION_FILE_MAP);
    for (const [folder, schema] of Object.entries(typeDef.schemas)) {
        const dir = join(projectDir, folder);
        const files = await getMdFiles(dir);

        if (files.length === 0 && folder === "manuscript") {
            issues.push(issue("warning", "structure.manuscript.empty", "structure", "manuscript/", "manuscript/ is empty — no chapters yet"));
        }

        for (const file of files) {
            if (folder === "manuscript" && sectionFileNames.includes(file)) {
                continue;
            }

            const content = await readFile(join(dir, file), "utf-8");
            const filePath = `${folder}/${file}`;

            const { data: frontmatterData, body } = parseFrontmatter(content);
            if (body === content) {
                issues.push(issue("warning", "frontmatter.missing", "frontmatter", filePath, `${filePath}: missing frontmatter`));
                continue;
            }

            if (frontmatterData) {
                issues.push(...validateFrontmatter(frontmatterData, schema, filePath));
            }
        }
    }

    // Check manuscript naming convention (NN-slug.md) and parts
    const manuscriptDir = join(projectDir, "manuscript");
    const manuscriptFiles = await getMdFiles(manuscriptDir);
    let hasParts = false;
    try {
        const entries = await readdir(manuscriptDir);
        for (const e of entries) {
            if (e.startsWith("part-")) {
                const s = await stat(join(manuscriptDir, e));
                if (s.isDirectory()) { hasParts = true; break; }
            }
        }
    } catch { /* empty */ }

    for (const file of manuscriptFiles) {
        // Skip known section files (prologue.md, epilogue.md, etc.)
        if (sectionFileNames.includes(file)) continue;
        if (!/^\d{2,}-.+\.md$/.test(file)) {
            issues.push(issue("warning", "structure.naming.manuscript", "structure", `manuscript/${file}`,
                `manuscript/${file}: doesn't follow naming convention NN-slug.md`));
        }
        // Warn about loose chapters when parts exist
        if (hasParts && /^\d{2,}-.+\.md$/.test(file)) {
            issues.push(issue("warning", "structure.parts.loose-chapter", "structure", `manuscript/${file}`,
                `manuscript/${file}: chapter in root but parts exist — assign to a part`));
        }
    }

    // Check outline/chapters naming convention (NN.md) — only if type has it
    if (typeDef.dirs.includes("outline/chapters")) {
        const outlineChapterFiles = await getMdFiles(join(projectDir, "outline", "chapters"));
        for (const file of outlineChapterFiles) {
            if (!/^\d{2,}\.md$/.test(file)) {
                issues.push(issue("warning", "structure.naming.outline", "structure", `outline/chapters/${file}`,
                    `outline/chapters/${file}: doesn't follow naming convention NN.md`));
            }
        }
    }

    // Text normalization checks (dialogue style, smart quotes, ellipsis, dashes)
    if (typeDef.files.includes("style.yaml") && await fileExists(join(projectDir, "style.yaml"))) {
        const raw = await readFile(join(projectDir, "style.yaml"), "utf-8");
        try {
            const styleData = parseYaml(raw) as Record<string, unknown>;
            const normConfig = loadNormalizationConfig(styleData);
            if (normConfig.dialogue_style || normConfig.smart_quotes || normConfig.normalize_ellipsis || normConfig.normalize_dashes) {
                const msDir = join(projectDir, "manuscript");
                const msFiles = await getMdFiles(msDir);
                for (const file of msFiles) {
                    const content = await readFile(join(msDir, file), "utf-8");
                    const { body } = parseFrontmatter(content);
                    const warnings = checkNormalization(body, { ...normConfig }, `manuscript/${file}`);
                    for (const w of warnings) {
                        issues.push(issue("warning", "text.normalization", "text", `manuscript/${file}`, w));
                    }
                }
            }
        } catch {
            // style.yaml parse errors already reported above
        }
    }

    // Cross-validate per-chapter authors against global authors
    if (await fileExists(join(projectDir, "config.yaml"))) {
        try {
            const raw = await readFile(join(projectDir, "config.yaml"), "utf-8");
            const cfg = parseYaml(raw) as Record<string, unknown>;
            const globalAuthor = cfg.author;
            const globalAuthors = new Set(
                (Array.isArray(globalAuthor) ? globalAuthor : globalAuthor ? [globalAuthor] : [])
                    .map((a: string) => a.toLowerCase()),
            );

            if (globalAuthors.size > 0) {
                const manuscriptDir = join(projectDir, "manuscript");
                const msFiles = await getMdFiles(manuscriptDir);
                for (const file of msFiles) {
                    if (sectionFileNames.includes(file)) continue;
                    const content = await readFile(join(manuscriptDir, file), "utf-8");
                    const { data } = parseFrontmatter(content);
                    if (data?.author && typeof data.author === "string" && data.author) {
                        if (!globalAuthors.has(data.author.toLowerCase())) {
                            issues.push(issue("warning", "references.author.unknown", "references", `manuscript/${file}`,
                                `manuscript/${file}: author "${data.author}" is not in config.yaml authors`));
                        }
                    }
                }
            }
        } catch { /* config already validated above */ }
    }

    // Cross-validate contributors ↔ config
    const contribDir = join(projectDir, "contributors");
    if (await dirExists(contribDir)) {
        try {
            const raw = await readFile(join(projectDir, "config.yaml"), "utf-8");
            const cfg = parseYaml(raw) as Record<string, unknown>;

            // Gather all names from config contributor fields
            const configNames = new Set<string>();
            for (const field of ["author", "translator", "editor", "illustrator"]) {
                const value = cfg[field];
                const names: string[] = Array.isArray(value)
                    ? value
                    : typeof value === "string" && value
                        ? [value]
                        : [];
                for (const n of names) configNames.add(n.toLowerCase());
            }

            // Gather all names from contributor sheets
            const contribFiles = await getMdFiles(contribDir);
            const sheetNames = new Set<string>();
            for (const file of contribFiles) {
                const content = await readFile(join(contribDir, file), "utf-8");
                const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
                if (fmMatch) {
                    const { data } = tryParseYaml(fmMatch[1], `contributors/${file}`);
                    if (data?.name && typeof data.name === "string") {
                        sheetNames.add(data.name.toLowerCase());
                    }
                }
            }

            // Config name without sheet
            for (const name of configNames) {
                if (!sheetNames.has(name)) {
                    issues.push(issue("warning", "references.contributor.no-sheet", "references", "config.yaml",
                        `"${name}" is in config.yaml but has no sheet in contributors/`));
                }
            }

            // Sheet without config name
            for (const file of contribFiles) {
                const content = await readFile(join(contribDir, file), "utf-8");
                const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
                if (fmMatch) {
                    const { data } = tryParseYaml(fmMatch[1], `contributors/${file}`);
                    if (data?.name && typeof data.name === "string") {
                        if (!configNames.has(data.name.toLowerCase())) {
                            issues.push(issue("warning", "references.contributor.no-role", "references", `contributors/${file}`,
                                `contributors/${file}: "${data.name}" has no role in config.yaml`));
                        }
                    }
                }
            }
        } catch { /* config already validated above */ }
    }

    await validateCrossReferences(projectDir, typeDef, issues);
    await validateDraftTracking(projectDir, issues);
    await validateTimelineTracking(projectDir, resolvedTypeOptions, issues);

    const checkIssues: CheckIssue[] = issues.map((item) => ({
        ...item,
        code: item.code ?? "other",
        area: item.area ?? "other",
    }));

    // Split into errors and warnings
    return {
        errors: checkIssues.filter((i) => i.level === "error").map((i) => i.message),
        warnings: checkIssues.filter((i) => i.level === "warning").map((i) => i.message),
        issues: checkIssues,
    };
}
