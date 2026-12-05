import { useRef } from "preact/hooks";
import { Card, CardTitle, FilterField, IconChip } from "../../components/index.ts";
import { formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { FILTER_THRESHOLD } from "../collection/index.ts";
import { noteFile, noteName, type Note } from "./notes-list.ts";

interface NoteListProps
{
    /** Every note, most recent first. */
    notes: Note[];
    /** The notes the filter leaves. */
    rows: Note[];
    /** The name of the selected note. */
    selected: string | undefined;
    onSelect: (name: string) => void;
    query: string;
    onQueryChange: (query: string) => void;
    now: Date;
}

/** One row per note, most recently edited first; a row selects its note, the arrow keys move the selection. */
export function NoteList({ notes, rows, selected, onSelect, query, onQueryChange, now }: NoteListProps)
{
    const { translate, language } = useTranslator();
    const buttons = useRef(new Map<string, HTMLButtonElement>());

    const move = (event: KeyboardEvent, position: number) => {
        const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        const next = rows[position + step];

        if (step === 0 || !next) {
            return;
        }

        event.preventDefault();
        onSelect(noteName(next));
        buttons.current.get(next.path)?.focus();
    };

    return (
        <Card className="notes__list">
            <CardTitle icon="notes">{translate("navigation.notes")}</CardTitle>
            {notes.length > FILTER_THRESHOLD && (
                <FilterField
                    label={translate("notes.filterLabel")}
                    placeholder={translate("notes.filterPlaceholder")}
                    query={query}
                    onQueryChange={onQueryChange}
                    shown={rows.length}
                    total={notes.length}
                />
            )}
            <div class="document-list">
                {rows.map((note, position) => (
                    <button
                        type="button"
                        key={note.path}
                        ref={(element) => {
                            if (element) {
                                buttons.current.set(note.path, element);
                            } else {
                                buttons.current.delete(note.path);
                            }
                        }}
                        class="document-row"
                        aria-current={noteName(note) === selected ? "true" : undefined}
                        onClick={() => onSelect(noteName(note))}
                        onKeyDown={(event) => move(event, position)}
                    >
                        <IconChip icon="notes" size="small" />
                        <span class="document-row__text">
                            <span class="document-row__name" dir="auto">{note.title}</span>
                            <span class="document-row__path" dir="ltr">{noteFile(note)}</span>
                        </span>
                        <span class="note-row__facts">
                            <span class="document-row__figure">{translate("common.words", { count: note.words })}</span>
                            <span class="note-row__edited">{translate("common.edited", { when: formatRelativeTime(note.modifiedAt, now, language) })}</span>
                        </span>
                    </button>
                ))}
            </div>
            {rows.length === 0 && <p class="card__quiet">{translate("notes.noMatch")}</p>}
        </Card>
    );
}
