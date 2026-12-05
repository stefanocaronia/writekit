import { useState } from "preact/hooks";
import type { Translation, TranslationFile } from "../../data/index.ts";
import { Card, CardTitle, Chip, EditorLink, FilterPill } from "../../components/index.ts";
import { formatNumber, listParts } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { availableFilters, fileTitle, filterFiles, stateCount, type FileState, type StateFilter } from "./progress.ts";

// The subcommands of `wk translate` that work inside a translation project and report on it.
const COMMANDS = ["wk translate status", "wk translate verify", "wk translate sync"];

const STATE_KEYS: Record<FileState, string> = {
    "translated": "translations.status.translated",
    "outdated": "translations.status.outdated",
    "untranslated": "translations.status.untranslated",
    "missing-source": "translations.status.missingSource",
};

const STATE_ICONS: Partial<Record<FileState, string>> = {
    "translated": "ok",
    "outdated": "clock",
    "missing-source": "error",
};

const STATE_TONES: Record<FileState, "ok" | "warning" | "neutral" | "error"> = {
    "translated": "ok",
    "outdated": "warning",
    "untranslated": "neutral",
    "missing-source": "error",
};

/** The translation's files in the book's order, each with its state, filtered by state; then the commands that work on them. */
export function FilesCard({ translation }: { translation: Translation })
{
    const { translate, language } = useTranslator();
    const [chosen, setChosen] = useState<StateFilter>("all");
    const filters = availableFilters(translation.items);
    // A filter whose files are gone (the page updates by itself) shows every file again.
    const filter = filters.includes(chosen) ? chosen : "all";
    const shown = filterFiles(translation.items, filter);
    const folder = `${translation.directory}/`;

    return (
        <Card className="translation-files">
            <CardTitle icon="file" action={<code class="code">{folder}</code>}>{translate("translations.files")}</CardTitle>
            {translation.items.length === 0
                ? <p class="card__quiet">{translate("translations.noFiles")}</p>
                : (
                    <>
                        {filters.length > 0 && (
                            <div class="filter-group" role="group" aria-label={translate("translations.filterByState")}>
                                {filters.map((option) => (
                                    <FilterPill
                                        key={option}
                                        icon={option === "all" ? undefined : STATE_ICONS[option]}
                                        pressed={filter === option}
                                        onClick={() => setChosen(option)}
                                    >
                                        {option === "all" ? translate("translations.all") : translate(STATE_KEYS[option])} {formatNumber(stateCount(translation.items, option), language)}
                                    </FilterPill>
                                ))}
                            </div>
                        )}
                        <span class="translation-files__showing" aria-live="polite">{translate("translations.showing", { shown: shown.length, total: translation.items.length })}</span>
                        <ul class="translation-files__list">
                            {shown.map((item) => <FileRow key={item.path} item={item} directory={translation.directory} />)}
                        </ul>
                    </>
                )}
            <Commands folder={folder} />
        </Card>
    );
}

function FileRow({ item, directory }: { item: TranslationFile; directory: string })
{
    const { translate } = useTranslator();

    return (
        <li class="translation-file">
            <span class="translation-file__text">
                <span class="translation-file__title" dir="auto">{fileTitle(item)}</span>
                <span class="translation-file__path" dir="ltr">{item.path}</span>
            </span>
            <span class="translation-file__end">
                <EditorLink path={`${directory}/${item.path}`} />
                <Chip icon={STATE_ICONS[item.status]} tone={STATE_TONES[item.status]}>{translate(STATE_KEYS[item.status])}</Chip>
            </span>
        </li>
    );
}

/** "Run wk translate status, verify and sync in translations/en/." */
function Commands({ folder }: { folder: string })
{
    const { translateParts, language } = useTranslator();
    const commands = listParts(COMMANDS, language, "conjunction").map((part, index) => (part.item ? <code class="code" key={index}>{part.value}</code> : part.value));

    return (
        <p class="card__footnote">{translateParts("translations.commands", { commands: <>{commands}</>, folder: <code class="code">{folder}</code> })}</p>
    );
}
