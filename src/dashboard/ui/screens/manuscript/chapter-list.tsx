import { useRef } from "preact/hooks";
import type { ChapterEntry } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator, type Translator } from "../../i18n/index.ts";
import { DraftLegend, draftShade, numberedChapters, presentDrafts } from "../overview/index.ts";
import { chapterGroups, isNumbered, sectionName, type ChapterGroup } from "./chapters.ts";

interface ChapterListProps
{
    chapters: ChapterEntry[];
    /** The anchor of the selected chapter. */
    selected: string | undefined;
    onSelect: (anchor: string) => void;
}

/** The manuscript's files in book order, grouped into front matter, parts and back matter; the arrow keys move the selection. */
export function ChapterList({ chapters, selected, onSelect }: ChapterListProps)
{
    const translator = useTranslator();
    const { translate } = translator;
    const buttons = useRef(new Map<string, HTMLButtonElement>());
    const groups = chapterGroups(chapters);
    const rows = groups.flatMap((group) => group.chapters);
    const numbered = numberedChapters(chapters);
    const drafts = presentDrafts(numbered.map((chapter) => chapter.draft));
    const hasUntracked = numbered.some((chapter) => draftShade(chapter.draft, drafts) === "untracked");

    const move = (event: KeyboardEvent, position: number) => {
        const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
        const next = rows[position + step];

        if (step === 0 || !next) {
            return;
        }

        event.preventDefault();
        onSelect(next.anchor);
        buttons.current.get(next.anchor)?.focus();
    };

    const row = (chapter: ChapterEntry) => (
        <button
            type="button"
            key={chapter.anchor}
            ref={(element) => {
                if (element) {
                    buttons.current.set(chapter.anchor, element);
                } else {
                    buttons.current.delete(chapter.anchor);
                }
            }}
            class="chapter-list__row"
            aria-current={chapter.anchor === selected ? "true" : undefined}
            onClick={() => onSelect(chapter.anchor)}
            onKeyDown={(event) => move(event, rows.indexOf(chapter))}
        >
            <ChapterRow chapter={chapter} drafts={drafts} />
        </button>
    );

    return (
        <Card className="manuscript__chapters">
            <CardTitle icon="outline">{translate("manuscript.chapters")}</CardTitle>
            {rows.length === 0
                ? <p class="card__quiet">{translate("manuscript.empty")}</p>
                : (
                    <>
                        <div class="chapter-list">
                            {groups.map((group, index) => {
                                const label = groupLabel(group, translator);

                                return (
                                    <div class="chapter-list__group" key={index} role={label ? "group" : undefined} aria-label={label || undefined}>
                                        {label && <span aria-hidden="true" class="chapter-list__label" dir="auto">{label}</span>}
                                        {group.chapters.map(row)}
                                    </div>
                                );
                            })}
                        </div>
                        {numbered.length > 0 && <DraftLegend drafts={drafts} hasUntracked={hasUntracked} swatch="dot" />}
                    </>
                )}
        </Card>
    );
}

function ChapterRow({ chapter, drafts }: { chapter: ChapterEntry; drafts: number[] })
{
    const translator = useTranslator();
    const { translate, language } = translator;

    if (!isNumbered(chapter)) {
        return (
            <>
                <span class="chapter-list__number"><Icon name="file" size={14} /></span>
                <span class="chapter-list__title" dir="auto">{sectionName(chapter, translator)}</span>
            </>
        );
    }

    return (
        <>
            <span class="chapter-list__number">{formatNumber(chapter.number, language)}</span>
            <span class="chapter-list__title" dir="auto">{chapter.title}</span>
            {chapter.issues > 0 && (
                <span class="chapter-list__issues" role="img" aria-label={translate("manuscript.issues", { count: chapter.issues })}>
                    <Icon name="problems" size={11} />
                    {formatNumber(chapter.issues, language)}
                </span>
            )}
            <span class="chapter-list__words">{formatNumber(chapter.words, language)}</span>
            <span aria-hidden="true" class={`chapter-list__dot chart-shade--${draftShade(chapter.draft, drafts)}`} />
        </>
    );
}

/** "Front matter", "Part 2 · The Storm", "Back matter"; none for the chapters outside any part. */
function groupLabel(group: ChapterGroup, translator: Translator): string
{
    const { translate } = translator;

    switch (group.kind) {
        case "front":
            return translate("manuscript.frontMatter");
        case "back":
            return translate("manuscript.backMatter");
        case "part":
            return group.title ? translate("manuscript.part", { number: group.number, title: group.title }) : translate("manuscript.partUntitled", { number: group.number });
        default:
            return "";
    }
}
