import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { pingDashboard, servesProject } from "./ping.js";
import { dashboardLogPath, readDashboardState, type DashboardState } from "./state.js";

/** Thrown when the background server does not answer in time; `logTail` holds the last lines it wrote. */
export class DashboardStartError extends Error
{
    constructor(message: string, readonly logTail: string)
    {
        super(message);
    }
}

const cliPath = fileURLToPath(new URL("../../cli.js", import.meta.url));
const startTimeoutMilliseconds = 15_000;
const pollMilliseconds = 200;
const logTailLines = 20;

/** The state of the dashboard already serving this project, or null when none answers. */
export async function findRunningDashboard(projectDir: string): Promise<DashboardState | null>
{
    const state = readDashboardState(projectDir);

    if (!state) {
        return null;
    }

    return servesProject(await pingDashboard(state.port), projectDir) ? state : null;
}

/**
 * Starts `wk dashboard --foreground` as a detached process that outlives this one, its output appended to `.writekit/dashboard.log`,
 * and waits until it answers. Throws a `DashboardStartError` when it does not within 15 seconds.
 */
export async function startDashboardInBackground(projectDir: string, port: number): Promise<DashboardState>
{
    const logPath = dashboardLogPath(projectDir);
    mkdirSync(dirname(logPath), { recursive: true });
    const log = openSync(logPath, "a");
    let exited = false;

    try {
        const child = spawn(process.execPath, [cliPath, "dashboard", "--foreground", "--no-open", "--port", String(port)], {
            cwd: projectDir,
            detached: true,
            windowsHide: true,
            stdio: ["ignore", log, log],
        });

        child.on("error", () => {
            exited = true;
        });
        child.on("exit", () => {
            exited = true;
        });
        child.unref();

        const state = await waitForServer(projectDir, child.pid, () => exited);

        if (state) {
            return state;
        }

        // A server that missed its deadline is not left half-started in the background.
        if (!exited) {
            child.kill();
        }
    } finally {
        closeSync(log);
    }

    throw new DashboardStartError(`The dashboard did not start within ${startTimeoutMilliseconds / 1000} seconds. Its log is ${logPath}.`, readLogTail(logPath));
}

/** The state the child wrote once its server answers for this project, or null when it exits or the time runs out. */
async function waitForServer(projectDir: string, childPid: number | undefined, hasExited: () => boolean): Promise<DashboardState | null>
{
    const deadline = Date.now() + startTimeoutMilliseconds;

    while (Date.now() < deadline && !hasExited()) {
        const state = readDashboardState(projectDir);

        if (state && state.pid === childPid && servesProject(await pingDashboard(state.port), projectDir)) {
            return state;
        }

        await new Promise((resolveWait) => setTimeout(resolveWait, pollMilliseconds));
    }

    return null;
}

function readLogTail(logPath: string): string
{
    try {
        return readFileSync(logPath, "utf-8").trimEnd().split(/\r?\n/).slice(-logTailLines).join("\n");
    } catch {
        return "";
    }
}
