import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:net";
import { join } from "node:path";
import type { ProjectSnapshot } from "../src/snapshot/index";
// The built package: the server renders the page from dist/dashboard/ui and runs dist/cli.js for a build.
import { startDashboardServer, type DashboardServer } from "../dist/dashboard/server/index.js";

const ROOT = process.cwd();
const CLI = `node ${join(ROOT, "dist", "cli.js")}`;
const SANDBOX = join(ROOT, "sandbox");
const PROJECT_NAME = "test-dashboard-server";
const PROJECT_DIR = join(SANDBOX, PROJECT_NAME);
const CHAPTER = join(PROJECT_DIR, "manuscript", "01-chapter-one.md");

interface Answer {
    status: number;
    headers: Record<string, string | string[] | undefined>;
    body: string;
}

/** A request with full control over Host and Origin, which fetch does not allow to set. */
function send(port: number, method: string, path: string, headers: Record<string, string> = {}): Promise<Answer> {
    return new Promise((resolve, reject) => {
        const outgoing = request({ host: "127.0.0.1", port, method, path, headers, agent: false }, (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString("utf-8") }));
        });
        outgoing.on("error", reject);
        outgoing.end();
    });
}

/** Reads `data:` messages from an event stream; `next()` waits for the next one or fails after the timeout. */
async function openEventStream(port: number): Promise<{ next: (timeout?: number) => Promise<{ event: string; data: string }>; close: () => void }> {
    const controller = new AbortController();
    const response = await fetch(`http://127.0.0.1:${port}/api/events`, { signal: controller.signal });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    async function next(timeout = 10_000): Promise<{ event: string; data: string }> {
        const deadline = Date.now() + timeout;

        while (true) {
            const end = buffer.indexOf("\n\n");

            if (end >= 0) {
                const block = buffer.slice(0, end);
                buffer = buffer.slice(end + 2);
                const lines = block.split("\n").filter((line) => !line.startsWith(":"));

                if (lines.length === 0) {
                    continue;
                }

                const event = lines.find((line) => line.startsWith("event: "))?.slice(7) ?? "message";
                const data = lines.filter((line) => line.startsWith("data: ")).map((line) => line.slice(6)).join("\n");
                return { event, data };
            }

            const remaining = deadline - Date.now();

            if (remaining <= 0) {
                throw new Error("No event-stream message arrived in time.");
            }

            let timer: ReturnType<typeof setTimeout> | undefined;
            const timedOut = new Promise<never>((_, reject) => {
                timer = setTimeout(() => reject(new Error("No event-stream message arrived in time.")), remaining);
            });

            try {
                const { value, done } = await Promise.race([reader.read(), timedOut]);

                if (done) {
                    throw new Error("The event stream ended.");
                }

                buffer += decoder.decode(value, { stream: true });
            } finally {
                clearTimeout(timer);
            }
        }
    }

    return { next, close: () => controller.abort() };
}

function portIsFree(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const probe = createServer();
        probe.once("error", () => resolve(false));
        probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
    });
}

describe("dashboard server", () => {
    let server: DashboardServer | null = null;
    let port = 0;

    beforeAll(async () => {
        mkdirSync(SANDBOX, { recursive: true });
        rmSync(PROJECT_DIR, { recursive: true, force: true });
        execSync(`${CLI} init ${PROJECT_NAME} --yes --type novel`, { cwd: SANDBOX, encoding: "utf-8", timeout: 60_000 });
        server = await startDashboardServer(PROJECT_DIR, { port: 0, debounceMilliseconds: 100 });
        port = server.port;
    }, 60_000);

    afterAll(async () => {
        await server?.close();
    });

    it("listens on a free port and gives a localhost address", () => {
        expect(port).toBeGreaterThan(0);
        expect(server!.url).toBe(`http://localhost:${port}`);
    });

    it("serves the live page with the snapshot embedded, never cached", async () => {
        const answer = await send(port, "GET", "/?lang=it", { host: `localhost:${port}` });

        expect(answer.status).toBe(200);
        expect(answer.headers["content-type"]).toContain("text/html");
        expect(answer.headers["cache-control"]).toBe("no-store");
        expect(answer.body).toContain("data-live=\"true\"");
        expect(answer.body).toContain("id=\"writekit-snapshot\"");
        expect(answer.body).toContain("Chapter One");
    });

    it("serves the snapshot as JSON", async () => {
        const answer = await send(port, "GET", "/api/snapshot", { host: `127.0.0.1:${port}` });
        const snapshot = JSON.parse(answer.body) as ProjectSnapshot;

        expect(answer.status).toBe(200);
        expect(answer.headers["content-type"]).toContain("application/json");
        expect(snapshot.chapters.map((chapter) => chapter.title)).toEqual(["Chapter One"]);
    });

    it("answers the ping with the version, the project folder and its pid", async () => {
        const answer = await send(port, "GET", "/api/ping", { host: `127.0.0.1:${port}` });
        const ping = JSON.parse(answer.body) as { writekit: string; project: string; pid: number };
        const version = (JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8")) as { version: string }).version;

        expect(ping).toEqual({ writekit: version, project: PROJECT_DIR, pid: process.pid });
    });

    it("refuses a request whose Host is not this server", async () => {
        expect((await send(port, "GET", "/api/ping", { host: `evil.example:${port}` })).status).toBe(403);
        expect((await send(port, "GET", "/", { host: "localhost:1" })).status).toBe(403);
    });

    it("refuses a POST without an Origin or from another origin", async () => {
        const host = `localhost:${port}`;

        expect((await send(port, "POST", "/api/refresh", { host })).status).toBe(403);
        expect((await send(port, "POST", "/api/refresh", { host, origin: "http://evil.example" })).status).toBe(403);
        expect((await send(port, "POST", "/api/build", { host, origin: `http://localhost:${port + 1}` })).status).toBe(403);
    });

    it("refreshes with 204 when the POST comes from the page's own origin", async () => {
        const answer = await send(port, "POST", "/api/refresh", { host: `localhost:${port}`, origin: `http://localhost:${port}` });

        expect(answer.status).toBe(204);
        expect(answer.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("answers 404 for an unknown path and 405 for a wrong method", async () => {
        const host = `localhost:${port}`;

        expect((await send(port, "GET", "/build/book.html", { host })).status).toBe(404);
        expect((await send(port, "DELETE", "/api/snapshot", { host })).status).toBe(405);
        expect((await send(port, "GET", "/api/refresh", { host })).status).toBe(405);
    });

    it("pushes a new snapshot to an event-stream client when a chapter is edited", async () => {
        const stream = await openEventStream(port);

        try {
            const first = await stream.next();
            const initial = JSON.parse(first.data) as ProjectSnapshot;
            expect(initial.chapters[0].title).toBe("Chapter One");

            writeFileSync(CHAPTER, readFileSync(CHAPTER, "utf-8").replace("# Chapter One", "# Chapter One\n\nThe river had no name and nobody asked for one."), "utf-8");

            let words = initial.chapters[0].words;

            while (words === initial.chapters[0].words) {
                const message = await stream.next();
                words = (JSON.parse(message.data) as ProjectSnapshot).chapters[0].words;
            }

            expect(words).toBeGreaterThan(initial.chapters[0].words);
        } finally {
            stream.close();
        }
    }, 20_000);

    it("tells pages to reload when the project's translations change", async () => {
        const stream = await openEventStream(port);

        try {
            await stream.next();
            mkdirSync(join(PROJECT_DIR, "locales"), { recursive: true });
            writeFileSync(join(PROJECT_DIR, "locales", "dashboard.it.json"), "{}\n", "utf-8");

            let message = await stream.next();

            while (message.event !== "reload") {
                message = await stream.next();
            }

            expect(message.event).toBe("reload");
        } finally {
            stream.close();
        }
    }, 20_000);

    it("runs one build at a time and pushes the snapshot when it ends", async () => {
        const stream = await openEventStream(port);
        const post = { host: `localhost:${port}`, origin: `http://127.0.0.1:${port}` };

        try {
            await stream.next();

            expect((await send(port, "POST", "/api/build", post)).status).toBe(202);
            expect((await send(port, "POST", "/api/build", post)).status).toBe(409);

            // The static dashboard is the build's last file and build/ is not watched: the first push after it exists is the one sent when the build process ended.
            const staticDashboard = join(PROJECT_DIR, "build", "dashboard", "index.html");
            let snapshot: ProjectSnapshot;

            do {
                snapshot = JSON.parse((await stream.next(60_000)).data) as ProjectSnapshot;
            } while (!existsSync(staticDashboard));

            expect(snapshot.builds.map((output) => output.format)).toEqual(["html"]);
            expect(readFileSync(staticDashboard, "utf-8")).toContain("data-live=\"false\"");
        } finally {
            stream.close();
        }
    }, 90_000);

    it("keeps the last good snapshot when the project cannot be read", async () => {
        const config = join(PROJECT_DIR, "config.yaml");
        const away = join(PROJECT_DIR, "config.yaml.away");
        const post = { host: `localhost:${port}`, origin: `http://localhost:${port}` };
        renameSync(config, away);

        try {
            expect((await send(port, "POST", "/api/refresh", post)).status).toBe(204);

            const answer = await send(port, "GET", "/api/snapshot", { host: `localhost:${port}` });
            expect(answer.status).toBe(200);
            expect((JSON.parse(answer.body) as ProjectSnapshot).chapters[0].title).toBe("Chapter One");
        } finally {
            renameSync(away, config);
        }
    });

    it("refuses to start for a folder that is not a project", async () => {
        const empty = join(SANDBOX, "test-dashboard-server-empty");
        mkdirSync(empty, { recursive: true });

        try {
            await expect(startDashboardServer(empty, { port: 0 })).rejects.toThrow("config.yaml");
        } finally {
            rmSync(empty, { recursive: true, force: true });
        }
    });

    it("closes, ending the streams and freeing the port", async () => {
        const stream = await openEventStream(port);
        await stream.next();

        await server!.close();
        server = null;

        await expect(stream.next(5_000)).rejects.toThrow();
        expect(await portIsFree(port)).toBe(true);
    });
});
