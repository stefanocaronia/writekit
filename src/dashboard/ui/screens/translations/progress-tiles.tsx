import type { Translation } from "../../data/index.ts";
import { Meter, SummaryTile } from "../../components/index.ts";
import { formatNumber, formatPercent } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { translatedPercent } from "./progress.ts";

/** The translation in five figures: translated with its bar, out of date, not translated, missing source, and the glossary. */
export function ProgressTiles({ translation }: { translation: Translation })
{
    const { translate, language } = useTranslator();
    const { files, glossary } = translation;
    const percent = translatedPercent(translation);

    return (
        <section class="summary-grid" aria-label={translate("common.summary")}>
            <SummaryTile
                label={translate("translations.status.translated")}
                icon="ok"
                tone={files.total > 0 && files.translated === files.total ? "ok" : "accent"}
                value={translate("translations.ofTotal", { done: files.translated, total: files.total })}
                note={(
                    <span class="translation-meter">
                        <Meter fraction={files.total === 0 ? 0 : files.translated / files.total} tone="accent" size="thin" />
                        <span class="translation-meter__percent">{formatPercent(percent, language)}</span>
                    </span>
                )}
            />
            <SummaryTile
                label={translate("translations.status.outdated")}
                icon="clock"
                tone={files.outdated > 0 ? "warning" : "accent"}
                value={<span class={files.outdated > 0 ? "tone-text--warning" : undefined}>{formatNumber(files.outdated, language)}</span>}
            />
            <SummaryTile label={translate("translations.status.untranslated")} icon="pen" value={formatNumber(files.untranslated, language)} />
            <SummaryTile
                label={translate("translations.status.missingSource")}
                icon="error"
                tone={files.missingSource > 0 ? "error" : "accent"}
                value={<span class={files.missingSource > 0 ? "tone-text--error" : undefined}>{formatNumber(files.missingSource, language)}</span>}
            />
            <SummaryTile
                label={translate("translations.glossary")}
                icon="concepts"
                value={glossary
                    ? translate("translations.glossaryTerms", { done: glossary.translated, count: glossary.total })
                    : <span class="summary-tile__quiet">{translate("translations.noGlossary")}</span>}
            />
        </section>
    );
}
