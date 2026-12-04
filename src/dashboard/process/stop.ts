import { pingDashboard, servesProject } from "./ping.js";
import { readDashboardState, removeDashboardState } from "./state.js";

const stopTimeoutMilliseconds = 5_000;
const pollMilliseconds = 100;

/**
 * Stops the dashboard serving this project and removes its state file; false when none is running.
 * Only a process whose ping matches both this project and the recorded pid is ever terminated.
 */
export async function stopDashboard(projectDir: string): Promise<boolean>
{
    const state = readDashboardState(projectDir);

    if (!state) {
        return false;
    }

    const ping = await pingDashboard(state.port);

    if (!servesProject(ping, projectDir) || ping.pid !== state.pid) {
        removeDashboardState(projectDir, state.pid);
        return false;
    }

    try {
        process.kill(state.pid, "SIGTERM");
    } catch {
        // It ended on its own meanwhile.
    }

    await waitUntilSilent(state.port);
    removeDashboardState(projectDir, state.pid);
    return true;
}

/** Waits until nothing answers on `port`, so the port is free when this returns. */
async function waitUntilSilent(port: number): Promise<void>
{
    const deadline = Date.now() + stopTimeoutMilliseconds;

    while (Date.now() < deadline && (await pingDashboard(port)) !== null) {
        await new Promise((resolveWait) => setTimeout(resolveWait, pollMilliseconds));
    }
}
