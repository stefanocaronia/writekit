import type { Issue } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";

export interface Hint
{
    text: string;
    /** A `wk` command that fixes the issue, shown after "Run". */
    command?: string;
}

// The texts are `hints.<issue code>` in the translation files. Only commands verified in src/commands with this exact syntax;
// `wk sync` renumbers chapter and outline files.
const hints: Record<string, (issue: Issue, translator: Translator) => Hint> = {
    "structure.file.missing": (issue, { translate }) => ({ text: translate("hints.structure.file.missing", { file: issue.file ?? translate("problems.theFile") }) }),
    "structure.directory.missing": (issue, { translate }) => ({ text: translate("hints.structure.directory.missing", { folder: issue.file ?? "" }) }),
    "syntax.yaml.invalid": (issue, { translate }) => ({
        text: issue.line !== undefined
            ? translate("hints.syntax.yaml.invalid", { line: issue.line, file: issue.file ?? translate("problems.theFile") })
            : translate("hints.syntax.yaml.invalidNoLine", { file: issue.file ?? translate("problems.theFile") }),
    }),
    "frontmatter.missing": (_issue, { translate }) => ({ text: translate("hints.frontmatter.missing") }),
    "frontmatter.field.missing": (issue, translator) => ({ text: translator.translate("hints.frontmatter.field.missing", { field: quotedField(issue, translator) }) }),
    "frontmatter.field.unknown": (issue, translator) => ({ text: translator.translate("hints.frontmatter.field.unknown", { field: quotedField(issue, translator) }) }),
    "references.missing": (_issue, { translate }) => ({ text: translate("hints.references.missing") }),
    "references.contributor.no-sheet": (_issue, { translate }) => ({ text: translate("hints.references.contributor.no-sheet") }),
    "drafts.missing": (_issue, { translate }) => ({ text: translate("hints.drafts.missing") }),
    "drafts.invalid": (_issue, { translate }) => ({ text: translate("hints.drafts.invalid") }),
    "timeline.chapter.missing": (_issue, { translate }) => ({ text: translate("hints.timeline.chapter.missing") }),
    "timeline.order": (_issue, { translate }) => ({ text: translate("hints.timeline.order") }),
    "structure.naming.manuscript": (_issue, { translate }) => ({ text: translate("hints.structure.naming.manuscript"), command: "wk sync" }),
    "structure.naming.outline": (_issue, { translate }) => ({ text: translate("hints.structure.naming.outline"), command: "wk sync" }),
    "config.theme.unknown": (_issue, { translate }) => ({ text: translate("hints.config.theme.unknown"), command: "wk theme list" }),
    "config.format.unknown": (_issue, { translate }) => ({ text: translate("hints.config.format.unknown") }),
    "config.preset.unknown": (_issue, { translate }) => ({ text: translate("hints.config.preset.unknown") }),
};

/** What to do about an issue, in the language, when its code has a hint. */
export function hintFor(issue: Issue, translator: Translator): Hint | undefined
{
    return Object.prototype.hasOwnProperty.call(hints, issue.code) ? hints[issue.code](issue, translator) : undefined;
}

/** The field the check's (English) message names, in quotes, or "the field". */
function quotedField(issue: Issue, translator: Translator): string
{
    const match = issue.message.match(/field "([^"]+)"/);
    return match ? `"${match[1]}"` : translator.translate("problems.theField");
}
