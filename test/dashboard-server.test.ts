import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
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
const BOOK_POLICY = "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:";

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
async function openEventStream(port: number): Promise<{
    next: (timeout?: number) => Promise<{ event: string; data: string }>;
    nextOf: (event: string, timeout?: number) => Promise<{ event: string; data: string }>;
    close: () => void;
}> {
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

    /** The next message of this event, skipping the others (the snapshot is the unnamed `message`; `preview` comes after it). */
    async function nextOf(event: string, timeout = 10_000): Promise<{ event: string; data: string }> {
        const deadline = Date.now() + timeout;
        let message = await next(timeout);

        while (message.event !== event) {
            message = await next(Math.max(1, deadline - Date.now()));
        }

        return message;
    }

    return { next, nextOf, close: () => controller.abort() };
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
                const message = await stream.nextOf("message");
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

    it("serves the book's preview, sandboxed and never cached, with the chapters' anchors", async () => {
        const buildDir = join(PROJECT_DIR, "build");
        const buildFiles = () => existsSync(buildDir) ? readdirSync(buildDir).sort() : [];
        const before = buildFiles();
        const answer = await send(port, "GET", "/preview/book.html", { host: `localhost:${port}` });

        expect(answer.status).toBe(200);
        expect(answer.headers["content-type"]).toBe("text/html; charset=utf-8");
        expect(answer.headers["cache-control"]).toBe("no-store");
        expect(answer.headers["content-security-policy"]).toBe(BOOK_POLICY);
        expect(answer.body).toContain("Chapter One");
        expect(answer.body).toContain("id=\"chapter-1\"");
        // Rendered in memory: nothing written into build/.
        expect(buildFiles()).toEqual(before);
        expect((await send(port, "GET", "/preview/book.html", { host: `evil.example:${port}` })).status).toBe(403);
    });

    it("tells event-stream clients the preview's version and a higher one when a chapter changes, and serves the new text", async () => {
        const stream = await openEventStream(port);

        try {
            expect((await stream.next()).event).toBe("message");
            const first = await stream.next();
            expect(first.event).toBe("preview");
            const initialVersion = (JSON.parse(first.data) as { version: number }).version;

            writeFileSync(CHAPTER, readFileSync(CHAPTER, "utf-8").replace("# Chapter One", "# Chapter One\n\nThe lantern swung over the empty quay."), "utf-8");

            let version = initialVersion;

            while (version <= initialVersion) {
                const message = await stream.next();

                if (message.event === "preview") {
                    version = (JSON.parse(message.data) as { version: number }).version;
                }
            }

            expect(version).toBeGreaterThan(initialVersion);
            expect((await send(port, "GET", "/preview/book.html", { host: `localhost:${port}` })).body).toContain("The lantern swung over the empty quay.");
        } finally {
            stream.close();
        }
    }, 20_000);

    it("sends a new client no build status before any build ran", async () => {
        const stream = await openEventStream(port);

        try {
            expect((await stream.next()).event).toBe("message");
            await expect(stream.nextOf("build", 1_500)).rejects.toThrow("in time");
        } finally {
            stream.close();
        }
    });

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
                snapshot = JSON.parse((await stream.nextOf("message", 60_000)).data) as ProjectSnapshot;
            } while (!existsSync(staticDashboard));

            expect(snapshot.builds.map((output) => output.format)).toEqual(["html"]);
            expect(readFileSync(staticDashboard, "utf-8")).toContain("data-live=\"false\"");
        } finally {
            stream.close();
        }
    }, 90_000);

    it("publishes the build's status around POST /api/build and gives a new client the last one after the snapshot", async () => {
        const stream = await openEventStream(port);
        const post = { host: `localhost:${port}`, origin: `http://localhost:${port}` };

        try {
            expect((await stream.next()).event).toBe("message");
            const previous = JSON.parse((await stream.nextOf("build")).data) as Record<string, unknown>;
            expect(previous).toMatchObject({ state: "succeeded", exitCode: 0 });

            expect((await send(port, "POST", "/api/build", post)).status).toBe(202);
            const running = JSON.parse((await stream.nextOf("build")).data) as Record<string, unknown>;
            expect(running).toEqual({ state: "running", startedAt: expect.any(String) });

            const finished = JSON.parse((await stream.nextOf("build", 60_000)).data) as { state: string; startedAt: string; finishedAt: string; exitCode: number; output: string };
            expect(finished).toMatchObject({ state: "succeeded", startedAt: running.startedAt, exitCode: 0 });
            expect(Date.parse(finished.finishedAt)).toBeGreaterThanOrEqual(Date.parse(finished.startedAt));
            expect(finished.output).toContain("Done!");
            expect(finished.output).not.toContain("\x1b");
            expect(finished.output.length).toBeLessThanOrEqual(4_000);
        } finally {
            stream.close();
        }
    }, 90_000);

    it("serves the cover image the snapshot names, and 404 without one", async () => {
        const host = { host: `localhost:${port}` };
        const post = { host: `localhost:${port}`, origin: `http://localhost:${port}` };
        const config = join(PROJECT_DIR, "config.yaml");
        const original = readFileSync(config, "utf-8");
        const png = join(PROJECT_DIR, "assets", "cover.png");
        const svg = join(PROJECT_DIR, "assets", "front.svg");

        expect((await send(port, "GET", "/files/cover", host)).status).toBe(404);

        try {
            mkdirSync(join(PROJECT_DIR, "assets"), { recursive: true });
            writeFileSync(png, "png bytes", "utf-8");
            expect((await send(port, "POST", "/api/refresh", post)).status).toBe(204);

            const image = await send(port, "GET", "/files/cover", host);
            expect(image.status).toBe(200);
            expect(image.headers["content-type"]).toBe("image/png");
            expect(image.headers["cache-control"]).toBe("no-store");
            expect(image.headers["x-content-type-options"]).toBe("nosniff");
            expect(image.headers["content-security-policy"]).toBeUndefined();
            expect(image.body).toBe("png bytes");
            expect((await send(port, "GET", "/files/cover?path=config.yaml", host)).body).toBe("png bytes");

            writeFileSync(svg, "<svg xmlns=\"http://www.w3.org/2000/svg\"/>", "utf-8");
            writeFileSync(config, original.replace(/^cover:.*$/m, "cover: assets/front.svg"), "utf-8");
            expect((await send(port, "POST", "/api/refresh", post)).status).toBe(204);

            const drawing = await send(port, "GET", "/files/cover", host);
            expect(drawing.status).toBe(200);
            expect(drawing.headers["content-type"]).toBe("image/svg+xml");
            expect(drawing.headers["content-security-policy"]).toBe("sandbox; default-src 'none'; style-src 'unsafe-inline'");

            writeFileSync(config, original.replace(/^cover:.*$/m, "cover: config.yaml"), "utf-8");
            expect((await send(port, "POST", "/api/refresh", post)).status).toBe(204);
            expect((await send(port, "GET", "/files/cover", host)).status).toBe(404);
        } finally {
            writeFileSync(config, original, "utf-8");
            rmSync(png, { force: true });
            rmSync(svg, { force: true });
            await send(port, "POST", "/api/refresh", post);
        }

        expect((await send(port, "GET", "/files/cover", host)).status).toBe(404);
    });

    it("serves a build output by its listed name, with its type, and nothing else from build/", async () => {
        const host = { host: `localhost:${port}` };
        const buildDir = join(PROJECT_DIR, "build");
        const book = readdirSync(buildDir).find((file) => file.endsWith(".html"))!;
        const html = await send(port, "GET", `/files/build/${encodeURIComponent(book)}`, host);

        expect(html.status).toBe(200);
        expect(html.headers["content-type"]).toBe("text/html; charset=utf-8");
        expect(html.headers["cache-control"]).toBe("no-store");
        expect(html.headers["x-content-type-options"]).toBe("nosniff");
        expect(html.headers["content-security-policy"]).toBe(BOOK_POLICY);
        expect(html.headers["content-disposition"]).toBe("inline");
        expect(html.body).toBe(readFileSync(join(buildDir, book), "utf-8"));

        writeFileSync(join(buildDir, "sample.epub"), "not really an epub", "utf-8");
        const epub = await send(port, "GET", "/files/build/sample.epub", host);

        expect(epub.status).toBe(200);
        expect(epub.headers["content-type"]).toBe("application/epub+zip");
        expect(epub.headers["content-disposition"]).toBe("attachment; filename=\"sample.epub\"; filename*=UTF-8''sample.epub");
        expect(epub.body).toBe("not really an epub");

        // Files that exist in build/ but are not outputs, names with .. and encoded slashes, names that are not listed.
        expect(existsSync(join(buildDir, "reports", "status.md"))).toBe(true);
        expect(existsSync(join(buildDir, "dashboard", "index.html"))).toBe(true);
        for (const path of [
            "/files/build/missing.html",
            "/files/build/",
            "/files/build/reports/status.md",
            "/files/build/reports%2Fstatus.md",
            "/files/build/dashboard%2Findex.html",
            "/files/build/..%2Fconfig.yaml",
            "/files/build/%2e%2e%2fconfig.yaml",
            "/files/build/../config.yaml",
            `/files/build/..%2Fbuild%2F${encodeURIComponent(book)}`,
            "/files/build/%E0%A4%A",
        ]) {
            expect((await send(port, "GET", path, host)).status, path).toBe(404);
        }
    });

    it("explains in the preview why the book cannot be rendered", async () => {
        const config = join(PROJECT_DIR, "config.yaml");
        const original = readFileSync(config, "utf-8");
        writeFileSync(config, "title: [unclosed\n", "utf-8");

        try {
            let answer = await send(port, "GET", "/preview/book.html", { host: `localhost:${port}` });
            const deadline = Date.now() + 10_000;

            // The watcher marks the cached book stale a moment after the change.
            while (!answer.body.includes("cannot be shown") && Date.now() < deadline) {
                await new Promise((resolveWait) => setTimeout(resolveWait, 100));
                answer = await send(port, "GET", "/preview/book.html", { host: `localhost:${port}` });
            }

            expect(answer.status).toBe(200);
            expect(answer.headers["content-security-policy"]).toBe(BOOK_POLICY);
            expect(answer.body).toContain("The book cannot be shown right now");
            expect(answer.body).not.toContain("<script");
        } finally {
            writeFileSync(config, original, "utf-8");
        }
    }, 20_000);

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
        // The last named events follow the snapshot: the preview's version, then the build's status.
        await stream.nextOf("build");

        await server!.close();
        server = null;

        await expect(stream.next(5_000)).rejects.toThrow();
        expect(await portIsFree(port)).toBe(true);
    });
});

describe("dashboard server with a translation", () => {
    const projectName = "test-dashboard-server-translated";
    const projectDir = join(SANDBOX, projectName);
    let server: DashboardServer | null = null;
    let translationDir = "";

    beforeAll(async () => {
        mkdirSync(SANDBOX, { recursive: true });
        rmSync(projectDir, { recursive: true, force: true });
        execSync(`${CLI} init ${projectName} --yes --type novel`, { cwd: SANDBOX, encoding: "utf-8", timeout: 60_000 });
        // The new project takes the system's language: translate into another one.
        const language = /^language:\s*(\S+)/m.exec(readFileSync(join(projectDir, "config.yaml"), "utf-8"))?.[1];
        const target = language === "en" ? "it" : "en";
        execSync(`${CLI} translate init --to ${target}`, { cwd: projectDir, encoding: "utf-8", timeout: 60_000 });
        translationDir = join(projectDir, "translations", target);
        server = await startDashboardServer(projectDir, { port: 0, debounceMilliseconds: 100 });
    }, 120_000);

    afterAll(async () => {
        await server?.close();
        rmSync(projectDir, { recursive: true, force: true });
    });

    /** The snapshots pushed until `done` holds for one; fails if the book's preview is marked stale meanwhile. */
    async function untilSnapshot(stream: Awaited<ReturnType<typeof openEventStream>>, done: (snapshot: ProjectSnapshot) => boolean): Promise<ProjectSnapshot> {
        while (true) {
            const message = await stream.next();

            expect(message.event).not.toBe("preview");

            if (message.event === "message") {
                const snapshot = JSON.parse(message.data) as ProjectSnapshot;

                if (done(snapshot)) {
                    return snapshot;
                }
            }
        }
    }

    it("pushes a new snapshot when a translated chapter changes, without making the preview stale", async () => {
        const stream = await openEventStream(server!.port);

        try {
            const initial = JSON.parse((await stream.next()).data) as ProjectSnapshot;
            expect((await stream.next()).event).toBe("preview");
            expect(initial.translations[0].files.translated).toBe(0);

            const chapter = join(translationDir, "manuscript", "01-chapter-one.md");
            writeFileSync(chapter, `${readFileSync(chapter, "utf-8")}\nThe first translated line.\n`, "utf-8");

            const snapshot = await untilSnapshot(stream, (next) => next.translations[0].files.translated === 1);
            expect(snapshot.translations[0].items[0].status).toBe("translated");
        } finally {
            stream.close();
        }
    }, 20_000);

    it("pushes a new snapshot when the glossary changes, without making the preview stale", async () => {
        const stream = await openEventStream(server!.port);

        try {
            const initial = JSON.parse((await stream.next()).data) as ProjectSnapshot;
            expect((await stream.next()).event).toBe("preview");
            const glossary = initial.translations[0].glossary!;
            expect(glossary.total).toBeGreaterThan(0);
            expect(glossary.translated).toBe(0);

            const file = join(translationDir, "translation-glossary.yaml");
            writeFileSync(file, readFileSync(file, "utf-8").replace("translation: \"\"", "translation: \"Translated\""), "utf-8");

            const snapshot = await untilSnapshot(stream, (next) => next.translations[0].glossary?.translated === 1);
            expect(snapshot.translations[0].glossary!.total).toBe(glossary.total);
        } finally {
            stream.close();
        }
    }, 20_000);
});
