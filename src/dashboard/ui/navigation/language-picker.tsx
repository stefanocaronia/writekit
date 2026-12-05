import { Icon } from "../components/index.ts";
import { useTranslator, type LanguageOption } from "../i18n/index.ts";

interface LanguagePickerProps
{
    languages: LanguageOption[];
    language: string;
    onChange: (language: string) => void;
}

/** The dashboard's language: a native select, each language named in itself. */
export function LanguagePicker({ languages, language, onChange }: LanguagePickerProps)
{
    const { translate } = useTranslator();
    const label = translate("common.language");

    return (
        <label class="language-picker" title={label}>
            <Icon name="language" size={16} className="language-picker__icon" />
            <select
                class="language-picker__select"
                aria-label={label}
                value={language}
                onChange={(event) => onChange((event.currentTarget as HTMLSelectElement).value)}
            >
                {languages.map((option) => <option key={option.code} value={option.code} lang={option.code}>{option.name}</option>)}
            </select>
        </label>
    );
}
