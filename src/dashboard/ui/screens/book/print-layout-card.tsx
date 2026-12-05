import type { BookDetails } from "../../data/index.ts";
import { Card, CardTitle, StructuredData } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { layoutOverrides } from "./details.ts";
import { ExtensionChip } from "./extension-chip.tsx";

interface PrintLayoutCardProps
{
    printPreset: BookDetails["printPreset"];
    config: Record<string, unknown>;
}

/** The print preset in use with its settings, then the project's own `layout` overrides, and where to change them. */
export function PrintLayoutCard({ printPreset, config }: PrintLayoutCardProps)
{
    const { translate, translateParts } = useTranslator();
    const overrides = layoutOverrides(config);
    const configFile = <code class="code">config.yaml</code>;

    return (
        <Card>
            <CardTitle icon="manuscript" action={printPreset ? <ExtensionChip name={printPreset.name} source={printPreset.source} /> : undefined}>
                {translate("book.printLayout")}
            </CardTitle>
            {printPreset === null
                ? <p class="card__quiet">{translate("book.noPreset")}</p>
                : Object.keys(printPreset.settings).length > 0 && <StructuredData data={printPreset.settings} />}
            {overrides && (
                <>
                    <h3 class="card__section">{translateParts("book.overrides", { file: configFile })}</h3>
                    <StructuredData data={overrides} />
                </>
            )}
            <p class="card__footnote">
                {translateParts("book.printPresetHint", { key: <code class="code">print_preset</code>, file: configFile })}
            </p>
        </Card>
    );
}
