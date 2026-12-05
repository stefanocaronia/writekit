import type { ComponentChildren } from "preact";
import type { PlanningDocument, ProjectSnapshot } from "../../data/index.ts";
import { Card, CardTitle, Chip, IconChip, LevelBadge } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { documentFigure, documentIcon, documentName, isReadable, isTimelineRow, orderedDocuments, outlineRowPosition, type DocumentFigure } from "./documents.ts";

const OUTLINE_PATH = "outline/chapters/";

interface DocumentListProps
{
    snapshot: ProjectSnapshot;
    /** The path of the document whose card is selected. */
    selected: string | null;
    onSelect: (path: string) => void;
}

/** Every planning document with its state; the chapter outline among them when the project has one. */
export function DocumentList({ snapshot, selected, onSelect }: DocumentListProps)
{
    const { translate } = useTranslator();
    const rows = orderedDocuments(snapshot.documents).map((planningDocument) => (
        <DocumentRow key={planningDocument.path} snapshot={snapshot} planningDocument={planningDocument} selected={selected === planningDocument.path} onSelect={onSelect} />
    ));

    if (snapshot.navigation.some((item) => item.kind === "outline")) {
        rows.splice(outlineRowPosition(snapshot.documents), 0, <OutlineRow key={OUTLINE_PATH} chapters={snapshot.outline.length} />);
    }

    return (
        <Card className="plan__documents">
            <CardTitle icon="file">{translate("plan.documents")}</CardTitle>
            <div class="document-list">{rows}</div>
            <p class="card__footnote">{translate("plan.dependsOnType")}</p>
        </Card>
    );
}

interface DocumentRowProps
{
    snapshot: ProjectSnapshot;
    planningDocument: PlanningDocument;
    selected: boolean;
    onSelect: (path: string) => void;
}

/** A button to its card when the document has one; a link to the timeline or to the problems when that is where it leads. */
function DocumentRow({ snapshot, planningDocument, selected, onSelect }: DocumentRowProps)
{
    const translator = useTranslator();
    const { path, state } = planningDocument;
    const broken = state === "missing" || state === "invalid";
    const content = (
        <RowContent
            icon={documentIcon(path)}
            broken={broken}
            name={documentName(planningDocument, translator)}
            path={path}
            figure={<Figure figure={documentFigure(planningDocument, snapshot.navigation, snapshot.timeline.length)} />}
        />
    );

    if (isReadable(planningDocument)) {
        return (
            <button type="button" class="document-row" aria-current={selected ? "true" : undefined} onClick={() => onSelect(path)}>
                {content}
            </button>
        );
    }

    if (broken) {
        return <a class="document-row" href="#/problems">{content}</a>;
    }

    if (isTimelineRow(planningDocument, snapshot.navigation)) {
        return <a class="document-row" href="#/timeline">{content}</a>;
    }

    return <div class="document-row">{content}</div>;
}

function OutlineRow({ chapters }: { chapters: number })
{
    const { translate } = useTranslator();

    return (
        <a class="document-row" href="#/outline">
            <RowContent
                icon="outline"
                broken={false}
                name={translate("plan.chapterOutline")}
                path={OUTLINE_PATH}
                figure={<span class="document-row__figure">{translate("common.chapters", { count: chapters })}</span>}
            />
        </a>
    );
}

interface RowContentProps
{
    icon: string;
    broken: boolean;
    name: string;
    path: string;
    figure: ComponentChildren;
}

function RowContent({ icon, broken, name, path, figure }: RowContentProps)
{
    return (
        <>
            <IconChip icon={icon} tone={broken ? "error" : "accent"} size="small" />
            <span class="document-row__text">
                <span class="document-row__name" dir="auto">{name}</span>
                <span class="document-row__path" dir="ltr">{path}</span>
            </span>
            {figure}
        </>
    );
}

function Figure({ figure }: { figure: DocumentFigure })
{
    const { translate } = useTranslator();

    switch (figure.kind) {
        case "missing":
            return (
                <span class="document-row__state">
                    <LevelBadge level="error" />
                    <Chip tone="error">{translate("plan.missing")}</Chip>
                </span>
            );
        case "invalid":
            return (
                <span class="document-row__state">
                    <LevelBadge level="error" />
                    <span class="document-row__unreadable">{translate("plan.cannotBeRead")}</span>
                </span>
            );
        case "sample":
            return <span class="document-row__state"><Chip>{translate("common.notWrittenYet")}</Chip></span>;
        case "events":
            return <span class="document-row__figure">{translate("common.events", { count: figure.count })}</span>;
        case "acts":
            return <span class="document-row__figure">{translate("plan.acts", { count: figure.count })}</span>;
        case "words":
            return <span class="document-row__figure">{translate("common.words", { count: figure.count })}</span>;
        case "none":
            return null;
    }
}
