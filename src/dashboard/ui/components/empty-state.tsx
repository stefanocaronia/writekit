import type { ComponentChildren } from "preact";
import { Card } from "./card.tsx";
import { IconChip } from "./icon-chip.tsx";

interface EmptyStateProps
{
    icon: string | null | undefined;
    title: string;
    /** The line under the title: where things live, or the way on. */
    hint?: ComponentChildren;
}

/** A screen with nothing to show yet: its icon, one line and a hint, centred in a card. */
export function EmptyState({ icon, title, hint }: EmptyStateProps)
{
    return (
        <Card className="empty-state">
            <IconChip icon={icon} size="large" />
            <p class="empty-state__title">{title}</p>
            {hint !== undefined && <p class="card__quiet">{hint}</p>}
        </Card>
    );
}
