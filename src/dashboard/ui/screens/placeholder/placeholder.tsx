import type { NavigationItem } from "../../data/index.ts";
import { Card, IconChip } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { navigationLabel } from "../../navigation/index.ts";

interface PlaceholderProps
{
    /** The sidebar item of the screen, when the project has it. */
    item: NavigationItem | undefined;
}

/** A screen of a later phase: its icon and title, and a line saying it is coming. */
export function Placeholder({ item }: PlaceholderProps)
{
    const translator = useTranslator();
    const { translate } = translator;

    return (
        <div class="screen placeholder">
            <header class="screen-header">
                <div class="screen-header__title-row">
                    <IconChip icon={item?.icon} size="large" />
                    <h1 class="screen-title">{item ? navigationLabel(item, translator) : translate("common.notFound")}</h1>
                </div>
            </header>
            <Card>
                <p class="card__quiet">
                    {translate(item ? "placeholder.later" : "placeholder.noSuchScreen")}
                </p>
            </Card>
        </div>
    );
}
