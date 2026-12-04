import type { Collection, CollectionEntry, Issue } from "../../data/index.ts";
import { Card, CardTitle, LevelBadge } from "../../components/index.ts";
import { listParts } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { entryHref, findEntry, type EntryInCollection } from "../../navigation/index.ts";
import { GRAPH_LIMIT, ellipsePositions, gatherNeighbours, notFoundFolders, relationLabel, type Neighbour } from "./relations.ts";

interface RelationshipsCardProps
{
    entry: CollectionEntry;
    collection: Collection;
    collections: Collection[];
    issues: Issue[];
    /** Opens an entry in its own collection's screen. */
    onOpen: (target: EntryInCollection) => void;
}

/** The entries this one references and those that reference it: a small graph, then the same as text. Nothing when there are none. */
export function RelationshipsCard({ entry, collection, collections, issues, onOpen }: RelationshipsCardProps)
{
    const { translate } = useTranslator();
    const neighbours = gatherNeighbours(entry, collection, collections);

    if (neighbours.length === 0) {
        return null;
    }

    const shown = neighbours.slice(0, GRAPH_LIMIT);
    const hidden = neighbours.length - shown.length;
    const incoming = neighbours.filter((neighbour) => neighbour.incoming.length > 0);

    return (
        <Card className="entry-relations">
            <CardTitle icon="link">{translate("collections.relationships")}</CardTitle>
            <RelationGraph name={entry.key} neighbours={shown} onOpen={onOpen} />
            {hidden > 0 && <p class="relation-graph__more">{translate("collections.moreNeighbours", { count: hidden })}</p>}
            {entry.references.length > 0 && (
                <ul class="relation-list">
                    {entry.references.map((reference, index) => (
                        <OutgoingRow key={index} entry={entry} collection={collection} collections={collections} issues={issues} reference={reference} />
                    ))}
                </ul>
            )}
            {incoming.length > 0 && (
                <>
                    <h3 class="entry-section">{translate("collections.referencedBy")}</h3>
                    <ul class="relation-list">
                        {incoming.map((neighbour) => (
                            <li class="relation-list__row" key={neighbour.id}>
                                <EntryName name={neighbour.name} target={neighbour.target} />
                                <span class="relation-list__kind" dir="auto">{neighbour.incoming.join(", ")}</span>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Card>
    );
}

interface RelationGraphProps
{
    name: string;
    neighbours: Neighbour[];
    onOpen: (target: EntryInCollection) => void;
}

/**
 * The selected entry in the centre and its neighbours evenly on an ellipse, joined by lines labelled with the relation:
 * solid when the entry references the neighbour, dashed when only the neighbour references it. The box keeps its
 * geometry left to right in every language; the names inside follow their own direction.
 */
function RelationGraph({ name, neighbours, onOpen }: RelationGraphProps)
{
    const { translate } = useTranslator();
    const points = ellipsePositions(neighbours.length);

    return (
        <div class="relation-graph" role="group" aria-label={translate("collections.graphLabel", { name })} dir="ltr">
            <svg class="relation-graph__edges" aria-hidden="true" focusable="false" viewBox="0 0 100 100" preserveAspectRatio="none">
                {neighbours.map((neighbour, index) => (
                    <line
                        key={neighbour.id}
                        class={`relation-graph__edge${neighbour.outgoing.length === 0 ? " relation-graph__edge--incoming" : ""}`}
                        x1="50"
                        y1="50"
                        x2={String(points[index].x)}
                        y2={String(points[index].y)}
                    />
                ))}
            </svg>
            {neighbours.map((neighbour, index) => (
                <span
                    key={`label-${neighbour.id}`}
                    aria-hidden="true"
                    class="relation-graph__label"
                    dir="auto"
                    style={{ left: `${(50 + points[index].x) / 2}%`, top: `${(50 + points[index].y) / 2}%` }}
                >
                    {(neighbour.outgoing.length > 0 ? neighbour.outgoing : neighbour.incoming).join(", ")}
                </span>
            ))}
            <span class="relation-graph__pill relation-graph__pill--centre" dir="auto" style={{ left: "50%", top: "50%" }}>{name}</span>
            {neighbours.map((neighbour, index) => {
                const position = { left: `${points[index].x}%`, top: `${points[index].y}%` };
                const target = neighbour.target;

                if (!target) {
                    return <span key={neighbour.id} class="relation-graph__pill relation-graph__pill--missing" dir="auto" style={position}>{neighbour.name}</span>;
                }

                return (
                    <button key={neighbour.id} type="button" class="relation-graph__pill" dir="auto" style={position} onClick={() => onOpen(target)}>
                        {neighbour.name}
                    </button>
                );
            })}
        </div>
    );
}

interface OutgoingRowProps
{
    entry: CollectionEntry;
    collection: Collection;
    collections: Collection[];
    issues: Issue[];
    reference: CollectionEntry["references"][number];
}

/** "ally → Tobias Wren"; a name no entry has gets a warning and where the check looked for it. */
function OutgoingRow({ entry, collection, collections, issues, reference }: OutgoingRowProps)
{
    const { translate, translateParts, language } = useTranslator();
    const target = reference.resolved ? findEntry(reference.target, collections, collection.folder) : undefined;
    const relation = <span class="relation-list__kind" dir="auto">{relationLabel(reference)}</span>;

    if (target) {
        return (
            <li class="relation-list__row">
                <span class="relation-list__reference">{translateParts("collections.reference", { relation, name: <EntryName name={target.entry.key} target={target} /> })}</span>
            </li>
        );
    }

    const folders = notFoundFolders(issues, entry.path, reference.target);
    const where = folders.length > 0
        ? translateParts("collections.notFoundIn", {
            folders: (
                <span>
                    {listParts(folders, language, "disjunction").map((part, index) => (part.item ? <code class="code" key={index}>{part.value}</code> : part.value))}
                </span>
            ),
        })
        : translate("collections.notFound");

    return (
        <li class="relation-list__row relation-list__row--missing">
            <span class="relation-list__reference">{translateParts("collections.reference", { relation, name: <span dir="auto">{reference.target}</span> })}</span>
            <span class="relation-list__missing">
                <LevelBadge level="warning" />
                <span>{where}</span>
            </span>
        </li>
    );
}

/** A neighbour's name: a link to its entry when it has one. */
function EntryName({ name, target }: { name: string; target: EntryInCollection | undefined })
{
    if (!target) {
        return <span dir="auto">{name}</span>;
    }

    return <a class="relation-list__name" href={entryHref(target)} dir="auto">{name}</a>;
}
