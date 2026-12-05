import type { TranslationSource } from "../../data/index.ts";
import { Card, CardTitle, scalarText } from "../../components/index.ts";
import { languageWithCode } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";

/** What translation.yaml says about the project this one translates, and where to follow the translations. */
export function SourceCard({ source }: { source: TranslationSource })
{
    const { translate, language } = useTranslator();
    const named = (code: string) => (code ? languageWithCode(code, language) : scalarText(null));

    return (
        <Card>
            <CardTitle icon="language">{translate("translations.isTranslation")}</CardTitle>
            <dl class="data-view">
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("translations.sourceProject")}</dt>
                    <dd class="data-view__value translations__source-path" dir="ltr">{source.sourceProject || scalarText(null)}</dd>
                </div>
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("translations.sourceLanguage")}</dt>
                    <dd class="data-view__value">{named(source.sourceLanguage)}</dd>
                </div>
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("translations.targetLanguage")}</dt>
                    <dd class="data-view__value">{named(source.targetLanguage)}</dd>
                </div>
            </dl>
            <p class="card__footnote">{translate("translations.followFromSource")}</p>
        </Card>
    );
}
