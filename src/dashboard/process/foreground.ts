import { startDashboardServer, type DashboardServer } from "../server/index.js";
import { removeDashboardState, writeDashboardState } from "./state.js";

const forcedExitMilliseconds = 3_000;

/**
 * Runs the dashboard server in this process and records it in `.writekit/dashboard.json`.
 * On SIGINT, SIGTERM or SIGHUP the server closes and the process exits; the state file goes with it.
 */
export async function runDashboardInForeground(projectDir: string, port: number): Promise<DashboardServer>
{
    const server = await startDashboardServer(projectDir, { port });

    writeDashboardState(projectDir, { pid: process.pid, port: server.port, url: server.url, startedAt: new Date().toISOString() });
    process.on("exit", () => removeDashboardState(projectDir, process.pid));

    const stop = () => {
        setTimeout(() => process.exit(0), forcedExitMilliseconds).unref();
        void server.close().finally(() => process.exit(0));
    };

    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    process.once("SIGHUP", stop);

    return server;
}
