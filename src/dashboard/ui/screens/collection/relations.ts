import type { Collection, CollectionEntry, Issue } from "../../data/index.ts";
import { findEntry, type EntryInCollection } from "../../navigation/index.ts";

/** An entry linked to the selected one, or a name it points to that no entry has. */
export interface Neighbour
{
    /** Tells neighbours apart: the entry's folder and path, or the missing name. */
    id: string;
    name: string;
    /** The entry, when the name resolves to one. */
    target?: EntryInCollection;
    /** How the selected entry names it: each reference's kind, else its label. */
    outgoing: string[];
    /** How it names the selected entry. */
    incoming: string[];
}

/** A neighbour's place around the centre of the graph, in percent of the box. */
export interface GraphPoint
{
    x: number;
    y: number;
}

/** At most this many neighbours are drawn; the others are counted under the graph. */
export const GRAPH_LIMIT = 12;

// The ellipse the neighbours sit on, in percent of the box's half width and half height.
const RADIUS_X = 40;
const RADIUS_Y = 40;
const MISSING_REFERENCE = "references.missing";
const NOT_FOUND_IN = " not found in ";
const FOLDER_SEPARATOR = " or ";

/**
 * The entries the selected one references and the entries that reference it, across collections: outgoing first in
 * the order written, then those that only reference it, in the collections' order. A name no entry has is a neighbour
 * without target.
 */
export function gatherNeighbours(entry: CollectionEntry, collection: Collection, collections: Collection[]): Neighbour[]
{
    const neighbours = new Map<string, Neighbour>();
    const neighbourFor = (id: string, name: string, target?: EntryInCollection): Neighbour => {
        let neighbour = neighbours.get(id);

        if (!neighbour) {
            neighbour = { id, name, target, outgoing: [], incoming: [] };
            neighbours.set(id, neighbour);
        }

        return neighbour;
    };

    for (const reference of entry.references) {
        const target = reference.resolved ? findEntry(reference.target, collections, collection.folder) : undefined;

        if (target?.entry === entry) {
            continue;
        }

        const neighbour = target
            ? neighbourFor(entryId(target), target.entry.key, target)
            : neighbourFor(`missing:${reference.target.trim().toLowerCase()}`, reference.target);
        neighbour.outgoing.push(relationLabel(reference));
    }

    for (const other of collections) {
        for (const candidate of other.entries) {
            if (candidate === entry) {
                continue;
            }

            for (const reference of candidate.references) {
                const target = reference.resolved ? findEntry(reference.target, collections, other.folder) : undefined;

                if (target?.entry === entry) {
                    const source = { collection: other, entry: candidate };
                    neighbourFor(entryId(source), candidate.key, source).incoming.push(relationLabel(reference));
                }
            }
        }
    }

    const all = [...neighbours.values()];
    return [...all.filter((neighbour) => neighbour.outgoing.length > 0), ...all.filter((neighbour) => neighbour.outgoing.length === 0)];
}

/** What a reference says about its target: its kind ("ally") when written, else the type definition's label. */
export function relationLabel(reference: CollectionEntry["references"][number]): string
{
    return reference.kind ?? reference.label;
}

/** `count` points evenly spaced on an ellipse around the centre, the first at the top, going clockwise. */
export function ellipsePositions(count: number): GraphPoint[]
{
    return Array.from({ length: count }, (_, index) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
        return { x: round(50 + RADIUS_X * Math.cos(angle)), y: round(50 + RADIUS_Y * Math.sin(angle)) };
    });
}

/**
 * The folders the check looked in for a name that no entry has, as its warning about the file says them ("characters/");
 * none when the check did not report it.
 */
export function notFoundFolders(issues: Issue[], path: string, target: string): string[]
{
    const marker = `"${target}"${NOT_FOUND_IN}`;
    const issue = issues.find((candidate) => candidate.code === MISSING_REFERENCE && candidate.file === path && candidate.message.includes(marker));

    if (!issue) {
        return [];
    }

    const destination = issue.message.slice(issue.message.lastIndexOf(marker) + marker.length).trim();
    return destination.split(FOLDER_SEPARATOR).map((folder) => folder.trim()).filter((folder) => folder.length > 0);
}

function entryId({ collection, entry }: EntryInCollection): string
{
    return `${collection.folder}:${entry.path}`;
}

function round(value: number): number
{
    return Math.round(value * 100) / 100;
}
