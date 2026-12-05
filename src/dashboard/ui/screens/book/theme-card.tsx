import type { BookDetails } from "../../data/index.ts";
import { Card, CardTitle, Chip, scalarText } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { formatLabel } from "../overview/index.ts";
import { ExtensionChip } from "./extension-chip.tsx";

interface ThemeCardProps
{
    theme: BookDetails["theme"];
    buildFormats: string[];
}

/** The theme in use with where it comes from, and the formats `wk build` produces; both lead to the Builds screen. */
export function ThemeCard({ theme, buildFormats }: ThemeCardProps)
{
    const { translate } = useTranslator();
    const action = <a class="card__link" href="#/builds">{translate("navigation.builds")}</a>;

    return (
        <Card>
            <CardTitle icon="drafts" action={action}>{translate("book.themeAndFormats")}</CardTitle>
            <dl class="data-view">
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("book.theme")}</dt>
                    <dd class="data-view__value">
                        {theme ? <ExtensionChip name={theme.name} source={theme.source} /> : scalarText(null)}
                    </dd>
                </div>
                <div class="data-view__row">
                    <dt class="data-view__key">{translate("book.formats")}</dt>
                    <dd class="data-view__value">
                        {buildFormats.length > 0
                            ? (
                                <span class="data-view__chips">
                                    {buildFormats.map((format) => <Chip key={format}>{formatLabel(format)}</Chip>)}
                                </span>
                            )
                            : <span class="card__quiet">{translate("builds.noFormats")}</span>}
                    </dd>
                </div>
            </dl>
        </Card>
    );
}
