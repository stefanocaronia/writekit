import { useRef } from "preact/hooks";
import type { Collection, CollectionEntry, Issue } from "../../data/index.ts";
import { Card, CardTitle, Chip, Icon, LevelBadge } from "../../components/index.ts";
import { collectionLabel, formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { entryName } from "../../navigation/index.ts";
import { fileIssues, strongestLevel } from "../outline/index.ts";
import { FILTER_THRESHOLD, entryChapters, primaryAttribute, type EntryOrder } from "./entries.ts";
import { IdentityMark } from "./identity-mark.tsx";
import { PresenceStrip } from "./presence-strip.tsx";

interface EntryListProps
{
    collection: Collection;
    /** The entries to show, filtered and in order. */
    rows: CollectionEntry[];
    /** The numbered chapters; the presence strip is drawn only when this is set. */
    stripChapters: number[] | null;
    issues: Issue[];
    /** The file name of the selected entry. */
    selected: string | undefined;
    onSelect: (entry: string) => void;
    order: EntryOrder;
    /** Null when only one order makes sense: no sort control. */
    onOrderChange: ((order: EntryOrder) => void) | null;
    query: string;
    onQueryChange: (query: string) => void;
}

/** One row per entry: mark, name, primary attribute, presence and problems; a row selects its entry, the arrow keys move the selection. */
export function EntryList({ collection, rows, stripChapters, issues, selected, onSelect, order, onOrderChange, query, onQueryChange }: EntryListProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const buttons = useRef(new Map<string, HTMLButtonElement>());
    const total = collection.entries.length;
    const columns = listColumns(collection, stripChapters !== null, issues);

    const move = (event: KeyboardEvent, position: number) => {
        const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        const next = rows[position + step];

        if (step === 0 || !next) {
            return;
        }

        event.preventDefault();
        onSelect(entryName(next.path));
        buttons.current.get(next.path)?.focus();
    };

    const sortControl = onOrderChange && (
        <div class="segmented segmented--compact" role="group" aria-label={translate("collections.order")}>
            <OrderButton pressed={order === "presence"} onClick={() => onOrderChange("presence")}>{translate("collections.byPresence")}</OrderButton>
            <OrderButton pressed={order === "name"} onClick={() => onOrderChange("name")}>{translate("collections.byName")}</OrderButton>
        </div>
    );

    return (
        <Card className="collection__list">
            <CardTitle icon={collection.icon} action={sortControl || undefined}>{collectionLabel(collection, translator)}</CardTitle>
            {total > FILTER_THRESHOLD && (
                <div class="entry-filter">
                    <label class="entry-filter__field">
                        <span class="visually-hidden">{translate("collections.filterLabel")}</span>
                        <Icon name="search" size={16} className="entry-filter__icon" />
                        <input
                            type="search"
                            class="entry-filter__input"
                            placeholder={translate("collections.filterPlaceholder")}
                            value={query}
                            onInput={(event) => onQueryChange((event.currentTarget as HTMLInputElement).value)}
                        />
                    </label>
                    <span class="entry-filter__showing" aria-live="polite">{translate("collections.showing", { shown: rows.length, total })}</span>
                </div>
            )}
            <div class="entry-list">
                <div class="entry-list__grid" style={{ gridTemplateColumns: columns.template }}>
                    {columns.strip && stripChapters && stripChapters.length > 0 && (
                        <div class="entry-list__head">
                            <span />
                            {columns.attribute && <span />}
                            <span class="entry-list__axis">
                                {translate("collections.chaptersAxis", {
                                    first: formatNumber(stripChapters[0], language),
                                    last: formatNumber(stripChapters[stripChapters.length - 1], language),
                                })}
                            </span>
                            <span />
                            {columns.badge && <span />}
                        </div>
                    )}
                    {rows.map((entry, position) => (
                        <button
                            type="button"
                            key={entry.path}
                            ref={(element) => {
                                if (element) {
                                    buttons.current.set(entry.path, element);
                                } else {
                                    buttons.current.delete(entry.path);
                                }
                            }}
                            class="entry-list__row"
                            aria-pressed={entryName(entry.path) === selected ? "true" : "false"}
                            onClick={() => onSelect(entryName(entry.path))}
                            onKeyDown={(event) => move(event, position)}
                        >
                            <EntryRow entry={entry} collection={collection} columns={columns} stripChapters={stripChapters} issues={issues} />
                        </button>
                    ))}
                </div>
                {rows.length === 0 && <p class="entry-list__no-match">{translate("collections.noMatch")}</p>}
            </div>
        </Card>
    );
}

/** The optional columns of the list and the grid they make; every row shares the grid's columns. */
interface ListColumns
{
    attribute: boolean;
    strip: boolean;
    badge: boolean;
    template: string;
}

function listColumns(collection: Collection, strip: boolean, issues: Issue[]): ListColumns
{
    const attribute = collection.entries.some((entry) => primaryAttribute(entry, collection.keyField) !== null);
    const badge = collection.entries.some((entry) => fileIssues(issues, entry.path).length > 0);
    const parts = ["minmax(140px, 1fr)"];

    if (attribute) {
        parts.push("auto");
    }

    if (strip) {
        parts.push("auto", "auto");
    }

    if (badge) {
        parts.push("auto");
    }

    return { attribute, strip, badge, template: parts.join(" ") };
}

interface EntryRowProps
{
    entry: CollectionEntry;
    collection: Collection;
    columns: ListColumns;
    stripChapters: number[] | null;
    issues: Issue[];
}

function EntryRow({ entry, collection, columns, stripChapters, issues }: EntryRowProps)
{
    const { translate } = useTranslator();
    const attribute = primaryAttribute(entry, collection.keyField);
    const level = strongestLevel(fileIssues(issues, entry.path));
    const chapters = entryChapters(entry);

    return (
        <>
            <span class="entry-list__name">
                <IdentityMark collection={collection} name={entry.key} />
                <span class="entry-list__label" dir="auto">{entry.key}</span>
            </span>
            {columns.attribute && <span class="entry-list__attribute">{attribute && <Chip><span dir="auto">{attribute.value}</span></Chip>}</span>}
            {columns.strip && stripChapters && (
                <>
                    <PresenceStrip chapters={stripChapters} present={chapters} />
                    <span class="entry-list__count">{translate("collections.chapterCount", { count: chapters.length })}</span>
                </>
            )}
            {columns.badge && <span class="entry-list__badge">{level && <LevelBadge level={level} />}</span>}
        </>
    );
}

function OrderButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: string })
{
    return (
        <button type="button" class="segmented__button" aria-pressed={pressed ? "true" : "false"} onClick={onClick}>
            {children}
        </button>
    );
}
