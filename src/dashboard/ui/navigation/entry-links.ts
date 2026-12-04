import type { Collection, CollectionEntry } from "../data/index.ts";
import type { DataLink } from "../components/index.ts";
import { collectionHref, entryName } from "./routes.ts";

/** An entry with the collection it belongs to. */
export interface EntryInCollection
{
    collection: Collection;
    entry: CollectionEntry;
}

/** The entry whose key is `name`, ignoring case and outer spaces: first in `preferred`'s folder, then in the collections' order. */
export function findEntry(name: string, collections: Collection[], preferred?: string): EntryInCollection | undefined
{
    const wanted = comparableKey(name);

    if (!wanted) {
        return undefined;
    }

    const ordered = [...collections.filter((collection) => collection.folder === preferred), ...collections.filter((collection) => collection.folder !== preferred)];

    for (const collection of ordered) {
        const entry = collection.entries.find((candidate) => comparableKey(candidate.key) === wanted);

        if (entry) {
            return { collection, entry };
        }
    }

    return undefined;
}

/** The link of a value that names a collection entry: that entry in its collection's screen, with the collection's icon. */
export function entryLink(text: string, collections: Collection[]): DataLink | undefined
{
    const found = findEntry(text, collections);
    return found ? { href: entryHref(found), icon: found.collection.icon ?? undefined } : undefined;
}

/** The address of an entry in its collection's screen. */
export function entryHref({ collection, entry }: EntryInCollection): string
{
    return collectionHref(collection.folder, entryName(entry.path));
}

/** Keys and references are compared as the check compares them: trimmed and lower-case. */
function comparableKey(value: string): string
{
    return value.trim().toLowerCase();
}
