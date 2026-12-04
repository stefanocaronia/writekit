import { isLive } from "./embedded.ts";
import type { ProjectSnapshot } from "./snapshot.ts";

const EVENTS_URL = "/api/events";
const BUILD_URL = "/api/build";
const REFRESH_URL = "/api/refresh";
const PREVIEW_EVENT = "preview";
const BUILD_EVENT = "build";

/** The server's `build` event: the last build it ran since it started. */
export interface BuildStatus
{
    state: "running" | "succeeded" | "failed";
    startedAt: string;
    finishedAt?: string;
    exitCode?: number;
    /** The last 4,000 characters of the build's output, without colour codes. */
    output?: string;
}

/** One event stream shared by every subscriber; it closes when the last one stops listening. */
interface SharedStream
{
    events: EventSource;
    subscribers: number;
    /** The last preview version the server sent, for a subscriber that arrives later. */
    previewVersion: number | null;
    /** Likewise the last build status. */
    buildStatus: BuildStatus | null;
}

let shared: SharedStream | null = null;

/**
 * Calls `onSnapshot` with every snapshot the server pushes, and `onConnectionChange` when the stream drops or comes back.
 * Inert on a static page. Returns the function that stops listening.
 */
export function subscribeToSnapshots(onSnapshot: (snapshot: ProjectSnapshot) => void, onConnectionChange?: (connected: boolean) => void): () => void
{
    const stream = openStream();

    if (!stream) {
        return () => {};
    }

    const onOpen = () => {
        onConnectionChange?.(true);
    };
    const onMessage = (event: MessageEvent<string>) => {
        onConnectionChange?.(true);
        onSnapshot(JSON.parse(event.data) as ProjectSnapshot);
    };
    const onError = () => {
        onConnectionChange?.(false);
    };
    // The project's translations changed: the page carries them inline, so it reloads.
    const onReload = () => {
        window.location.reload();
    };

    stream.events.addEventListener("open", onOpen);
    stream.events.addEventListener("message", onMessage);
    stream.events.addEventListener("error", onError);
    stream.events.addEventListener("reload", onReload);

    return () => {
        stream.events.removeEventListener("open", onOpen);
        stream.events.removeEventListener("message", onMessage);
        stream.events.removeEventListener("error", onError);
        stream.events.removeEventListener("reload", onReload);
        releaseStream(stream);
    };
}

/**
 * Calls `onVersion` with the version of the book's preview (`/preview/book.html`): the current one at once when known,
 * then a higher one each time the book changes. Inert on a static page. Returns the function that stops listening.
 */
export function subscribeToPreview(onVersion: (version: number) => void): () => void
{
    const stream = openStream();

    if (!stream) {
        return () => {};
    }

    const onPreview = (event: MessageEvent<string>) => {
        onVersion((JSON.parse(event.data) as { version: number }).version);
    };

    stream.events.addEventListener(PREVIEW_EVENT, onPreview as EventListener);

    if (stream.previewVersion !== null) {
        onVersion(stream.previewVersion);
    }

    return () => {
        stream.events.removeEventListener(PREVIEW_EVENT, onPreview as EventListener);
        releaseStream(stream);
    };
}

/**
 * Calls `onStatus` with the status of the build the server runs: the last one at once when known, then each change
 * (running, then succeeded or failed). Nothing arrives when no build ran since the server started. Inert on a static page.
 * Returns the function that stops listening.
 */
export function subscribeToBuild(onStatus: (status: BuildStatus) => void): () => void
{
    const stream = openStream();

    if (!stream) {
        return () => {};
    }

    const onBuild = (event: MessageEvent<string>) => {
        onStatus(JSON.parse(event.data) as BuildStatus);
    };

    stream.events.addEventListener(BUILD_EVENT, onBuild as EventListener);

    if (stream.buildStatus !== null) {
        onStatus(stream.buildStatus);
    }

    return () => {
        stream.events.removeEventListener(BUILD_EVENT, onBuild as EventListener);
        releaseStream(stream);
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

/** The shared stream, opened by its first subscriber; null on a static page. */
function openStream(): SharedStream | null
{
    if (!isLive() || typeof EventSource === "undefined") {
        return null;
    }

    if (!shared) {
        const stream: SharedStream = { events: new EventSource(EVENTS_URL), subscribers: 0, previewVersion: null, buildStatus: null };

        stream.events.addEventListener(PREVIEW_EVENT, ((event: MessageEvent<string>) => {
            stream.previewVersion = (JSON.parse(event.data) as { version: number }).version;
        }) as EventListener);
        stream.events.addEventListener(BUILD_EVENT, ((event: MessageEvent<string>) => {
            stream.buildStatus = JSON.parse(event.data) as BuildStatus;
        }) as EventListener);
        shared = stream;
    }

    shared.subscribers++;
    return shared;
}

function releaseStream(stream: SharedStream): void
{
    stream.subscribers--;

    if (stream.subscribers === 0 && shared === stream) {
        stream.events.close();
        shared = null;
    }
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
