import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { resolve } from "node:path";
import { changeAffectsBuild, watchProject } from "../../project/watcher.js";
import { writekitVersion } from "../../support/version.js";
import { renderDashboardPage } from "../page.js";
import { BookPreview } from "./book-preview.js";
import { sendBuildFile } from "./build-files.js";
import { BuildRunner } from "./build-runner.js";
import { sendCoverFile } from "./cover-file.js";
import { SnapshotFeed } from "./snapshot-feed.js";

export interface DashboardServer
{
    url: string;
    port: number;
    close(): Promise<void>;
}

export interface DashboardServerOptions
{
    /** First port to try; the next 20 are tried when it is taken. 0 = any free port. */
    port: number;
    debounceMilliseconds?: number;
}

/** What `GET /api/ping` answers: enough to tell this server from another project's. */
export interface DashboardPing
{
    writekit: string;
    project: string;
    pid: number;
}

const host = "127.0.0.1";
const extraPortsToTry = 20;
const localesFolder = "locales";
const buildFilesPrefix = "/files/build/";
const previewEvent = "preview";
const buildEvent = "build";

/** The book is the author's own content, but in the dashboard's origin it must never run script or load anything. */
const bookSecurityPolicy = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

type RouteHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void> | void;

/**
 * Serves the live dashboard of one project on 127.0.0.1, read-only: the page, its snapshot as JSON and as an event stream,
 * the book's preview rendered in memory, the build outputs, the cover image, refresh and build.
 */
export async function startDashboardServer(projectDir: string, options: DashboardServerOptions): Promise<DashboardServer>
{
    const absoluteProjectDir = resolve(projectDir);
    const feed = new SnapshotFeed(absoluteProjectDir);
    const builds = new BuildRunner(absoluteProjectDir, () => feed.refresh(), (status) => feed.publish(buildEvent, status));
    const preview = new BookPreview(absoluteProjectDir, (version) => feed.publish(previewEvent, { version }));

    feed.publish(previewEvent, { version: preview.version });

    try {
        await feed.current();
    } catch (error) {
        feed.close();
        throw error;
    }

    const routes: Record<string, Partial<Record<string, RouteHandler>>> = {
        "/": {
            GET: async (_request, response) => {
                const page = await renderDashboardPage(await feed.current(), { live: true, projectDir: absoluteProjectDir });
                send(response, 200, "text/html; charset=utf-8", page);
            },
        },
        "/api/snapshot": {
            GET: async (_request, response) => sendJson(response, 200, await feed.current()),
        },
        "/api/ping": {
            GET: (_request, response) => {
                const ping: DashboardPing = { writekit: writekitVersion, project: absoluteProjectDir, pid: process.pid };
                sendJson(response, 200, ping);
            },
        },
        "/preview/book.html": {
            GET: async (_request, response) => sendBook(response, await preview.current()),
        },
        [buildFilesPrefix]: {
            GET: async (request, response) => {
                const name = buildFileName(request);

                if (name === null || !(await sendBuildFile(absoluteProjectDir, name, response, bookSecurityPolicy))) {
                    send(response, 404, "text/plain; charset=utf-8", "Not found.");
                }
            },
        },
        "/files/cover": {
            GET: async (_request, response) => {
                if (!(await sendCoverFile(absoluteProjectDir, (await feed.current()).book?.cover, response))) {
                    send(response, 404, "text/plain; charset=utf-8", "Not found.");
                }
            },
        },
        "/api/events": {
            GET: (_request, response) => feed.addClient(response),
        },
        "/api/refresh": {
            POST: async (_request, response) => {
                await feed.refresh();
                send(response, 204);
            },
        },
        "/api/build": {
            POST: (_request, response) => {
                send(response, builds.start() ? 202 : 409);
            },
        },
    };

    const sockets = new Set<Socket>();
    const server = createServer((request, response) => {
        void handle(request, response, server, routes);
    });

    server.on("connection", (socket) => {
        sockets.add(socket);
        socket.on("close", () => sockets.delete(socket));
    });

    let port: number;

    try {
        port = await listen(server, options.port);
    } catch (error) {
        feed.close();
        throw error;
    }

    // The translation projects found now, each with its chapters: a translated chapter or the glossary changes their progress.
    // Their paths start with translations/, which never marks the book's preview stale.
    const translationFolders = (await feed.current()).translations.flatMap((translation) => [translation.directory, `${translation.directory}/manuscript`]);

    const watcher = await watchProject(absoluteProjectDir, async (changedPath) => {
        if (changedPath === localesFolder || changedPath.startsWith(`${localesFolder}/`)) {
            feed.reloadPages();
        } else {
            if (changeAffectsBuild(changedPath)) {
                preview.markStale();
            }

            await feed.projectChanged();
        }
    }, { debounceMilliseconds: options.debounceMilliseconds, additionalFolders: [localesFolder, ...translationFolders] });

    return {
        url: `http://localhost:${port}`,
        port,
        close: () => {
            watcher.close();
            feed.close();

            return new Promise<void>((resolveClose) => {
                server.close(() => resolveClose());

                for (const socket of sockets) {
                    socket.destroy();
                }
            });
        },
    };
}

async function handle(request: IncomingMessage, response: ServerResponse, server: Server, routes: Record<string, Partial<Record<string, RouteHandler>>>): Promise<void>
{
    const port = listeningPort(server);
    const method = request.method ?? "GET";

    // Pages on other sites reach 127.0.0.1 only through DNS rebinding or cross-site requests: both carry a foreign Host or Origin.
    if (!allowedHosts(port).includes((request.headers.host ?? "").toLowerCase())) {
        send(response, 403, "text/plain; charset=utf-8", "Forbidden: unexpected Host header.");
        return;
    }

    if (method === "POST" && !allowedOrigins(port).includes((request.headers.origin ?? "").toLowerCase())) {
        send(response, 403, "text/plain; charset=utf-8", "Forbidden: a POST must come from the dashboard page itself.");
        return;
    }

    const path = new URL(request.url ?? "/", `http://${host}:${port}`).pathname;
    const route = routes[path] ?? (path.startsWith(buildFilesPrefix) ? routes[buildFilesPrefix] : undefined);

    if (!route) {
        send(response, 404, "text/plain; charset=utf-8", "Not found.");
        return;
    }

    const handler = route[method];

    if (!handler) {
        response.setHeader("Allow", Object.keys(route).join(", "));
        send(response, 405, "text/plain; charset=utf-8", "Method not allowed.");
        return;
    }

    try {
        await handler(request, response);
    } catch (error) {
        console.error(`Dashboard: ${method} ${path} failed. ${error instanceof Error ? error.message : String(error)}`);

        if (!response.headersSent) {
            send(response, 500, "text/plain; charset=utf-8", "The dashboard could not answer: see the server log.");
        } else {
            response.end();
        }
    }
}

function allowedHosts(port: number): string[]
{
    return [`127.0.0.1:${port}`, `localhost:${port}`];
}

function allowedOrigins(port: number): string[]
{
    return [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
}

function send(response: ServerResponse, status: number, contentType?: string, body?: string): void
{
    response.statusCode = status;
    response.setHeader("Cache-Control", "no-store");

    if (contentType) {
        response.setHeader("Content-Type", contentType);
    }

    response.end(body);
}

/** An HTML document of the author's, sandboxed: see `bookSecurityPolicy`. */
function sendBook(response: ServerResponse, html: string): void
{
    response.setHeader("Content-Security-Policy", bookSecurityPolicy);
    response.setHeader("X-Content-Type-Options", "nosniff");
    send(response, 200, "text/html; charset=utf-8", html);
}

/** The file name after `/files/build/`, decoded; null when it cannot be decoded. */
function buildFileName(request: IncomingMessage): string | null
{
    const path = new URL(request.url ?? "/", `http://${host}`).pathname;

    try {
        return decodeURIComponent(path.slice(buildFilesPrefix.length));
    } catch {
        return null;
    }
}

function sendJson(response: ServerResponse, status: number, value: unknown): void
{
    send(response, status, "application/json; charset=utf-8", JSON.stringify(value));
}

/** Listens on the first free port from `firstPort` on, trying the next 20; 0 takes any free port. */
async function listen(server: Server, firstPort: number): Promise<number>
{
    const lastPort = firstPort === 0 ? 0 : firstPort + extraPortsToTry;

    for (let port = firstPort; port <= lastPort; port++) {
        try {
            await listenOn(server, port);
            return listeningPort(server);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") {
                throw error;
            }
        }
    }

    throw new Error(`Ports ${firstPort} to ${lastPort} are all in use. Choose another one with --port <number>.`);
}

function listenOn(server: Server, port: number): Promise<void>
{
    return new Promise((resolveListen, rejectListen) => {
        const onError = (error: Error) => {
            server.off("listening", onListening);
            rejectListen(error);
        };
        const onListening = () => {
            server.off("error", onError);
            resolveListen();
        };

        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, host);
    });
}

function listeningPort(server: Server): number
{
    const address = server.address();
    return typeof address === "object" && address !== null ? address.port : 0;
}
