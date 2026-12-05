import type { ProjectSnapshot, Translation } from "../../data/index.ts";
import { EmptyState, ScreenHeader } from "../../components/index.ts";
import { formatPercent, languageName, languageWithCode } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { selectedTranslation, translatedPercent, translationKey } from "./progress.ts";
import { SourceCard } from "./source-card.tsx";
import { ProgressTiles } from "./progress-tiles.tsx";
import { FilesCard } from "./files-card.tsx";

const TRANSLATIONS_FOLDER = "translations/";

interface TranslationsProps
{
    snapshot: ProjectSnapshot;
    /** The translation the address names, `#/translations/<language>`. */
    language: string | undefined;
    /** Called with the key of the translation the person picks. */
    onSelect: (language: string) => void;
}

/** The project's translations and how far each has come, file by file; or, for a translation, the project it translates. */
export function Translations({ snapshot, language, onSelect }: TranslationsProps)
{
    const { translate, translateParts } = useTranslator();
    const { translations, translationOf } = snapshot;
    const selected = selectedTranslation(translations, language);
    const kicker = translationOf !== null
        ? translateParts("translations.translationOf", { project: <span dir="ltr">{translationOf.sourceProject}</span> })
        : (
            <>
                <span dir="ltr">{TRANSLATIONS_FOLDER}</span>
                {` · ${translate("translations.languages", { count: translations.length })}`}
            </>
        );

    return (
        <div class="screen translations">
            <ScreenHeader kicker={kicker} icon="language" title={translate("navigation.translations")} />
            {translationOf !== null && <SourceCard source={translationOf} />}
            {translations.length > 1 && <TranslationPicker translations={translations} selected={selected} onSelect={onSelect} />}
            {selected && <TranslationProgress key={selected.directory} translation={selected} single={translations.length === 1} />}
            {!selected && translationOf === null && <NoTranslations />}
        </div>
    );
}

interface TranslationPickerProps
{
    translations: Translation[];
    selected: Translation | undefined;
    onSelect: (language: string) => void;
}

/** One button per translation, its language and how much is translated; the pressed one is shown below. */
function TranslationPicker({ translations, selected, onSelect }: TranslationPickerProps)
{
    const { translate, language } = useTranslator();

    return (
        <div class="segmented translations__picker" role="group" aria-label={translate("translations.choose")}>
            {translations.map((translation) => {
                const key = translationKey(translation);

                return (
                    <button
                        type="button"
                        key={translation.directory}
                        class="segmented__button translations__choice"
                        aria-pressed={translation === selected ? "true" : "false"}
                        onClick={() => onSelect(key)}
                    >
                        <span>{translation.language ? languageName(translation.language, language) : key}</span>
                        <span class="translations__choice-percent">{formatPercent(translatedPercent(translation), language)}</span>
                    </button>
                );
            })}
        </div>
    );
}

/** One translation: its figures, its files and the commands that work on it. */
function TranslationProgress({ translation, single }: { translation: Translation; single: boolean })
{
    const { language } = useTranslator();

    return (
        <>
            {single && (
                <h2 class="translations__heading">{translation.language ? languageWithCode(translation.language, language) : translationKey(translation)}</h2>
            )}
            <ProgressTiles translation={translation} />
            <FilesCard translation={translation} />
        </>
    );
}

function NoTranslations()
{
    const { translate, translateParts } = useTranslator();

    return (
        <EmptyState
            icon="language"
            title={translate("translations.empty")}
            hint={translateParts("translations.emptyHint", {
                command: <code class="code">wk translate init</code>,
                folder: <code class="code">{TRANSLATIONS_FOLDER}</code>,
            })}
        />
    );
}
