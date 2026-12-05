interface MeterProps
{
    /** Filled part, from 0 to 1. */
    fraction: number;
    tone?: "accent" | "strong" | "mid" | "error";
    /** Colours the fill with a draft's shade, as the chapter chart does, instead of the tone. */
    shade?: "latest" | "previous" | "earlier" | "untracked";
    size?: "thin" | "regular";
}

/** A horizontal bar on a grey track; decorative, the number is always written next to it. */
export function Meter({ fraction, tone = "strong", shade, size = "regular" }: MeterProps)
{
    const percent = Math.round(Math.min(Math.max(fraction, 0), 1) * 100);
    const fill = shade ? `chart-shade--${shade}` : `meter__fill--${tone}`;

    return (
        <span aria-hidden="true" class={`meter meter--${size}`}>
            <span class={`meter__fill ${fill}`} style={{ width: `${percent}%` }} />
        </span>
    );
}
