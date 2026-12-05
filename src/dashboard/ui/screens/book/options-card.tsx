import { Card, CardTitle, StructuredData, scalarText } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { isFilledMapping, optionGroups } from "./details.ts";

/** `type_options`, `format_options` and `dashboard` from config.yaml, each under its key; nothing when none is set. */
export function OptionsCard({ config }: { config: Record<string, unknown> })
{
    const { translate } = useTranslator();
    const groups = optionGroups(config);

    if (groups.length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="braces">{translate("book.options")}</CardTitle>
            {groups.map(({ key, value }) => (
                <div class="book-options__group" key={key}>
                    <h3 class="card__section"><code class="code">{key}</code></h3>
                    {isFilledMapping(value) ? <StructuredData data={value} /> : <p dir="auto">{scalarText(value)}</p>}
                </div>
            ))}
        </Card>
    );
}
