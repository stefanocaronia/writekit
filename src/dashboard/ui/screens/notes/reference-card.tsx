import type { ProjectSnapshot } from "../../data/index.ts";
import { Card, CardTitle, IconChip } from "../../components/index.ts";
import { formatFileSize, formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";

/** The files of `reference/`, listed with their size and age but not opened: the server does not serve them. */
export function ReferenceCard({ files, now }: { files: ProjectSnapshot["reference"]; now: Date })
{
    const translator = useTranslator();
    const { translate, translateParts, language } = translator;

    if (files.length === 0) {
        return null;
    }

    return (
        <Card className="notes__reference">
            <CardTitle icon="folder">{translate("notes.reference")}</CardTitle>
            <div class="document-list">
                {files.map((file) => (
                    <div class="document-row" key={file.path}>
                        <IconChip icon="file" size="small" />
                        <span class="document-row__text">
                            <span class="document-row__path note-row__file" dir="ltr">{file.name}</span>
                        </span>
                        <span class="note-row__facts">
                            <span class="document-row__figure">{formatFileSize(file.sizeBytes, translator)}</span>
                            <span class="note-row__edited">{translate("common.edited", { when: formatRelativeTime(file.modifiedAt, now, language) })}</span>
                        </span>
                    </div>
                ))}
            </div>
            <p class="card__footnote">{translateParts("notes.referenceHint", { folder: <code class="code">reference/</code> })}</p>
        </Card>
    );
}
