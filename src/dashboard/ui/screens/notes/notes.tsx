import { useState } from "preact/hooks";
import type { ProjectSnapshot } from "../../data/index.ts";
import { EmptyState, ScreenHeader } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { filterNotes, noteName, notesByRecency, selectedNote } from "./notes-list.ts";
import { NoteList } from "./note-list.tsx";
import { NoteCard } from "./note-card.tsx";
import { ReferenceCard } from "./reference-card.tsx";

const NOTES_FOLDER = "notes/";

interface NotesProps
{
    snapshot: ProjectSnapshot;
    /** The moment "edited today" is measured from. */
    now: Date;
    /** The note the address names, `#/notes/<name>`. */
    note: string | undefined;
    /** Called with the name of the note the person selects. */
    onSelect: (name: string) => void;
}

/** The notes, most recent first, with the selected one to read; the reference material listed under them. */
export function Notes({ snapshot, now, note, onSelect }: NotesProps)
{
    const { translate, translateParts } = useTranslator();
    const [query, setQuery] = useState("");
    const notes = notesByRecency(snapshot.notes);
    const rows = filterNotes(notes, query);
    const selected = selectedNote(notes, note);
    const counts = [
        translate("notes.count", { count: notes.length }),
        snapshot.reference.length > 0 ? translate("notes.referenceCount", { count: snapshot.reference.length }) : "",
    ].filter((part) => part).join(" · ");
    const kicker = (
        <>
            <span dir="ltr">{NOTES_FOLDER}</span>
            {` · ${counts}`}
        </>
    );

    return (
        <div class="screen notes">
            <ScreenHeader kicker={kicker} icon="notes" title={translate("navigation.notes")} />
            {!selected
                ? (
                    <>
                        <EmptyState
                            icon="notes"
                            title={translate("notes.empty")}
                            hint={translateParts("notes.emptyHint", { folder: <code class="code">{NOTES_FOLDER}</code> })}
                        />
                        <ReferenceCard files={snapshot.reference} now={now} />
                    </>
                )
                : (
                    <div class="notes__columns">
                        <div class="notes__side">
                            <NoteList
                                notes={notes}
                                rows={rows}
                                selected={noteName(selected)}
                                onSelect={onSelect}
                                query={query}
                                onQueryChange={setQuery}
                                now={now}
                            />
                            <ReferenceCard files={snapshot.reference} now={now} />
                        </div>
                        <NoteCard note={selected} now={now} />
                    </div>
                )}
        </div>
    );
}
