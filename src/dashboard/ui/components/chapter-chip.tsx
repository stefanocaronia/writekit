import { useTranslator } from "../i18n/index.ts";
import { Icon } from "./icon.tsx";

interface ChapterChipProps
{
    number: number;
    /** The chapter's title; without one the chip shows the number only. */
    title: string;
    /** The chip links here when set. */
    href?: string;
}

/** "Ch. 9 · What the Sea Keeps" with the manuscript icon, in the accent colour when it is a link. */
export function ChapterChip({ number, title, href }: ChapterChipProps)
{
    const { translate } = useTranslator();
    const label = title.trim()
        ? translate("common.chapterChip", { number, title: title.trim() })
        : translate("common.chapterChipUntitled", { number });
    const content = (
        <>
            <Icon name="manuscript" size={12} />
            <span dir="auto">{label}</span>
        </>
    );

    if (href) {
        return <a class="chip chip--regular chip--link" href={href}>{content}</a>;
    }

    return <span class="chip chip--regular">{content}</span>;
}
