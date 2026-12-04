import type { ChapterEntry, CollectionEntry, OutlineEntry } from "../../data/index.ts";
import { Card, CardTitle, ChapterChip } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { manuscriptHref, routeHref } from "../../navigation/index.ts";
import { appearanceGroups, chapterNumbers, entryChapters, type AppearanceChapter } from "./entries.ts";

interface AppearancesCardProps
{
    entry: CollectionEntry;
    chapters: ChapterEntry[];
    outline: OutlineEntry[];
}

/** The chapters that name the entry, in the manuscript and in the outline; nothing when none does. */
export function AppearancesCard({ entry, chapters, outline }: AppearancesCardProps)
{
    const { translate } = useTranslator();

    if (entry.appearsIn.length === 0) {
        return null;
    }

    const groups = appearanceGroups(entry, chapters, outline);
    const both = groups.manuscript.length > 0 && groups.outline.length > 0;
    const total = chapterNumbers(chapters).length;

    return (
        <Card className="entry-appearances">
            <CardTitle icon="manuscript">{translate("collections.appearsIn")}</CardTitle>
            {groups.manuscript.length > 0 && (
                <ChapterGroup
                    title={both ? translate("navigation.manuscript") : undefined}
                    chapters={groups.manuscript}
                    href={(chapter) => (chapter.anchor ? manuscriptHref(chapter.anchor) : undefined)}
                />
            )}
            {groups.outline.length > 0 && (
                <ChapterGroup title={both ? translate("navigation.outline") : undefined} chapters={groups.outline} href={() => routeHref({ kind: "outline" })} />
            )}
            {total > 0 && <p class="entry-appearances__total">{translate("collections.ofChapters", { present: entryChapters(entry).length, count: total })}</p>}
        </Card>
    );
}

interface ChapterGroupProps
{
    /** Shown when both groups are. */
    title: string | undefined;
    chapters: AppearanceChapter[];
    href: (chapter: AppearanceChapter) => string | undefined;
}

function ChapterGroup({ title, chapters, href }: ChapterGroupProps)
{
    return (
        <div class="entry-appearances__group">
            {title && <h3 class="entry-section">{title}</h3>}
            <div class="entry-appearances__chips">
                {chapters.map((chapter) => <ChapterChip key={chapter.path} number={chapter.number} title={chapter.title} href={href(chapter)} />)}
            </div>
        </div>
    );
}
