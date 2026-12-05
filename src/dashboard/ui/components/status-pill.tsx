import { formatClock, formatDateTime } from "../format/index.ts";
import { useTranslator } from "../i18n/index.ts";

interface StatusPillProps
{
    live: boolean;
    generatedAt: string;
}

/** "Live · updated 14:32" in green when a server keeps the page current, else the neutral "Snapshot · date". */
export function StatusPill({ live, generatedAt }: StatusPillProps)
{
    const { translate, language } = useTranslator();

    if (live) {
        return (
            <span class="status-pill status-pill--live">
                <span aria-hidden="true" class="status-pill__dot" />
                {translate("common.live", { time: formatClock(generatedAt, language) })}
            </span>
        );
    }

    return <span class="status-pill status-pill--static">{translate("common.snapshot", { date: formatDateTime(generatedAt, language) })}</span>;
}
