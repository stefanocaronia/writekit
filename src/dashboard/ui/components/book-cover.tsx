import { useState } from "preact/hooks";
import { coverAddress, shownCover } from "../data/index.ts";
import { Cover } from "./cover.tsx";

interface BookCoverProps
{
    /** The project-relative cover image, `book.cover`; none draws the cover. */
    cover: string | null | undefined;
    live: boolean;
    /** The snapshot's time: a new snapshot loads the image again. */
    version: string;
    title: string;
    author?: string;
    /** "small" and "large" fill the drawn tile's box; "panel" fits the whole image in its frame. */
    size: "small" | "large" | "panel";
    /** What a screen reader says for the image; none when the title is written next to it. */
    alt?: string;
}

/** The book's cover image where it has one and it loads, otherwise the drawn cover. */
export function BookCover({ cover, live, version, title, author, size, alt = "" }: BookCoverProps)
{
    const [failed, setFailed] = useState<string | null>(null);
    const address = cover ? coverAddress(cover, live, version) : null;
    const source = shownCover(address, failed);

    if (source === null) {
        return <Cover size={size} title={title} author={author} />;
    }

    return (
        <img
            class={size === "panel" ? "cover-image cover-image--contained" : `cover cover--${size} cover-image`}
            src={source}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(source)}
        />
    );
}
