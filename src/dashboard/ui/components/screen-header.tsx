import type { ComponentChildren } from "preact";
import { IconChip, type Tone } from "./icon-chip.tsx";

interface ScreenHeaderProps
{
    /** The small line over the title. */
    kicker: ComponentChildren;
    icon: string;
    tone?: Tone;
    title: string;
    /** Buttons on the right. */
    actions?: ComponentChildren;
}

/** A screen's heading: a small line, then the icon chip and the title. */
export function ScreenHeader({ kicker, icon, tone = "accent", title, actions }: ScreenHeaderProps)
{
    return (
        <header class="screen-header">
            <div class="screen-header__titles">
                <span class="screen-header__kicker">{kicker}</span>
                <div class="screen-header__title-row">
                    <IconChip icon={icon} tone={tone} size="large" />
                    <h1 class="screen-title">{title}</h1>
                </div>
            </div>
            {actions && <div class="screen-header__actions">{actions}</div>}
        </header>
    );
}
