import type { ChapterEntry, Collection, Issue } from "../../data/index.ts";
import { Card, CardTitle, EditorLink, Icon, IssueLine, StructuredData } from "../../components/index.ts";
import { formatNumber, formatPercent, formatReadingTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { fileIssues } from "../outline/index.ts";
import { issueMessage } from "../problems/index.ts";
import { collectionLink, isNumbered, lengthNote, readingMinutes, sectionKindName } from "./chapters.ts";

interface ChapterCardProps
{
    chapter: ChapterEntry;
    chapters: ChapterEntry[];
    collections: Collection[];
    issues: Issue[];
}

/** The selected file: its path, its frontmatter as written, its length, its checks and, when notable, how its length compares. */
export function ChapterCard({ chapter, chapters, collections, issues }: ChapterCardProps)
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const title = isNumbered(chapter) ? translate("common.chapterNumber", { number: chapter.number }) : sectionKindName(chapter, translator);
    const ownIssues = fileIssues(issues, chapter.path);

    return (
        <Card className="manuscript-chapter">
            <CardTitle icon="file" action={<EditorLink path={chapter.path} />}>{title}</CardTitle>
            <span class="manuscript-chapter__path" dir="ltr">{chapter.path}</span>
            {Object.keys(chapter.frontmatter).length > 0 && (
                <StructuredData data={chapter.frontmatter} linkFor={(text) => collectionLink(text, collections)} />
            )}
            <dl class="data-view data-view--computed">
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("manuscript.words")}</dt>
                    <dd class="data-view__value manuscript-chapter__figure">{formatNumber(chapter.words, language)}</dd>
                </div>
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("manuscript.readingTime")}</dt>
                    <dd class="data-view__value manuscript-chapter__figure">{formatReadingTime(readingMinutes(chapter.words), translator)}</dd>
                </div>
            </dl>
            <h3 class="manuscript-chapter__section">{translate("manuscript.checks")}</h3>
            {ownIssues.length === 0
                ? (
                    <p class="card__all-clear">
                        <Icon name="ok" size={16} />
                        {translate("manuscript.noProblems")}
                    </p>
                )
                : (
                    <div class="issue-lines">
                        {ownIssues.map((issue, index) => <IssueLine key={index} level={issue.level} message={issueMessage(issue)} />)}
                    </div>
                )}
            <LengthLine chapter={chapter} chapters={chapters} />
        </Card>
    );
}

function LengthLine({ chapter, chapters }: { chapter: ChapterEntry; chapters: ChapterEntry[] })
{
    const { translate, language } = useTranslator();
    const note = lengthNote(chapter, chapters);

    if (!note) {
        return null;
    }

    const key = note.direction === "longer" ? "manuscript.longer" : "manuscript.shorter";
    return <p class="manuscript-chapter__note">{translate(key, { percent: formatPercent(note.percent, language), count: note.average })}</p>;
}
