import type { ProjectSnapshot } from "./snapshot.ts";

const SNAPSHOT_ELEMENT_ID = "writekit-snapshot";

/** The snapshot the page carries in `<script type="application/json" id="writekit-snapshot">`. */
export function readEmbeddedSnapshot(): ProjectSnapshot
{
    const element = document.getElementById(SNAPSHOT_ELEMENT_ID);

    if (!element || !element.textContent) {
        throw new Error(`The page has no project snapshot: the element #${SNAPSHOT_ELEMENT_ID} is missing or empty.`);
    }

    return JSON.parse(element.textContent) as ProjectSnapshot;
}

/** True when a server pushes updates to this page (`<html data-live="true">`). */
export function isLive(): boolean
{
    return document.documentElement.dataset.live === "true";
}
