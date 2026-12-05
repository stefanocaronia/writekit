import type { ProjectSnapshot } from "../../data/index.ts";
import { OverviewHeader } from "./header.tsx";
import { KeyFigures } from "./key-figures.tsx";
import { ChapterChart } from "./chapter-chart.tsx";
import { ProblemsCard } from "./problems-card.tsx";
import { ChangesCard } from "./changes-card.tsx";
import { MostPresentCard } from "./most-present-card.tsx";
import { OutputCard } from "./output-card.tsx";
import { numberedChapters } from "./chart.ts";

interface OverviewProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
    /** The moment "today" and "yesterday" are measured from. */
    now: Date;
    building: boolean;
    onBuild: () => void;
}

/** The project at a glance: key figures, chapter lengths, problems, changes, the most present entries and the outputs. */
export function Overview({ snapshot, live, now, building, onBuild }: OverviewProps)
{
    return (
        <div class="screen overview">
            <OverviewHeader snapshot={snapshot} live={live} building={building} onBuild={onBuild} />
            <KeyFigures snapshot={snapshot} />
            <div class="overview__main-row">
                <ChapterChart stats={snapshot.stats} chapters={snapshot.chapters} linkToStatistics={snapshot.navigation.some((item) => item.kind === "statistics")} />
                <ProblemsCard issues={snapshot.check.issues} />
            </div>
            <div class="overview__card-grid">
                <ChangesCard changes={snapshot.changes} chapters={snapshot.chapters} />
                <MostPresentCard collections={snapshot.collections} chapterCount={numberedChapters(snapshot.chapters).length} />
                <OutputCard builds={snapshot.builds} now={now} />
            </div>
        </div>
    );
}
