import type { BuildOutput } from "../../data/index.ts";
import { Card, CardTitle, Icon } from "../../components/index.ts";
import { formatRelativeTime } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { buildStatus, formatLabel } from "./output.ts";

/** One row per built output: format, when it was built, and whether it is current; the title row leads to the Builds screen. */
export function OutputCard({ builds, now }: { builds: BuildOutput[]; now: Date })
{
    const translator = useTranslator();
    const { translate, translateParts, language } = translator;
    const action = <a class="card__link" href="#/builds">{translate("navigation.builds")}</a>;

    return (
        <Card>
            <CardTitle icon="builds" action={action}>{translate("overview.output.title")}</CardTitle>
            {builds.length === 0
                ? (
                    <p class="card__quiet">
                        {translateParts("overview.output.nothingBuilt", { command: <code class="code">wk build</code> })}
                    </p>
                )
                : (
                    <div class="outputs">
                        {builds.map((output) => {
                            const status = buildStatus(output, translator);

                            return (
                                <div class="outputs__row" key={output.path}>
                                    <span class="outputs__format">
                                        <Icon name="file" size={16} className="outputs__icon" />
                                        {formatLabel(output.format)}
                                    </span>
                                    <span class="outputs__when">{formatRelativeTime(output.builtAt, now, language)}</span>
                                    <span class={`outputs__status tone-text--${status.tone}`}>
                                        <Icon name={status.icon} size={14} />
                                        {status.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
        </Card>
    );
}
