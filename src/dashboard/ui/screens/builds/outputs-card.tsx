import type { BuildOutput } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { formatFileSize, formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { buildStatus, formatLabel } from "../overview/index.ts";
import { outputLink } from "./outputs.ts";

interface OutputsCardProps
{
    builds: BuildOutput[];
    live: boolean;
    now: Date;
}

/** One row per file in `build/`: format, name, size, when it was built, whether it is current, and the way to open it. */
export function OutputsCard({ builds, live, now }: OutputsCardProps)
{
    const { translate, translateParts } = useTranslator();

    return (
        <Card>
            <CardTitle icon="builds">{translate("builds.outputs")}</CardTitle>
            {builds.length === 0
                ? <p class="card__quiet">{translateParts("overview.output.nothingBuilt", { command: <code class="code">wk build</code> })}</p>
                : <div class="build-list">{builds.map((output) => <OutputRow key={output.path} output={output} live={live} now={now} />)}</div>}
        </Card>
    );
}

function OutputRow({ output, live, now }: { output: BuildOutput; live: boolean; now: Date })
{
    const translator = useTranslator();
    const { translate, language } = translator;
    const status = buildStatus(output, translator);
    const link = outputLink(output, live);
    const linkLabel = translate("builds.openFile", { file: link.fileName });

    return (
        <div class="build-list__row">
            <span class="build-list__format">
                <Icon name="file" size={16} className="build-list__icon" />
                {formatLabel(output.format)}
            </span>
            <span class="build-list__file">
                <span class="build-list__name" dir="ltr">{link.fileName}</span>
                <span class="build-list__facts">
                    {formatFileSize(output.sizeBytes, translator)}
                    {" · "}
                    {translate("manuscript.built", { when: formatRelativeTime(output.builtAt, now, language) })}
                </span>
            </span>
            <span class={`build-list__status tone-text--${status.tone}`}>
                <Icon name={status.icon} size={14} />
                {status.label}
            </span>
            {link.target === "tab"
                ? (
                    <a class="card__link build-list__open" href={link.href} target="_blank" rel="noopener" aria-label={linkLabel}>
                        <Icon name="open" size={14} />
                        {translate("builds.open")}
                    </a>
                )
                : (
                    <a class="card__link build-list__open" href={link.href} download={link.fileName} aria-label={linkLabel}>
                        <Icon name="open" size={14} />
                        {translate("builds.open")}
                    </a>
                )}
        </div>
    );
}
