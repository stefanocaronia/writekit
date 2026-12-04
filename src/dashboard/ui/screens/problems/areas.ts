import type { Issue, IssueArea } from "../../data/index.ts";
import type { IconName } from "../../components/index.ts";
import type { Translator } from "../../i18n/index.ts";

export interface AreaInfo
{
    area: IssueArea;
    icon: IconName;
}

/** Every area of `wk check`, in the order the filters and the bars show them. */
export const areas: AreaInfo[] = [
    { area: "structure", icon: "folder" },
    { area: "syntax", icon: "braces" },
    { area: "config", icon: "file" },
    { area: "frontmatter", icon: "file" },
    { area: "references", icon: "link" },
    { area: "timeline", icon: "timeline" },
    { area: "drafts", icon: "drafts" },
    { area: "text", icon: "words" },
    { area: "plugins", icon: "builds" },
    { area: "other", icon: "file" },
];

/** The nine areas the check really inspects: all but "other". */
export const checkedAreas = areas.filter((info) => info.area !== "other");

/** An area's name in the language: `area.<area>`. */
export function areaLabel(area: IssueArea, translator: Translator): string
{
    return translator.translate(`area.${area}`);
}

export function areaInfo(area: IssueArea): AreaInfo
{
    return areas.find((info) => info.area === area) ?? areas[areas.length - 1];
}

/** The areas that have at least one issue, in the fixed order, with their counts and whether any is an error. */
export function areasWithIssues(issues: Issue[]): (AreaInfo & { count: number; hasError: boolean })[]
{
    return areas
        .map((info) => {
            const inArea = issues.filter((issue) => issue.area === info.area);
            return { ...info, count: inArea.length, hasError: inArea.some((issue) => issue.level === "error") };
        })
        .filter((info) => info.count > 0);
}

/** The checked areas without any issue. */
export function areasWithoutIssues(issues: Issue[]): AreaInfo[]
{
    return checkedAreas.filter((info) => !issues.some((issue) => issue.area === info.area));
}
