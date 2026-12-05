import { formatNumber, joinNames } from "../../format/index.ts";
import { useTranslator, type Translator } from "../../i18n/index.ts";
import { compactRanges, stripMode } from "./entries.ts";

interface PresenceStripProps
{
    /** The numbered chapters, in order: one cell each. */
    chapters: number[];
    /** The chapters the entry appears in. */
    present: number[];
}

/** A cell per chapter, filled where the entry appears; thin cells past 40 chapters, one proportion bar past 120. */
export function PresenceStrip({ chapters, present }: PresenceStripProps)
{
    const translator = useTranslator();
    const mode = stripMode(chapters.length);
    const presentSet = new Set(present);
    const filled = chapters.filter((chapter) => presentSet.has(chapter));
    const label = filled.length > 0
        ? translator.translate("collections.appearsInChapters", { ranges: chapterRangesText(filled, translator) })
        : translator.translate("collections.appearsNowhere");

    if (mode === "bar") {
        const percent = Math.round((filled.length / Math.max(chapters.length, 1)) * 100);

        return (
            <span class="presence-strip presence-strip--bar" role="img" aria-label={label}>
                <span class="presence-strip__fill" style={{ inlineSize: `${percent}%` }} />
            </span>
        );
    }

    return (
        <span class={`presence-strip presence-strip--${mode}`} role="img" aria-label={label}>
            {chapters.map((chapter) => (
                <span key={chapter} class={`presence-strip__cell${presentSet.has(chapter) ? " presence-strip__cell--on" : ""}`} />
            ))}
        </span>
    );
}

/** "1–6 and 8–14" in the language: runs of three or more as ranges, the rest one by one. */
export function chapterRangesText(numbers: number[], translator: Translator): string
{
    const { language } = translator;
    const parts = compactRanges(numbers).map((range) => (range.from === range.to
        ? formatNumber(range.from, language)
        : translator.translate("collections.chapterRange", { from: formatNumber(range.from, language), to: formatNumber(range.to, language) })));
    return joinNames(parts, language);
}
