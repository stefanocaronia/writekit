import type { Collection, ProjectSnapshot } from "../data/index.ts";
import type { Translator } from "../i18n/index.ts";

const TYPE_ICONS = new Set(["novel", "essay", "paper", "collection"]);
const DEFAULT_TYPE_ICON = "novel";

/** The project's title, or "Untitled project" in the language. */
export function projectTitle(project: ProjectSnapshot["project"], translator: Translator): string
{
    return project.title.trim() || translator.translate("common.untitledProject");
}

/** The project type's name: `projectType.<type>` when a translation has it, else the type definition's own name. */
export function projectTypeLabel(project: ProjectSnapshot["project"], translator: Translator): string
{
    const key = `projectType.${project.type}`;
    return translator.has(key) ? translator.translate(key) : project.typeLabel;
}

/** The icon of the project's type: its own for the builtin types, the novel's for any other. */
export function projectTypeIcon(project: ProjectSnapshot["project"]): string
{
    return TYPE_ICONS.has(project.type) ? project.type : DEFAULT_TYPE_ICON;
}

/** A collection's name, "Characters": `collection.<folder>` when a translation has it, else the label of the type definition. */
export function collectionLabel(collection: Pick<Collection, "folder" | "label">, translator: Translator): string
{
    const key = `collection.${collection.folder}`;
    return translator.has(key) ? translator.translate(key) : collection.label;
}

/** The noun for `count` entries in running text, "1 character", "2 characters": `collectionUnit.<folder>`, else the label in lower case. */
export function collectionUnit(collection: Pick<Collection, "folder" | "label">, count: number, translator: Translator): string
{
    const key = `collectionUnit.${collection.folder}`;
    return translator.has(key, count) ? translator.translate(key, { count }) : collection.label.toLocaleLowerCase(translator.language);
}
