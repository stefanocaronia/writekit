import type { ProjectSnapshot } from "../../data/index.ts";
import { ScreenHeader } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { BuildAllButton, ChangesCard } from "../overview/index.ts";
import { OutputsCard } from "./outputs-card.tsx";
import { FormatsCard } from "./formats-card.tsx";
import { LastBuildCard, useBuildStatus } from "./last-build-card.tsx";

interface BuildsProps
{
    snapshot: ProjectSnapshot;
    live: boolean;
    /** The moment "today" and "yesterday" are measured from. */
    now: Date;
    building: boolean;
    onBuild: () => void;
}

// The Builds screen lists this many changes before "and N more".
const SHOWN_CHANGES = 30;

/** What `wk build` made: the outputs, the configured formats, the last build the server ran and what changed since. */
export function Builds({ snapshot, live, now, building, onBuild }: BuildsProps)
{
    const { translate, translateParts } = useTranslator();
    const status = useBuildStatus(live);
    const count = snapshot.builds.length;
    const kicker = count > 0 ? translate("builds.count", { count }) : translate("builds.nothingYet");

    return (
        <div class="screen builds">
            <ScreenHeader
                kicker={kicker}
                icon="builds"
                title={translate("navigation.builds")}
                actions={live ? <BuildAllButton building={building} onBuild={onBuild} /> : undefined}
            />
            <OutputsCard builds={snapshot.builds} live={live} now={now} />
            <div class="builds__grid">
                <FormatsCard book={snapshot.book} builds={snapshot.builds} />
                {live && <LastBuildCard status={status} now={now} />}
                <ChangesCard changes={snapshot.changes} chapters={snapshot.chapters} limit={SHOWN_CHANGES} />
            </div>
            <p class="builds__footnote">
                {translateParts("builds.staticCopy", {
                    command: <code class="code">wk build</code>,
                    path: <code class="code">build/dashboard/index.html</code>,
                })}
            </p>
        </div>
    );
}
