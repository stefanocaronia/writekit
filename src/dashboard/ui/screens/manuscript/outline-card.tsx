import type { ChapterEntry, OutlineEntry } from "../../data/index.ts";
import { Card, CardTitle, Markdown } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { routeHref } from "../../navigation/index.ts";
import { PovLine, outlineRows } from "../outline/index.ts";
import { isNumbered, outlineEntry } from "./chapters.ts";

interface OutlineCardProps
{
    chapter: ChapterEntry;
    outline: OutlineEntry[];
}

/** What the outline says about a numbered chapter, and whether it agrees on the POV; nothing for section files or without an outline. */
export function OutlineCard({ chapter, outline }: OutlineCardProps)
{
    const { translate } = useTranslator();

    if (!isNumbered(chapter) || outline.length === 0) {
        return null;
    }

    const entry = outlineEntry(chapter, outline);
    const action = <a class="card__link" href={routeHref({ kind: "outline" })}>{translate("manuscript.openInOutline")}</a>;

    return (
        <Card className="manuscript-outline">
            <CardTitle icon="outline" action={action}>{translate("navigation.outline")}</CardTitle>
            {entry
                ? (
                    <>
                        <Markdown source={entry.body ?? ""} skipLeadingTitle empty={translate("common.nothingWritten")} />
                        <PovLine outline={outlineRows([entry])[0].pov} manuscript={chapter.pov} />
                    </>
                )
                : <p class="card__quiet">{translate("manuscript.noOutlineEntry")}</p>}
        </Card>
    );
}
