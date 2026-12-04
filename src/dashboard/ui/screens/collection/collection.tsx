import { useState } from "preact/hooks";
import type { Collection, ProjectSnapshot } from "../../data/index.ts";
import { Card, IconChip, ScreenHeader } from "../../components/index.ts";
import { collectionLabel } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { entryName, type EntryInCollection } from "../../navigation/index.ts";
import { chapterNumbers, defaultOrder, filterEntries, hasAppearances, offersBothOrders, selectedEntry, sortEntries, type EntryOrder } from "./entries.ts";
import { EntryList } from "./entry-list.tsx";
import { EntryCard } from "./entry-card.tsx";
import { AppearancesCard } from "./appearances-card.tsx";
import { RelationshipsCard } from "./relationships-card.tsx";
import { SheetCard } from "./sheet-card.tsx";

interface CollectionScreenProps
{
    snapshot: ProjectSnapshot;
    collection: Collection;
    /** The entry the address names, `#/collection/<folder>/<entry>`. */
    entry: string | undefined;
    /** Called with the file name of the entry the person selects in the list. */
    onSelect: (entry: string) => void;
    /** Called when the person opens a related entry, which may be in another collection. */
    onOpen: (target: EntryInCollection) => void;
}

/** One collection: its entries with their presence in the chapters, and the selected entry with its appearances, relationships and sheet. */
export function CollectionScreen({ snapshot, collection, entry, onSelect, onOpen }: CollectionScreenProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const [order, setOrder] = useState<EntryOrder>(() => defaultOrder(collection));
    const [query, setQuery] = useState("");
    const numbers = chapterNumbers(snapshot.chapters);
    const showStrip = hasAppearances(collection) && numbers.length > 0;
    const ordered = sortEntries(collection.entries, order, language);
    const rows = filterEntries(ordered, query, collection.keyField);
    const selected = selectedEntry(ordered, entry);
    const kicker = (
        <>
            <span dir="ltr">{`${collection.folder}/`}</span>
            {` · ${translate("collections.entries", { count: collection.entries.length })}`}
        </>
    );

    return (
        <div class="screen collection">
            <ScreenHeader kicker={kicker} icon={collection.icon ?? "collection"} title={collectionLabel(collection, translator)} />
            {!selected
                ? <EmptyCollection collection={collection} />
                : (
                    <div class="collection__columns">
                        <EntryList
                            collection={collection}
                            rows={rows}
                            stripChapters={showStrip ? numbers : null}
                            issues={snapshot.check.issues}
                            selected={entryName(selected.path)}
                            onSelect={onSelect}
                            order={order}
                            onOrderChange={offersBothOrders(collection) ? setOrder : null}
                            query={query}
                            onQueryChange={setQuery}
                        />
                        <div class="collection__entry">
                            <EntryCard entry={selected} collection={collection} collections={snapshot.collections} issues={snapshot.check.issues} />
                            <AppearancesCard entry={selected} chapters={snapshot.chapters} outline={snapshot.outline} />
                            <RelationshipsCard entry={selected} collection={collection} collections={snapshot.collections} issues={snapshot.check.issues} onOpen={onOpen} />
                            <SheetCard entry={selected} />
                        </div>
                    </div>
                )}
        </div>
    );
}

function EmptyCollection({ collection }: { collection: Collection })
{
    const { translate, translateParts } = useTranslator();

    return (
        <Card className="collection__empty">
            <IconChip icon={collection.icon ?? "collection"} size="large" />
            <p class="collection__empty-title">{translate("collections.emptyTitle")}</p>
            <p class="card__quiet">{translateParts("collections.emptyHint", { folder: <code class="code">{`${collection.folder}/`}</code> })}</p>
        </Card>
    );
}
