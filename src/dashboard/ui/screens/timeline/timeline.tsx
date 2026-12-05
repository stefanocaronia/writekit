import type { Issue, ProjectSnapshot } from "../../data/index.ts";
import { Card, CardTitle, IssueLine, ScreenHeader, StatCard } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { issueMessage } from "../problems/index.ts";
import { eventIssues, linkedEvents, timelineIssues, TIMELINE_FILE } from "./events.ts";
import { EventList } from "./event-list.tsx";
import { OrderChart } from "./order-chart.tsx";

const NON_LINEAR_SETTING = "type_options.timeline.allow_non_linear: true";
const CONFIG_FILE = "config.yaml";

/** The events of timeline.yaml on a rail, their chronology against the chapter order, and what needs attention. */
export function Timeline({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate, translateParts, language } = useTranslator();
    const events = snapshot.timeline;
    const issues = timelineIssues(snapshot.check.issues);
    const needingAttention = events.filter((event) => eventIssues(issues, event.position).length > 0).length;
    const kicker = (
        <>
            <span dir="ltr">{TIMELINE_FILE}</span>
            {` · ${translate("common.events", { count: events.length })}`}
        </>
    );

    return (
        <div class="screen timeline">
            <ScreenHeader kicker={kicker} icon="timeline" title={translate("navigation.timeline")} />
            {events.length === 0
                ? (
                    <Card>
                        <p class="card__quiet">{translate("timeline.empty")}</p>
                        <p class="card__footnote">{translateParts("timeline.emptyHint", { file: <code class="code">{TIMELINE_FILE}</code> })}</p>
                    </Card>
                )
                : (
                    <>
                        <section class="stat-grid" aria-label={translate("common.summary")}>
                            <StatCard label={translate("timeline.events")} icon="calendar" value={formatNumber(events.length, language)} />
                            <StatCard label={translate("timeline.linked")} icon="link" value={formatNumber(linkedEvents(events).length, language)} />
                            <StatCard
                                label={translate("timeline.needAttention")}
                                icon="problems"
                                tone={needingAttention > 0 ? "warning" : "accent"}
                                value={formatNumber(needingAttention, language)}
                                valueTone={needingAttention > 0 ? "warning" : "plain"}
                            />
                        </section>
                        <div class="timeline__columns">
                            <EventList events={events} chapters={snapshot.chapters} outline={snapshot.outline} issues={issues} />
                            <div class="timeline__side">
                                <OrderChart events={events} issues={issues} />
                                <AttentionCard issues={issues} />
                            </div>
                        </div>
                    </>
                )}
        </div>
    );
}

function AttentionCard({ issues }: { issues: Issue[] })
{
    const { translate, translateParts } = useTranslator();

    if (issues.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="problems">{translate("common.needsAttention")}</CardTitle>
            <div class="issue-lines">
                {issues.map((issue, index) => <IssueLine key={index} level={issue.level} message={issueMessage(issue)} linkToProblems file={issue.file} line={issue.line} layout="stacked" />)}
            </div>
            {issues.some((issue) => issue.code === "timeline.order") && (
                <p class="timeline__note">
                    {translateParts("timeline.allowNonLinear", {
                        setting: <code class="code">{NON_LINEAR_SETTING}</code>,
                        file: <code class="code">{CONFIG_FILE}</code>,
                    })}
                </p>
            )}
        </Card>
    );
}
