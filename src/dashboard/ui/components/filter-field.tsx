import { useTranslator } from "../i18n/index.ts";
import { Icon } from "./icon.tsx";

interface FilterFieldProps
{
    /** What a screen reader says for the field, e.g. "Filter the entries". */
    label: string;
    placeholder: string;
    query: string;
    onQueryChange: (query: string) => void;
    shown: number;
    total: number;
}

/** A search field over a long list, with how many rows it shows of how many. */
export function FilterField({ label, placeholder, query, onQueryChange, shown, total }: FilterFieldProps)
{
    const { translate } = useTranslator();

    return (
        <div class="entry-filter">
            <label class="entry-filter__field">
                <span class="visually-hidden">{label}</span>
                <Icon name="search" size={16} className="entry-filter__icon" />
                <input
                    type="search"
                    class="entry-filter__input"
                    placeholder={placeholder}
                    value={query}
                    onInput={(event) => onQueryChange((event.currentTarget as HTMLInputElement).value)}
                />
            </label>
            <span class="entry-filter__showing" aria-live="polite">{translate("collections.showing", { shown, total })}</span>
        </div>
    );
}
