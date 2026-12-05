import type { PlanningDocument } from "../../data/index.ts";
import { Card, CardTitle, Chip, EditorLink, Markdown, StructuredData } from "../../components/index.ts";
import { formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { documentActs, documentAnchor, documentIcon, documentName, type Act } from "./documents.ts";

interface DocumentCardProps
{
    planningDocument: PlanningDocument;
    /** The moment "edited today" is measured from. */
    now: Date;
}

/** A readable document in full: Markdown as reading text, YAML as rows; the acts first when the document lists them. */
export function DocumentCard({ planningDocument, now }: DocumentCardProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { path, format, state, words, modifiedAt, data, body } = planningDocument;
    const name = documentName(planningDocument, translator);
    const acts = documentActs(planningDocument);
    const edited = modifiedAt ? formatRelativeTime(modifiedAt, now, language) : "";
    const chips = (
        <div class="document-card__chips">
            {format === "markdown" && <Chip>{translate("common.words", { count: words })}</Chip>}
            {edited && <Chip icon="clock">{translate("common.edited", { when: edited })}</Chip>}
            {state !== "missing" && <EditorLink path={path} />}
        </div>
    );

    return (
        <Card id={documentAnchor(path)} className="document-card">
            <CardTitle icon={documentIcon(path)} action={chips}>
                <span dir="auto">{name}</span>
            </CardTitle>
            {state === "sample" && <p class="card__quiet">{translate("plan.sample")}</p>}
            {acts.length > 0 && <Acts acts={acts} />}
            {format === "markdown"
                ? <Markdown source={body} title={[name, planningDocument.name]} empty={translate("common.nothingWritten")} />
                : <DataBody data={data} />}
        </Card>
    );
}

function Acts({ acts }: { acts: Act[] })
{
    const { translate } = useTranslator();

    return (
        <div class="acts">
            {acts.map((act, index) => (
                <div class="acts__act" key={index}>
                    <span class="acts__label">{translate("plan.act", { number: index + 1 })}</span>
                    {act.name && <h3 class="acts__name" dir="auto">{act.name}</h3>}
                    {act.summary && <p class="acts__summary" dir="auto">{act.summary}</p>}
                </div>
            ))}
        </div>
    );
}

function DataBody({ data }: { data: Record<string, unknown> })
{
    const { translate } = useTranslator();

    if (Object.keys(data).length === 0) {
        return <p class="card__quiet">{translate("common.nothingWritten")}</p>;
    }

    return <StructuredData data={data} />;
}
