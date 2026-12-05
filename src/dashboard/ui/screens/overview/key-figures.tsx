import type { ProjectSnapshot } from "../../data/index.ts";
import { Meter, StatCard } from "../../components/index.ts";
import { collectionUnit, formatDecimal, formatNumber, formatReadingTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { numberedChapters } from "./chart.ts";

/** The row of key figures: words, chapters, drafts, collections and problems. */
export function KeyFigures({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate } = useTranslator();

    return (
        <section class="stat-grid" aria-label={translate("overview.keyFigures")}>
            <WordsCard snapshot={snapshot} />
            <ChaptersCard snapshot={snapshot} />
            <DraftsCard snapshot={snapshot} />
            <CollectionsCard snapshot={snapshot} />
            <ProblemsFigure snapshot={snapshot} />
        </section>
    );
}

function WordsCard({ snapshot }: { snapshot: ProjectSnapshot })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const { stats } = snapshot;

    return (
        <StatCard
            label={translate("overview.words.label")}
            icon="words"
            value={formatNumber(stats?.totalWords ?? 0, language)}
            note={stats ? translate("overview.words.readingTime", { time: formatReadingTime(stats.readingMinutes, translator) }) : translate("overview.words.unavailable")}
        />
    );
}

function ChaptersCard({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate, language } = useTranslator();
    const written = numberedChapters(snapshot.chapters).length;
    const outlined = snapshot.outline.length;
    const hasOutline = snapshot.navigation.some((item) => item.kind === "outline");
    const label = translate("overview.chapters.label");

    if (hasOutline && outlined > 0) {
        return (
            <StatCard label={label} icon="manuscript" value={formatNumber(written, language)} unit={translate("overview.chapters.ofOutlined", { count: outlined })}>
                <Meter fraction={written / outlined} tone="accent" size="thin" />
            </StatCard>
        );
    }

    return <StatCard label={label} icon="manuscript" value={formatNumber(written, language)} unit={translate("overview.chapters.unit", { count: written })} />;
}

function DraftsCard({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate, language } = useTranslator();
    const drafts = snapshot.stats?.drafts;
    const label = translate("overview.drafts.label");

    if (!drafts || drafts.tracked === 0) {
        return <StatCard label={label} icon="drafts" value={translate("overview.drafts.notUsed")} valueTone="quiet" note={translate("overview.drafts.noDraftNumbers")} />;
    }

    const latest = drafts.latest !== null ? translate("overview.drafts.latest", { draft: drafts.latest }) : "";
    const average = drafts.average !== null ? translate("overview.drafts.average", { average: formatDecimal(drafts.average, language) }) : "";

    return (
        <StatCard
            label={label}
            icon="drafts"
            value={formatNumber(drafts.tracked, language)}
            unit={translate("overview.drafts.ofChapters", { count: drafts.total })}
            note={[latest, average].filter((part) => part).join(" · ")}
        />
    );
}

/** The first collection is the big figure; the other collections and the timeline make the small line. */
function CollectionsCard({ snapshot }: { snapshot: ProjectSnapshot })
{
    const translator = useTranslator();
    const { translate } = translator;
    const [first, ...others] = snapshot.collections;

    if (!first) {
        return null;
    }

    const parts = others.map((collection) => translate("overview.world.entries", {
        count: collection.entries.length,
        collection: collectionUnit(collection, collection.entries.length, translator),
    }));

    if (snapshot.navigation.some((item) => item.kind === "timeline")) {
        parts.push(translate("overview.world.timelineEvents", { count: snapshot.timeline.length }));
    }

    return (
        <StatCard
            label={translate("overview.world.label")}
            icon={first.icon}
            value={formatNumber(first.entries.length, translator.language)}
            unit={collectionUnit(first, first.entries.length, translator)}
            note={parts.length > 0 ? parts.join(" · ") : undefined}
        />
    );
}

function ProblemsFigure({ snapshot }: { snapshot: ProjectSnapshot })
{
    const { translate, language } = useTranslator();
    const { errors, warnings } = snapshot.check;
    const label = translate("navigation.problems");

    if (errors === 0 && warnings === 0) {
        return (
            <StatCard
                label={label}
                icon="ok"
                tone="ok"
                href="#/problems"
                value={translate("overview.problems.none")}
                valueTone="ok"
                note={translate("overview.problems.nothingFound")}
            />
        );
    }

    return (
        <StatCard
            label={label}
            icon="problems"
            tone={errors > 0 ? "error" : "warning"}
            alert={errors > 0}
            href="#/problems"
            value={formatNumber(errors, language)}
            unit={translate("overview.problems.errors", { count: errors })}
            valueTone={errors > 0 ? "error" : "plain"}
            note={translate("overview.problems.warnings", { count: warnings })}
            noteTone="warning"
        />
    );
}
