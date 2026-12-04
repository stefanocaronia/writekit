import { useTranslator } from "../i18n/index.ts";
import { formatNumber } from "../format/index.ts";
import { Icon } from "./icon.tsx";

interface LevelBadgeProps
{
    level: "error" | "warning";
}

/** ERROR or WARN in the language, with its icon and colour. */
export function LevelBadge({ level }: LevelBadgeProps)
{
    const { translate } = useTranslator();
    const isError = level === "error";

    return (
        <span class={`level-badge level-badge--${level}`}>
            <Icon name={isError ? "error" : "problems"} size={13} />
            {translate(`level.${level}`)}
        </span>
    );
}

interface CountBadgeProps
{
    count: number;
}

/** The amber count next to a sidebar item that needs attention. */
export function CountBadge({ count }: CountBadgeProps)
{
    const { language } = useTranslator();
    return <span class="count-badge">{formatNumber(count, language)}</span>;
}
