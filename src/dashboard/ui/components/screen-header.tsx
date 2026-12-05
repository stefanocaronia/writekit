import type { ComponentChildren } from "preact";
import { IconChip, type Tone } from "./icon-chip.tsx";

interface ScreenHeaderProps
{
    /** The small line over the title. */
    kicker: ComponentChildren;
    icon: string;
    tone?: Tone;
    title: string;
    /** "book" sets a title of the author's, the book's own, in the book serif. */
    titleStyle?: "screen" | "book";
    /** Lines under the title, such as a subtitle and the authors. */
    details?: ComponentChildren;
    /** Buttons on the right. */
    actions?: ComponentChildren;
}

/** A screen's heading: a small line, then the icon chip and the title. */
export function ScreenHeader({ kicker, icon, tone = "accent", title, titleStyle = "screen", details, actions }: ScreenHeaderProps)
{
    return (
        <header class="screen-header">
            <div class="screen-header__titles">
                <span class="screen-header__kicker">{kicker}</span>
                <div class="screen-header__title-row">
                    <IconChip icon={icon} tone={tone} size="large" />
                    <h1 class={titleStyle === "book" ? "screen-title screen-title--book" : "screen-title"} dir={titleStyle === "book" ? "auto" : undefined}>{title}</h1>
                </div>
                {details !== undefined && <div class="screen-header__details">{details}</div>}
            </div>
            {actions && <div class="screen-header__actions">{actions}</div>}
        </header>
    );
}
