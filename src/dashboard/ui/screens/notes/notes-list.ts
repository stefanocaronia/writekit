import type { ProjectSnapshot } from "../../data/index.ts";
import { matchable } from "../../format/index.ts";
import { entryName } from "../../navigation/index.ts";

export type Note = ProjectSnapshot["notes"][number];

/** The notes, most recently edited first; notes edited at the same moment by file name. */
export function notesByRecency(notes: Note[]): Note[]
{
    return [...notes].sort((a, b) => Date.parse(b.modifiedAt) - Date.parse(a.modifiedAt) || a.path.localeCompare(b.path));
}

/** A note's name in the address: its file name without extension, "notes/big-idea.md" → "big-idea". */
export function noteName(note: Pick<Note, "path">): string
{
    return entryName(note.path);
}

/** The note's file name, "big-idea.md". */
export function noteFile(note: Pick<Note, "path">): string
{
    return note.path.slice(note.path.lastIndexOf("/") + 1);
}

/** The note the address names; else the first one. */
export function selectedNote(notes: Note[], name: string | undefined): Note | undefined
{
    return notes.find((note) => name !== undefined && noteName(note) === name) ?? notes[0];
}

/** The notes whose title or file name contains the query, ignoring case and accents; all of them for an empty query. */
export function filterNotes(notes: Note[], query: string): Note[]
{
    const wanted = matchable(query.trim());

    if (!wanted) {
        return notes;
    }

    return notes.filter((note) => matchable(note.title).includes(wanted) || matchable(noteFile(note)).includes(wanted));
}
