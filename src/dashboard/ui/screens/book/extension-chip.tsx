import type { BookExtension } from "../../data/index.ts";
import { useTranslator } from "../../i18n/index.ts";

interface ExtensionChipProps
{
    /** The name as the files write it: `default`, `a5`, `plaintext`. */
    name: string;
    source: BookExtension["source"];
}

/** A theme, preset or other extension by name, with where it comes from: built in, this project or an npm package. */
export function ExtensionChip({ name, source }: ExtensionChipProps)
{
    return (
        <span class="chip chip--regular extension-chip">
            <span class="extension-chip__name" dir="ltr">{name}</span>
            <SourceTag source={source} />
        </span>
    );
}

/** Where an extension comes from, as a small grey tag. */
export function SourceTag({ source }: { source: BookExtension["source"] })
{
    const { translate } = useTranslator();
    return <span class={`source-tag source-tag--${source}`}>{translate(`book.source.${source}`)}</span>;
}
