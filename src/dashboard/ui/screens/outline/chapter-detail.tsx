import type { ChapterEntry, Collection, Issue } from "../../data/index.ts";
import { Avatar, Card, Chip, EditorLink, Icon, IssueLine, Markdown } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { entryLink, manuscriptHref } from "../../navigation/index.ts";
import { issueMessage } from "../problems/index.ts";
import { fileIssues, manuscriptChapter, type OutlineRow } from "./chapters.ts";
import { PovLine } from "./pov-line.tsx";

interface ChapterDetailProps
{
    row: OutlineRow;
    chapters: ChapterEntry[];
    issues: Issue[];
    /** The project's collections: a character or location that names an entry links to it. */
    collections?: Collection[];
}

/** The selected chapter: what happens, who and where, how it stands in the manuscript, and its issues. */
export function ChapterDetail({ row, chapters, issues, collections = [] }: ChapterDetailProps)
{
    const { translate } = useTranslator();
    const { entry } = row;

    return (
        <Card className="outline__detail chapter-detail" label={translate("outline.selectedChapter")}>
            <div class="chapter-detail__heading">
                <span class="chapter-detail__label">{translate("common.chapterNumber", { number: entry.chapter })}</span>
                <h2 class="chapter-detail__title" dir="auto">{entry.title}</h2>
                <EditorLink path={entry.path} />
            </div>
            <h3 class="chapter-detail__section">{translate("outline.whatHappens")}</h3>
            <Markdown source={entry.body ?? ""} skipLeadingTitle empty={translate("common.nothingWritten")} />
            <Facts row={row} collections={collections} />
            <h3 class="chapter-detail__section">
                <Icon name="manuscript" size={16} className="card__title-icon" />
                {translate("navigation.manuscript")}
            </h3>
            <ManuscriptState row={row} manuscript={entry.written ? manuscriptChapter(chapters, entry.chapter) : undefined} />
            {fileIssues(issues, entry.path).map((issue, index) => <IssueLine key={index} level={issue.level} message={issueMessage(issue)} />)}
        </Card>
    );
}

function Facts({ row, collections }: { row: OutlineRow; collections: Collection[] })
{
    const { translate } = useTranslator();

    if (!row.pov && row.characters.length === 0 && !row.location) {
        return null;
    }

    return (
        <dl class="chapter-facts">
            {row.pov && (
                <>
                    <dt class="chapter-facts__term"><Icon name="character" size={16} />{translate("outline.columns.pov")}</dt>
                    <dd class="chapter-facts__value">
                        <Avatar name={row.pov} />
                        <span dir="auto">{row.pov}</span>
                    </dd>
                </>
            )}
            {row.characters.length > 0 && (
                <>
                    <dt class="chapter-facts__term"><Icon name="characters" size={16} />{translate("outline.columns.characters")}</dt>
                    <dd class="chapter-facts__value chapter-facts__value--chips">
                        {row.characters.map((name, index) => <NameChip key={index} name={name} collections={collections} />)}
                    </dd>
                </>
            )}
            {row.location && (
                <>
                    <dt class="chapter-facts__term"><Icon name="locations" size={16} />{translate("outline.columns.location")}</dt>
                    <dd class="chapter-facts__value">
                        {entryLink(row.location, collections)
                            ? <NameChip name={row.location} collections={collections} />
                            : <span dir="auto">{row.location}</span>}
                    </dd>
                </>
            )}
        </dl>
    );
}

/** A name as a chip: a link to the collection entry that has that name, else a plain chip. */
function NameChip({ name, collections }: { name: string; collections: Collection[] })
{
    const link = entryLink(name, collections);

    if (!link) {
        return <Chip><span dir="auto">{name}</span></Chip>;
    }

    return (
        <a class="chip chip--regular chip--link" href={link.href}>
            {link.icon && <Icon name={link.icon} size={12} />}
            <span dir="auto">{name}</span>
        </a>
    );
}

function ManuscriptState({ row, manuscript }: { row: OutlineRow; manuscript: ChapterEntry | undefined })
{
    const { translate } = useTranslator();

    if (!row.entry.written) {
        return (
            <p class="chapter-detail__line">
                <Icon name="pen" size={16} />
                {translate("common.notWrittenYet")}
            </p>
        );
    }

    const words = manuscript?.words ?? 0;
    const draft = manuscript?.draft;
    const written = draft !== undefined ? translate("outline.writtenDraft", { count: words, draft }) : translate("outline.writtenUntracked", { count: words });

    return (
        <div class="chapter-detail__manuscript">
            <p class="chapter-detail__line chapter-detail__line--written">
                <Icon name="ok" size={16} />
                {manuscript ? <a class="chapter-detail__link" href={manuscriptHref(manuscript.anchor)}>{written}</a> : written}
            </p>
            <PovLine outline={row.pov} manuscript={manuscript?.pov} />
        </div>
    );
}
