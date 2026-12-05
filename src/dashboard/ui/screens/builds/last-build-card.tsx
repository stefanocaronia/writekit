import { useEffect, useState } from "preact/hooks";
import { subscribeToBuild, type BuildStatus } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";

interface LastBuildCardProps
{
    /** The server's last `build` event; null when no build ran since it started. */
    status: BuildStatus | null;
    now: Date;
}

/** The build the server runs or ran last: in progress, or how it ended with its output. */
export function LastBuildCard({ status, now }: LastBuildCardProps)
{
    const { translate } = useTranslator();

    return (
        <Card className="last-build">
            <CardTitle icon="play">{translate("builds.lastBuild")}</CardTitle>
            {status === null
                ? <p class="card__quiet">{translate("builds.noBuildYet")}</p>
                : <BuildState status={status} now={now} />}
        </Card>
    );
}

function BuildState({ status, now }: { status: BuildStatus; now: Date })
{
    const { translate, language } = useTranslator();

    if (status.state === "running") {
        return (
            <p class="build-state" role="status">
                <span aria-hidden="true" class="build-state__spinner" />
                {translate("overview.building")}
            </p>
        );
    }

    const succeeded = status.state === "succeeded";
    const line = succeeded
        ? translate("builds.succeeded", { when: formatRelativeTime(status.finishedAt ?? status.startedAt, now, language) })
        : status.exitCode !== undefined
            ? translate("builds.failed", { code: String(status.exitCode) })
            : translate("builds.failedNoCode");

    return (
        <>
            <p class={`build-state tone-text--${succeeded ? "ok" : "error"}`} role="status">
                <Icon name={succeeded ? "ok" : "error"} size={16} />
                {line}
            </p>
            {status.output && (
                <details class="build-output">
                    <summary class="build-output__summary">{translate("builds.showOutput")}</summary>
                    <pre class="build-output__text" dir="ltr"><code>{status.output}</code></pre>
                </details>
            )}
        </>
    );
}

/** The server's build status on a live page: the last one at once when known, then each change. Null on a static page. */
export function useBuildStatus(live: boolean): BuildStatus | null
{
    const [status, setStatus] = useState<BuildStatus | null>(null);

    useEffect(() => {
        if (!live) {
            return;
        }

        return subscribeToBuild(setStatus);
    }, [live]);

    return status;
}
