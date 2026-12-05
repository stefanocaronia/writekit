import { Card, CardTitle, StructuredData } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { detailFields } from "./details.ts";

/** config.yaml as written, without what the rest of the screen shows; nothing when no other key is set. */
export function DetailsCard({ config }: { config: Record<string, unknown> })
{
    const { translate } = useTranslator();
    const fields = detailFields(config);

    if (Object.keys(fields).length === 0) {
        return null;
    }

    return (
        <Card>
            <CardTitle icon="file">{translate("book.details")}</CardTitle>
            <StructuredData data={fields} />
        </Card>
    );
}
