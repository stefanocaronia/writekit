interface MeterProps
{
    /** Filled part, from 0 to 1. */
    fraction: number;
    tone?: "accent" | "strong" | "mid" | "error";
    size?: "thin" | "regular";
}

/** A horizontal bar on a grey track; decorative, the number is always written next to it. */
export function Meter({ fraction, tone = "strong", size = "regular" }: MeterProps)
{
    const percent = Math.round(Math.min(Math.max(fraction, 0), 1) * 100);

    return (
        <span aria-hidden="true" class={`meter meter--${size}`}>
            <span class={`meter__fill meter__fill--${tone}`} style={{ width: `${percent}%` }} />
        </span>
    );
}
