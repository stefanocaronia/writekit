import type { BookDetails, ProjectSnapshot } from "../../data/index.ts";
import { EmptyState, ScreenHeader } from "../../components/index.ts";
import { joinNames, projectTitle, projectTypeIcon } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { DetailsCard } from "./details-card.tsx";
import { TypographyCard } from "./typography-card.tsx";
import { PrintLayoutCard } from "./print-layout-card.tsx";
import { OptionsCard } from "./options-card.tsx";
import { CoverCard } from "./cover-card.tsx";
import { ThemeCard } from "./theme-card.tsx";
import { ExtensionsCard } from "./extensions-card.tsx";

const CONFIG_FILE = "config.yaml";

interface BookProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
}

/** How the book is set up, as `wk build` resolves it: config.yaml, typography, print layout and options; cover, theme, formats and extensions. */
export function Book({ snapshot, live }: BookProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { project, book } = snapshot;
    const title = projectTitle(project, translator);
    const authors = joinNames(project.authors, language);
    const details = project.subtitle || authors
        ? (
            <>
                {project.subtitle && <span class="screen-header__subtitle" dir="auto">{project.subtitle}</span>}
                {authors && <span class="screen-header__authors">{translate("overview.by", { authors })}</span>}
            </>
        )
        : undefined;

    return (
        <div class="screen book">
            <ScreenHeader kicker={<span dir="ltr">{CONFIG_FILE}</span>} icon={projectTypeIcon(project)} title={title} titleStyle="book" details={details} />
            {book === null
                ? <EmptyState icon="novel" title={translate("book.unavailable")} hint={<a class="card__link" href="#/problems">{translate("common.seeInProblems")}</a>} />
                : <BookColumns snapshot={snapshot} book={book} live={live} title={title} authors={authors} />}
        </div>
    );
}

interface BookColumnsProps
{
    snapshot: ProjectSnapshot;
    book: BookDetails;
    live: boolean;
    title: string;
    authors: string;
}

function BookColumns({ snapshot, book, live, title, authors }: BookColumnsProps)
{
    return (
        <div class="book__columns">
            <div class="book__main">
                <DetailsCard config={book.config} />
                <TypographyCard typography={book.typography} />
                <PrintLayoutCard printPreset={book.printPreset} config={book.config} />
                <OptionsCard config={book.config} />
            </div>
            <div class="book__side">
                <CoverCard cover={book.cover} live={live} version={snapshot.generatedAt} title={title} authors={authors} />
                <ThemeCard theme={book.theme} buildFormats={book.buildFormats} />
                <ExtensionsCard plugins={book.plugins} />
            </div>
        </div>
    );
}
