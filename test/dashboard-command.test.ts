import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFile, execSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { get } from "node:http";
import { createServer } from "node:net";
import { join } from "node:path";
import { promisify } from "node:util";

const ROOT = process.cwd();
const CLI_PATH = join(ROOT, "dist", "cli.js");
const SANDBOX = join(ROOT, "sandbox");
const PROJECT_NAME = "test-dashboard-command";
const PROJECT_DIR = join(SANDBOX, PROJECT_NAME);
const STATE_FILE = join(PROJECT_DIR, ".writekit", "dashboard.json");

const execFileAsync = promisify(execFile);

interface State {
    pid: number;
    port: number;
    url: string;
    startedAt: string;
}

interface Ping {
    writekit: string;
    project: string;
    pid: number;
}

function wk(...args: string[]): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync(process.execPath, [CLI_PATH, ...args], { cwd: PROJECT_DIR, encoding: "utf-8", timeout: 30_000 });
}

function readState(): State | null {
    return existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf-8")) as State : null;
}

function ping(port: number): Promise<Ping | null> {
    return new Promise((resolve) => {
        const request = get({ host: "127.0.0.1", port, path: "/api/ping", agent: false, timeout: 2_000 }, (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => resolve(response.statusCode === 200 ? JSON.parse(Buffer.concat(chunks).toString("utf-8")) as Ping : null));
        });
        request.on("timeout", () => request.destroy());
        request.on("error", () => resolve(null));
    });
}

/** A port that is free now, chosen by the system: never the default 4173, which a real dashboard may hold. */
function freePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const probe = createServer();
        probe.once("error", reject);
        probe.listen(0, "127.0.0.1", () => {
            const address = probe.address();
            const port = typeof address === "object" && address !== null ? address.port : 0;
            probe.close(() => resolve(port));
        });
    });
}

function portIsFree(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const probe = createServer();
        probe.once("error", () => resolve(false));
        probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
    });
}

async function waitFor<T>(probe: () => Promise<T | null | false> | T | null | false, timeout = 15_000): Promise<T> {
    const deadline = Date.now() + timeout;

    while (Date.now() < deadline) {
        const value = await probe();

        if (value) {
            return value;
        }

        await new Promise((resolve) => setTimeout(resolve, 100));
    }

    throw new Error(`Condition not met within ${timeout} ms.`);
}

function exited(child: ChildProcess): Promise<void> {
    return child.exitCode !== null || child.signalCode !== null ? Promise.resolve() : new Promise((resolve) => child.once("exit", () => resolve()));
}

describe.sequential("wk dashboard", () => {
    const children: ChildProcess[] = [];
    let port = 0;

    beforeAll(async () => {
        mkdirSync(SANDBOX, { recursive: true });
        rmSync(PROJECT_DIR, { recursive: true, force: true });
        execSync(`node ${CLI_PATH} init ${PROJECT_NAME} --yes --type novel`, { cwd: SANDBOX, encoding: "utf-8", timeout: 60_000 });
        port = await freePort();
    }, 60_000);

    // Whatever happened, no dashboard process of this suite outlives it.
    afterAll(async () => {
        for (const child of children) {
            if (child.exitCode === null && child.signalCode === null) {
                child.kill();
                await exited(child);
            }
        }

        const state = readState();

        if (state && (await ping(state.port))?.pid === state.pid) {
            process.kill(state.pid);
            await waitFor(async () => (await ping(state.port)) === null, 10_000);
        }

        rmSync(PROJECT_DIR, { recursive: true, force: true });
    }, 30_000);

    it("--foreground writes the state file and answers the ping", async () => {
        const output: string[] = [];
        const child = spawn(process.execPath, [CLI_PATH, "dashboard", "--foreground", "--no-open", "--port", String(port)], { cwd: PROJECT_DIR, windowsHide: true });
        children.push(child);
        child.stdout!.on("data", (chunk: Buffer) => output.push(chunk.toString("utf-8")));

        const state = await waitFor(() => readState());
        const answer = await waitFor(() => ping(state.port));

        expect(state.pid).toBe(child.pid);
        expect(state.port).toBe(port);
        expect(state.url).toBe(`http://localhost:${port}`);
        expect(answer.project).toBe(PROJECT_DIR);
        expect(answer.pid).toBe(child.pid);
        await waitFor(() => output.join("").includes("Press Ctrl+C to stop."));
        expect(output.join("")).toContain(`Dashboard: http://localhost:${port}\n`);
    }, 30_000);

    it("a second plain wk dashboard reuses the running server", async () => {
        const { stdout } = await wk("dashboard", "--no-open");

        expect(stdout).toContain(`Dashboard: http://localhost:${port}\n`);
        expect(stdout).toContain("already running");
        expect(readState()?.pid).toBe(children[0].pid);
        expect((await ping(port))?.pid).toBe(children[0].pid);
    }, 30_000);

    it("--stop ends it and removes the state file", async () => {
        const { stdout } = await wk("dashboard", "--stop");

        expect(stdout.trim()).toBe("Dashboard stopped.");
        await exited(children[0]);
        expect(existsSync(STATE_FILE)).toBe(false);
        expect(await portIsFree(port)).toBe(true);
    }, 30_000);

    it("--stop with nothing running says so", async () => {
        const { stdout } = await wk("dashboard", "--stop");

        expect(stdout.trim()).toBe("The dashboard is not running.");
    }, 30_000);

    it("plain wk dashboard starts a server in the background and returns", async () => {
        const backgroundPort = await freePort();
        const { stdout } = await wk("dashboard", "--no-open", "--port", String(backgroundPort));

        expect(stdout).toContain(`Dashboard: http://localhost:${backgroundPort}\n`);
        expect(stdout).toContain("It keeps running in the background. Stop it with: wk dashboard --stop");

        const state = readState();
        expect(state?.port).toBe(backgroundPort);
        expect((await ping(backgroundPort))?.pid).toBe(state?.pid);
        expect(readFileSync(join(PROJECT_DIR, ".writekit", "dashboard.log"), "utf-8")).toContain(`Dashboard: http://localhost:${backgroundPort}`);

        expect((await wk("dashboard", "--stop")).stdout.trim()).toBe("Dashboard stopped.");
        expect(existsSync(STATE_FILE)).toBe(false);
        expect(await portIsFree(backgroundPort)).toBe(true);
    }, 60_000);

    it("ignores a stale state file and never stops a process it does not own", async () => {
        mkdirSync(join(PROJECT_DIR, ".writekit"), { recursive: true });
        const stale = { pid: process.pid, port: await freePort(), url: "http://localhost:1", startedAt: new Date().toISOString() };
        writeFileSync(STATE_FILE, JSON.stringify(stale), "utf-8");

        expect((await wk("dashboard", "--stop")).stdout.trim()).toBe("The dashboard is not running.");
        expect(existsSync(STATE_FILE)).toBe(false);
    }, 30_000);
});
