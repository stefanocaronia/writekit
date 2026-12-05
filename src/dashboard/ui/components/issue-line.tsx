import { useTranslator } from "../i18n/index.ts";
import { LevelBadge } from "./badge.tsx";
import { EditorLink } from "./editor-link.tsx";

interface IssueLineProps
{
    level: "error" | "warning";
    message: string;
    /** Adds "See in Problems" after the message. */
    linkToProblems?: boolean;
    /** The issue's file: adds "Open in editor" on the live page. */
    file?: string;
    line?: number;
    /** "row" puts badge, message and link on one line; "stacked" one under the other. */
    layout?: "row" | "stacked";
}

/** One issue of the check outside the Problems screen: its level, its message and, if asked, the way to the full list and to the file. */
export function IssueLine({ level, message, linkToProblems = false, file, line, layout = "row" }: IssueLineProps)
{
    const { translate } = useTranslator();

    return (
        <div class={`issue-line issue-line--${layout}`}>
            <LevelBadge level={level} />
            <span class="issue-line__message" dir="auto">{message}</span>
            {(linkToProblems || file) && (
                <span class="issue-line__links">
                    {linkToProblems && <a class="card__link issue-line__link" href="#/problems">{translate("common.seeInProblems")}</a>}
                    {file && <EditorLink path={file} line={line} />}
                </span>
            )}
        </div>
    );
}
