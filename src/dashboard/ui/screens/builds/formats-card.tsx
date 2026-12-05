import type { BuildOutput, ProjectSnapshot } from "../../data/index.ts";
import { Card, CardTitle, Chip } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { formatLabel } from "../overview/index.ts";
import { configuredFormats } from "./outputs.ts";

interface FormatsCardProps
{
    book: ProjectSnapshot["book"];
    builds: BuildOutput[];
}

/** The formats `wk build` produces, each marked built or not built yet; nothing when the book's settings cannot be read. */
export function FormatsCard({ book, builds }: FormatsCardProps)
{
    const { translate, translateParts } = useTranslator();

    if (!book) {
        return null;
    }

    const formats = configuredFormats(book.buildFormats, builds);

    return (
        <Card>
            <CardTitle icon="file">{translate("builds.formats")}</CardTitle>
            {formats.length === 0
                ? <p class="card__quiet">{translate("builds.noFormats")}</p>
                : (
                    <div class="format-chips">
                        {formats.map(({ format, built }) => (
                            <Chip key={format} icon={built ? "ok" : undefined} tone={built ? "ok" : "neutral"}>
                                {translate(built ? "builds.formatBuilt" : "builds.formatNotBuilt", { format: formatLabel(format) })}
                            </Chip>
                        ))}
                    </div>
                )}
            <p class="card__footnote">
                {translateParts("builds.formatsHint", {
                    command: <code class="code">wk build</code>,
                    file: <code class="code">config.yaml</code>,
                    key: <code class="code">build_formats</code>,
                })}
            </p>
        </Card>
    );
}
