import type { NavigationItem } from "../data/index.ts";
import { collectionLabel } from "../format/index.ts";
import type { Translator } from "../i18n/index.ts";

/** An item's name in the language: `navigation.<kind>`, or the collection's name; the snapshot's label when no translation has it. */
export function navigationLabel(item: NavigationItem, translator: Translator): string
{
    if (item.kind === "collection") {
        return collectionLabel({ folder: item.folder ?? item.id, label: item.label }, translator);
    }

    const key = `navigation.${item.kind}`;
    return translator.has(key) ? translator.translate(key) : item.label;
}
