import { isLive } from "./embedded.ts";
import type { ProjectSnapshot } from "./snapshot.ts";

const EVENTS_URL = "/api/events";
const BUILD_URL = "/api/build";
const REFRESH_URL = "/api/refresh";

/**
 * Calls `onSnapshot` with every snapshot the server pushes, and `onConnectionChange` when the stream drops or comes back.
 * Inert on a static page. Returns the function that stops listening.
 */
export function subscribeToSnapshots(onSnapshot: (snapshot: ProjectSnapshot) => void, onConnectionChange?: (connected: boolean) => void): () => void
{
    if (!isLive() || typeof EventSource === "undefined") {
        return () => {};
    }

    const events = new EventSource(EVENTS_URL);

    events.onopen = () => {
        onConnectionChange?.(true);
    };

    events.onmessage = (event: MessageEvent<string>) => {
        onConnectionChange?.(true);
        onSnapshot(JSON.parse(event.data) as ProjectSnapshot);
    };

    events.onerror = () => {
        onConnectionChange?.(false);
    };

    // The project's translations changed: the page carries them inline, so it reloads.
    events.addEventListener("reload", () => {
        window.location.reload();
    });

    return () => {
        events.close();
    };
}

/** Asks the server to build every format; false on a static page or when the server cannot be reached. */
export function requestBuild(): Promise<boolean>
{
    return post(BUILD_URL);
}

/** Asks the server to check the project again and push a new snapshot. */
export function requestRefresh(): Promise<boolean>
{
    return post(REFRESH_URL);
}

async function post(url: string): Promise<boolean>
{
    if (!isLive()) {
        return false;
    }

    try {
        const response = await fetch(url, { method: "POST" });
        return response.ok;
    } catch {
        return false;
    }
}
