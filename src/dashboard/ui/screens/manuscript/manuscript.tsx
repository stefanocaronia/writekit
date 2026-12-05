import { useState } from "preact/hooks";
import type { ProjectSnapshot } from "../../data/index.ts";
import { ScreenHeader } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { BuildAllButton } from "../overview/index.ts";
import { isNumbered, selectedChapter } from "./chapters.ts";
import { BOOK_VIEW } from "./preview.ts";
import { ChapterList } from "./chapter-list.tsx";
import { PreviewCard } from "./preview-card.tsx";
import { ChapterCard } from "./chapter-card.tsx";
import { OutlineCard } from "./outline-card.tsx";

interface ManuscriptProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
    /** The moment "today" and "yesterday" are measured from. */
    now: Date;
    building: boolean;
    onBuild: () => void;
    /** The chapter the address names, `#/manuscript/<anchor>`. */
    anchor: string | undefined;
    /** Called with the anchor of the chapter the person selects. */
    onSelect: (anchor: string) => void;
}

/** The manuscript's files, the book or a build output at the selected chapter, and that chapter's details and outline. */
export function Manuscript({ snapshot, live, now, building, onBuild, anchor, onSelect }: ManuscriptProps)
{
    const { translate } = useTranslator();
    const { chapters } = snapshot;
    const [view, setView] = useState(BOOK_VIEW);
    const selected = selectedChapter(chapters, anchor);
    const words = chapters.reduce((sum, chapter) => sum + chapter.words, 0);
    const kicker = [
        translate("common.chapters", { count: chapters.filter(isNumbered).length }),
        translate("common.words", { count: words }),
    ].join(" · ");

    return (
        <div class="screen manuscript">
            <ScreenHeader
                kicker={kicker}
                icon="manuscript"
                title={translate("navigation.manuscript")}
                actions={live ? <BuildAllButton building={building} onBuild={onBuild} /> : undefined}
            />
            <div class="manuscript__columns">
                <ChapterList chapters={chapters} selected={selected?.anchor} onSelect={onSelect} />
                <PreviewCard
                    builds={snapshot.builds}
                    live={live}
                    generatedAt={snapshot.generatedAt}
                    now={now}
                    anchor={selected?.anchor}
                    view={view}
                    onViewChange={setView}
                />
                {selected && (
                    <div class="manuscript__details">
                        <ChapterCard chapter={selected} chapters={chapters} collections={snapshot.collections} issues={snapshot.check.issues} />
                        <OutlineCard chapter={selected} outline={snapshot.outline} />
                    </div>
                )}
            </div>
        </div>
    );
}
