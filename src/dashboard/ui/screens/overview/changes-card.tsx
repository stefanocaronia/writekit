import type { BuildChanges, ChapterEntry } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { formatDateTime, formatWordDelta } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { changeRows, type ChangeKind } from "./changes.ts";

// The Overview shows the first five changes; a screen with room passes its own limit.
const SHOWN_ROWS = 5;
const KIND_ICONS: Record<ChangeKind, string> = {
    added: "plus",
    removed: "error",
    modified: "pen",
};

interface ChangesCardProps
{
    changes: BuildChanges | null;
    chapters: ChapterEntry[];
    /** Rows shown before "and N more". */
    limit?: number;
}

/** What changed in the chapters since the last build. */
export function ChangesCard({ changes, chapters, limit = SHOWN_ROWS }: ChangesCardProps)
{
    const { translate } = useTranslator();

    return (
        <Card>
            <CardTitle icon="clock">{translate("overview.changes.title")}</CardTitle>
            <ChangesBody changes={changes} chapters={chapters} limit={limit} />
        </Card>
    );
}

function ChangesBody({ changes, chapters, limit }: Required<ChangesCardProps>)
{
    const translator = useTranslator();
    const { translate, language } = translator;

    if (changes === null) {
        return <p class="card__quiet">{translate("overview.changes.noBuild")}</p>;
    }

    const rows = changeRows(changes, chapters);

    if (rows.length === 0) {
        return <p class="card__quiet">{translate("overview.changes.nothingChanged")}</p>;
    }

    const hidden = rows.length - limit;
    const compared = formatDateTime(changes.comparedWith, language);

    return (
        <>
            {rows.slice(0, limit).map((row, index) => (
                <div class="change-row" key={index}>
                    <Icon name={KIND_ICONS[row.kind]} size={16} className={`change-row__icon change-row--${row.kind}`} />
                    <span class={`change-row__kind change-row--${row.kind}`}>{translate(`overview.changes.${row.kind}`)}</span>
                    <span class="change-row__title">
                        {row.title}
                        {row.delta !== undefined && <span class="change-row__delta"> {formatWordDelta(row.delta, translator)}</span>}
                    </span>
                </div>
            ))}
            {hidden > 0 && <span class="card__footnote">{translate("overview.changes.more", { count: hidden })}</span>}
            {compared && <span class="card__footnote">{translate("overview.changes.comparedWith", { date: compared })}</span>}
        </>
    );
}
