import type { BuildOutput } from "../../data/index.ts";
import type { Translator } from "../../i18n/index.ts";

export interface BuildStatus
{
    label: string;
    tone: "ok" | "warning";
    icon: string;
}

/** The output format as people write it: "ePub", "PDF", "HTML". */
export function formatLabel(format: string): string
{
    return format.toLowerCase() === "epub" ? "ePub" : format.toUpperCase();
}

/** Whether an output is current: up to date, some chapters behind, or out of date for another reason. */
export function buildStatus(output: BuildOutput, translator: Translator): BuildStatus
{
    const { translate } = translator;

    if (output.chaptersBehind > 0) {
        return { label: translate("overview.output.behind", { count: output.chaptersBehind }), tone: "warning", icon: "clock" };
    }

    if (output.stale) {
        return { label: translate("overview.output.outOfDate"), tone: "warning", icon: "clock" };
    }

    return { label: translate("overview.output.upToDate"), tone: "ok", icon: "ok" };
}
