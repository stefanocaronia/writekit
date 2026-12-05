import { Card, CardTitle, StructuredData } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";

/** The typography the build uses, in two columns, and where it comes from; nothing when it cannot be resolved. */
export function TypographyCard({ typography }: { typography: Record<string, unknown> | null })
{
    const { translate, translateParts } = useTranslator();

    if (typography === null || Object.keys(typography).length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="words">{translate("book.typography")}</CardTitle>
            <StructuredData data={typography} columns />
            <p class="card__footnote">
                {translateParts("book.typographyHint", {
                    file: <code class="code">style.yaml</code>,
                    key: <code class="code">typography</code>,
                })}
            </p>
        </Card>
    );
}
