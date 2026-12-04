import { Icon } from "../../components/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { comparePov } from "./chapters.ts";

interface PovLineProps
{
    /** The POV the outline gives, cleaned. */
    outline: string;
    /** The POV of the manuscript chapter's frontmatter. */
    manuscript: string | undefined;
}

/** Whether the outline and the manuscript agree on the POV; nothing when either does not state one. */
export function PovLine({ outline, manuscript }: PovLineProps)
{
    const { translate } = useTranslator();
    const comparison = comparePov(outline, manuscript);

    if (comparison === "agree") {
        return (
            <p class="chapter-detail__line">
                <Icon name="ok" size={16} className="tone-text--ok" />
                {translate("outline.povAgrees")}
            </p>
        );
    }

    if (comparison === "differ") {
        return (
            <p class="chapter-detail__line chapter-detail__line--warning">
                <Icon name="problems" size={16} />
                <span dir="auto">{translate("outline.povDiffers", { outline, manuscript: manuscript ?? "" })}</span>
            </p>
        );
    }

    return null;
}
