import { useState } from "preact/hooks";
import type { Issue, ProjectSnapshot } from "../../data/index.ts";
import { Card, CardTitle, IssueLine, ScreenHeader } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { documentAnchor, documentIssues, documentsNeedingAttention, isReadable, orderedDocuments } from "./documents.ts";
import { DocumentList } from "./document-list.tsx";
import { DocumentCard } from "./document-card.tsx";

interface PlanProps
{
    snapshot: ProjectSnapshot;
    /** The moment "edited today" is measured from. */
    now: Date;
}

/** The documents the work is planned with: the list with their state, each readable one in full, and what needs attention. */
export function Plan({ snapshot, now }: PlanProps)
{
    const { translate } = useTranslator();
    const { documents } = snapshot;
    const readable = orderedDocuments(documents).filter(isReadable);
    const [chosen, setChosen] = useState<string | null>(null);
    const selected = readable.find((planningDocument) => planningDocument.path === chosen)?.path ?? readable[0]?.path ?? null;
    const attention = documentsNeedingAttention(documents);
    const kicker = [
        translate("plan.documentCount", { count: documents.length }),
        attention > 0 ? translate("plan.attention", { count: attention }) : "",
    ].filter((part) => part).join(" · ");

    const select = (path: string) => {
        setChosen(path);
        window.document.getElementById(documentAnchor(path))?.scrollIntoView({ block: "start" });
    };

    return (
        <div class="screen plan">
            <ScreenHeader kicker={kicker} icon="plan" title={translate("navigation.plan")} />
            {documents.length === 0
                ? <Card><p class="card__quiet">{translate("plan.empty")}</p></Card>
                : (
                    <div class="plan__columns">
                        <DocumentList snapshot={snapshot} selected={selected} onSelect={select} />
                        <div class="plan__cards">
                            {readable.map((planningDocument) => <DocumentCard key={planningDocument.path} planningDocument={planningDocument} now={now} />)}
                            <AttentionCard issues={documentIssues(snapshot.check.issues, documents)} />
                        </div>
                    </div>
                )}
        </div>
    );
}

function AttentionCard({ issues }: { issues: Issue[] })
{
    const { translate } = useTranslator();

    if (issues.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="problems">{translate("common.needsAttention")}</CardTitle>
            <div class="issue-lines">
                {issues.map((issue, index) => <IssueLine key={index} level={issue.level} message={issue.message} linkToProblems />)}
            </div>
        </Card>
    );
}
