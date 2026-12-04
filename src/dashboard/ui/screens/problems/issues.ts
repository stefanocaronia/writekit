import type { Issue } from "../../data/index.ts";

/** The message without its leading "path: " when the path is the issue's file, since the file is shown under it. */
export function issueMessage(issue: Issue): string
{
    const prefix = issue.file ? `${issue.file}: ` : "";

    if (prefix && issue.message.startsWith(prefix) && issue.message.length > prefix.length) {
        return issue.message.slice(prefix.length);
    }

    return issue.message;
}

/** Where the issue is: "style.yaml:4", "manuscript/07-low-tide.md", or "" for none. */
export function issueLocation(issue: Issue): string
{
    if (!issue.file) {
        return "";
    }

    return issue.line !== undefined ? `${issue.file}:${issue.line}` : issue.file;
}

/** Errors before warnings, each keeping the check's order. */
export function errorsFirst(issues: Issue[]): Issue[]
{
    return [...issues.filter((issue) => issue.level === "error"), ...issues.filter((issue) => issue.level !== "error")];
}

/** How many distinct files the issues name. */
export function affectedFileCount(issues: Issue[]): number
{
    return new Set(issues.map((issue) => issue.file).filter((file) => file)).size;
}

/** One "LEVEL message" line per issue, for the clipboard. */
export function issuesAsText(issues: Issue[]): string
{
    return issues.map((issue) => `${issue.level === "error" ? "ERROR" : "WARNING"} ${issue.message}`).join("\n");
}
