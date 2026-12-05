interface CoverProps
{
    title: string;
    author?: string;
    /** "small" is the sidebar's plain tile, "large" the header's cover with title and author, "panel" the same at the Book screen's size. */
    size: "small" | "large" | "panel";
}

/** A drawn book cover; decorative, the title is always written next to it. */
export function Cover({ title, author, size }: CoverProps)
{
    if (size === "small") {
        return (
            <span aria-hidden="true" class="cover cover--small">
                <span class="cover__line" />
                <span class="cover__line cover__line--short" />
            </span>
        );
    }

    return (
        <span aria-hidden="true" class={`cover cover--drawn cover--${size}`}>
            <span class="cover__frame" />
            <span class="cover__title">{title}</span>
            {author && <span class="cover__author">{author}</span>}
        </span>
    );
}
