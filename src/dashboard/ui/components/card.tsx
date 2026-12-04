import type { ComponentChildren } from "preact";
import { Icon } from "./icon.tsx";

interface CardProps
{
    id?: string;
    className?: string;
    label?: string;
    children: ComponentChildren;
}

/** A white panel with a border and a soft shadow. */
export function Card({ id, className, label, children }: CardProps)
{
    return (
        <section id={id} aria-label={label} class={className ? `card ${className}` : "card"}>
            {children}
        </section>
    );
}

interface CardTitleProps
{
    icon: string | null | undefined;
    /** A link or control on the right of the title. */
    action?: ComponentChildren;
    children: ComponentChildren;
}

/** A card's heading: icon, title and an optional action. */
export function CardTitle({ icon, action, children }: CardTitleProps)
{
    const heading = (
        <h2 class="card__title">
            <Icon name={icon} className="card__title-icon" />
            {children}
        </h2>
    );

    if (!action) {
        return heading;
    }

    return (
        <div class="card__header">
            {heading}
            {action}
        </div>
    );
}
