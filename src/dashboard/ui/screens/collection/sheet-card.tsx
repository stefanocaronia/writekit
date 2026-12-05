import type { CollectionEntry } from "../../data/index.ts";
import { Card, CardTitle, Chip, Markdown } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";

/** The entry's own text: its `## ` sections with their length, an empty one flagged, then the whole text to read. */
export function SheetCard({ entry }: { entry: CollectionEntry })
{
    const { translate } = useTranslator();
    const body = entry.body ?? "";

    if (!body.trim() && entry.sections.length === 0) {
        return null;
    }

    return (
        <Card className="entry-sheet">
            <CardTitle icon="file">{translate("collections.sheet")}</CardTitle>
            {entry.sections.length > 0 && (
                <ul class="entry-sheet__sections">
                    {entry.sections.map((section, index) => (
                        <li class="entry-sheet__section" key={index}>
                            <span dir="auto">{section.heading}</span>
                            {section.words > 0
                                ? <span class="entry-sheet__words">{translate("common.words", { count: section.words })}</span>
                                : <Chip tone="warning">{translate("collections.emptySection")}</Chip>}
                        </li>
                    ))}
                </ul>
            )}
            <Markdown source={body} title={[entry.key]} empty={translate("common.nothingWritten")} />
        </Card>
    );
}
