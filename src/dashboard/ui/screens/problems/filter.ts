import type { Issue, IssueArea, IssueLevel } from "../../data/index.ts";

export interface IssueFilter
{
    level: IssueLevel | "all";
    /** Null shows every area. */
    area: IssueArea | null;
}

export const noFilter: IssueFilter = { level: "all", area: null };

/** The issues that match both the level and the area. */
export function filterIssues(issues: Issue[], filter: IssueFilter): Issue[]
{
    return issues.filter((issue) => (filter.level === "all" || issue.level === filter.level) && (filter.area === null || issue.area === filter.area));
}

/** Clicking an area pill selects it, or clears it when it is already selected. */
export function toggleArea(filter: IssueFilter, area: IssueArea): IssueFilter
{
    return { ...filter, area: filter.area === area ? null : area };
}
