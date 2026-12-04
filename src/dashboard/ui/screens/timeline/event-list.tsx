import type { ChapterEntry, Issue, OutlineEntry, TimelineEntry } from "../../data/index.ts";
import { Card, CardTitle, ChapterChip, Chip, IssueLine } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { manuscriptHref } from "../../navigation/index.ts";
import { manuscriptChapter } from "../outline/index.ts";
import { issueMessage } from "../problems/index.ts";
import { dotState, eventChapter, eventIssues, eventText } from "./events.ts";

interface EventListProps
{
    events: TimelineEntry[];
    chapters: ChapterEntry[];
    outline: OutlineEntry[];
    issues: Issue[];
}

const EMPTY_DATE = "—";
const OUTLINE_HREF = "#/outline";

/** The events in file order on a vertical rail: date, dot, description, chapter and issues. */
export function EventList({ events, chapters, outline, issues }: EventListProps)
{
    const { translate } = useTranslator();

    return (
        <Card className="timeline__events">
            <CardTitle icon="calendar">{translate("timeline.events")}</CardTitle>
            <ol class="event-list">
                {events.map((event) => {
                    const chapter = eventChapter(event, chapters, outline);
                    const ownIssues = eventIssues(issues, event.position);

                    return (
                        <li class="event-list__item" key={event.position}>
                            <span class="event-list__date" dir="auto">{eventText(event.date) || EMPTY_DATE}</span>
                            <span aria-hidden="true" class="event-list__rail">
                                <span class={`event-list__dot event-list__dot--${dotState(chapter, ownIssues.length > 0)}`} />
                            </span>
                            <div class="event-list__body">
                                <span class="event-list__description" dir="auto">{eventText(event.description)}</span>
                                {chapter.kind === "known" && <ChapterChip number={chapter.number} title={chapter.title} href={chapterHref(chapters, chapter.number)} />}
                                {chapter.kind === "unknown" && <Chip>{translate("common.chapterNumber", { number: chapter.number })}</Chip>}
                                {chapter.kind === "none" && <Chip>{translate("timeline.noChapter")}</Chip>}
                                {ownIssues.map((issue, index) => <IssueLine key={index} level={issue.level} message={issueMessage(issue)} />)}
                            </div>
                        </li>
                    );
                })}
            </ol>
        </Card>
    );
}

/** A written chapter opens in the manuscript; one only outlined, in the outline. */
function chapterHref(chapters: ChapterEntry[], number: number): string
{
    const written = manuscriptChapter(chapters, number);
    return written ? manuscriptHref(written.anchor) : OUTLINE_HREF;
}
