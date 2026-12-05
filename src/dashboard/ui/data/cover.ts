const COVER_URL = "/files/cover";
// The static copy is build/dashboard/index.html: the project folder is two levels up.
const STATIC_ROOT = "../../";

/**
 * Where the page finds the cover image `cover` (project-relative, as `book.cover` gives it): on a live page the server's
 * `/files/cover`, with the snapshot's time so a new snapshot loads it again; on the static copy the file itself, next to `build/`.
 */
export function coverAddress(cover: string, live: boolean, version: string): string
{
    if (live) {
        return `${COVER_URL}?v=${encodeURIComponent(version)}`;
    }

    return `${STATIC_ROOT}${cover.split("/").filter((segment) => segment.length > 0).map(encodeURIComponent).join("/")}`;
}

/** The image to show: the cover's address unless that very address failed to load, then none and the drawn cover instead. */
export function shownCover(address: string | null, failedAddress: string | null): string | null
{
    return address !== null && address !== failedAddress ? address : null;
}
