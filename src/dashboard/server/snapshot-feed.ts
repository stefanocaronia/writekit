import type { ServerResponse } from "node:http";
import { loadProjectSnapshot, type ProjectSnapshot } from "../../snapshot/index.js";

const keepAliveMilliseconds = 25_000;

/**
 * The project's current snapshot and the event-stream clients it is pushed to.
 * A snapshot that fails to load never replaces the last good one.
 */
export class SnapshotFeed
{
    private snapshot: ProjectSnapshot | null = null;
    private loadError: unknown = null;
    private stale = true;
    private loading: Promise<void> = Promise.resolve();
    private readonly clients = new Set<ServerResponse>();
    /** The last message of each named event, sent to a new client after the snapshot. */
    private readonly lastEvents = new Map<string, string>();
    private readonly keepAlive: ReturnType<typeof setInterval>;

    constructor(private readonly projectDir: string)
    {
        this.keepAlive = setInterval(() => this.writeToClients(": ping\n\n"), keepAliveMilliseconds);
        this.keepAlive.unref();
    }

    /** The current snapshot, loaded first when it is stale; throws only when no snapshot ever loaded. */
    async current(): Promise<ProjectSnapshot>
    {
        if (this.stale || !this.snapshot) {
            await this.reload();
        }

        if (!this.snapshot) {
            throw this.loadError instanceof Error ? this.loadError : new Error(`The project in ${this.projectDir} could not be read.`);
        }

        return this.snapshot;
    }

    /** The project changed: reload and push now when a page listens, otherwise on the next request. */
    async projectChanged(): Promise<void>
    {
        this.stale = true;

        if (this.clients.size > 0) {
            await this.refresh();
        }
    }

    /** Reloads the snapshot and pushes it to every client. */
    async refresh(): Promise<void>
    {
        this.stale = true;
        await this.reload();
        this.pushSnapshot();
    }

    /** Tells every page to reload itself, e.g. after its translations changed. */
    reloadPages(): void
    {
        this.writeToClients("event: reload\ndata: \n\n");
    }

    /** Sends a named event to every client and to every client that connects later, until the next one with the same name. */
    publish(event: string, data: unknown): void
    {
        const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        this.lastEvents.set(event, message);
        this.writeToClients(message);
    }

    /** Turns `response` into an event stream: the current snapshot and the last named events at once, then every new one. */
    async addClient(response: ServerResponse): Promise<void>
    {
        const snapshot = await this.current();

        response.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-store",
            "Connection": "keep-alive",
        });
        response.write(snapshotMessage(snapshot));

        for (const message of this.lastEvents.values()) {
            response.write(message);
        }

        this.clients.add(response);
        response.on("close", () => this.clients.delete(response));
    }

    /** Ends every event stream and stops the keep-alive pings. */
    close(): void
    {
        clearInterval(this.keepAlive);

        for (const client of this.clients) {
            client.end();
        }

        this.clients.clear();
    }

    // Loads run one after another, so a slow load never overwrites a newer one.
    private reload(): Promise<void>
    {
        this.loading = this.loading.then(() => this.load());
        return this.loading;
    }

    private async load(): Promise<void>
    {
        if (!this.stale && this.snapshot) {
            return;
        }

        this.stale = false;

        try {
            this.snapshot = await loadProjectSnapshot(this.projectDir);
            this.loadError = null;
        } catch (error) {
            this.loadError = error;

            if (!this.snapshot) {
                return;
            }

            console.error(`Dashboard: the project snapshot could not be updated, the last good one stays. ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    private pushSnapshot(): void
    {
        if (this.snapshot) {
            this.writeToClients(snapshotMessage(this.snapshot));
        }
    }

    private writeToClients(message: string): void
    {
        for (const client of this.clients) {
            client.write(message);
        }
    }
}

function snapshotMessage(snapshot: ProjectSnapshot): string
{
    return `data: ${JSON.stringify(snapshot)}\n\n`;
}
