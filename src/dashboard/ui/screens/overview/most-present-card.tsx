import type { Collection } from "../../data/index.ts";
import { Avatar, Card, CardTitle, Meter } from "../../components/index.ts";
import { collectionLabel } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { routeHref } from "../../navigation/index.ts";
import { mostPresent } from "./presence.ts";

interface MostPresentCardProps
{
    collections: Collection[];
    /** Numbered chapters: a bar is full when an entry is in all of them. */
    chapterCount: number;
}

/** The entries of the most present collection that appear in the most chapters; nothing when no entry appears anywhere. */
export function MostPresentCard({ collections, chapterCount }: MostPresentCardProps)
{
    const translator = useTranslator();
    const { translate } = translator;
    const present = mostPresent(collections);

    if (!present) {
        return null;
    }

    const { collection, entries } = present;
    const label = collectionLabel(collection, translator);
    const scale = Math.max(chapterCount, ...entries.map((entry) => entry.chapters), 1);
    const action = <a class="card__link" href={routeHref({ kind: "collection", folder: collection.folder })}>{label}</a>;

    return (
        <Card>
            <CardTitle icon={collection.icon} action={action}>{translate("overview.mostPresent.title", { collection: label })}</CardTitle>
            <div class="presence">
                {entries.map((entry, index) => (
                    <div class="presence__row" key={entry.name}>
                        <span class="presence__name">
                            <Avatar name={entry.name} emphasis={index === 0} />
                            <span class="presence__label">{entry.name}</span>
                        </span>
                        <Meter fraction={entry.chapters / scale} />
                        <span class="presence__count">{translate("overview.mostPresent.chapters", { count: entry.chapters })}</span>
                    </div>
                ))}
            </div>
        </Card>
    );
}
