import type { Issue } from "../../data/index.ts";
import { Chip, EditorLink, LevelBadge } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { areaInfo, areaLabel } from "./areas.ts";
import { hintFor } from "./hints.ts";
import { issueLocation, issueMessage } from "./issues.ts";

/** One issue: level, message, where it is, its area and what to do about it. */
export function IssueRow({ issue }: { issue: Issue })
{
    const translator = useTranslator();
    const area = areaInfo(issue.area);
    const location = issueLocation(issue);
    const hint = hintFor(issue, translator);

    return (
        <div class="issue-row">
            <div class="issue-row__level">
                <LevelBadge level={issue.level} />
            </div>
            <div class="issue-row__body">
                <span class="issue-row__message" dir="auto">{issueMessage(issue)}</span>
                <div class="issue-row__meta">
                    {location && <span class="issue-row__file" dir="ltr">{location}</span>}
                    <Chip icon={area.icon} size="small">{areaLabel(area.area, translator)}</Chip>
                    {issue.file && <EditorLink path={issue.file} line={issue.line} />}
                </div>
                {hint && (
                    <span class="issue-row__hint">
                        {hint.text}
                        {hint.command && (
                            <>
                                {" "}
                                {translator.translateParts("problems.run", { command: <code class="code code--command">{hint.command}</code> })}
                            </>
                        )}
                    </span>
                )}
            </div>
        </div>
    );
}
