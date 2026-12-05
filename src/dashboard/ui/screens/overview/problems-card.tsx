import type { Issue } from "../../data/index.ts";
import { Card, CardTitle, Icon, LevelBadge } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { errorsFirst, issueMessage } from "../problems/index.ts";

const SHOWN_ISSUES = 4;

/** The first four issues, errors first, and a link to the full list. */
export function ProblemsCard({ issues }: { issues: Issue[] })
{
    const { translate } = useTranslator();
    const shown = errorsFirst(issues).slice(0, SHOWN_ISSUES);
    const action = issues.length > 0 ? <a class="card__link" href="#/problems">{translate("overview.problems.viewAll", { count: issues.length })}</a> : undefined;

    return (
        <Card className="overview__problems">
            <CardTitle icon="problems" action={action}>{translate("navigation.problems")}</CardTitle>
            {shown.length === 0
                ? (
                    <p class="card__all-clear">
                        <Icon name="ok" size={16} className="tone-text--ok" />
                        {translate("overview.problems.nothingToFix")}
                    </p>
                )
                : (
                    <div class="issue-list">
                        {shown.map((issue, index) => (
                            <div class="issue-list__item" key={`${issue.code}-${index}`}>
                                <LevelBadge level={issue.level} />
                                <div class="issue-list__text">
                                    <div dir="auto">{issueMessage(issue)}</div>
                                    {issue.file && <div class="issue-list__file"><span dir="ltr">{issue.file}</span></div>}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
        </Card>
    );
}
