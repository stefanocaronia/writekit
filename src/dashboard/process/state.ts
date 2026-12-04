import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** What `.writekit/dashboard.json` records about the running dashboard server. */
export interface DashboardState
{
    pid: number;
    port: number;
    url: string;
    startedAt: string;
}

const stateFolder = ".writekit";
const stateFile = "dashboard.json";
const logFile = "dashboard.log";

export function dashboardStatePath(projectDir: string): string
{
    return join(projectDir, stateFolder, stateFile);
}

export function dashboardLogPath(projectDir: string): string
{
    return join(projectDir, stateFolder, logFile);
}

/** The recorded state, or null when there is none or it cannot be read. */
export function readDashboardState(projectDir: string): DashboardState | null
{
    try {
        const state = JSON.parse(readFileSync(dashboardStatePath(projectDir), "utf-8")) as Partial<DashboardState>;

        if (typeof state.pid === "number" && typeof state.port === "number" && typeof state.url === "string" && typeof state.startedAt === "string") {
            return { pid: state.pid, port: state.port, url: state.url, startedAt: state.startedAt };
        }
    } catch {
        // A missing or broken state file means no dashboard is known.
    }

    return null;
}

export function writeDashboardState(projectDir: string, state: DashboardState): void
{
    mkdirSync(join(projectDir, stateFolder), { recursive: true });
    writeFileSync(dashboardStatePath(projectDir), `${JSON.stringify(state, null, 2)}\n`, "utf-8");
}

/** Removes the state file; with `ownerPid`, only when it still belongs to that process. Synchronous, so it can run while the process exits. */
export function removeDashboardState(projectDir: string, ownerPid?: number): void
{
    if (ownerPid !== undefined && readDashboardState(projectDir)?.pid !== ownerPid) {
        return;
    }

    rmSync(dashboardStatePath(projectDir), { force: true });
}
