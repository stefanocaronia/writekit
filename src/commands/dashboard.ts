import { Command } from "commander";
import { assertProject } from "../support/fs-utils.js";
import {
    DashboardStartError,
    findRunningDashboard,
    openBrowser,
    readDashboardState,
    runDashboardInForeground,
    startDashboardInBackground,
    stopDashboard,
} from "../dashboard/process/index.js";

interface DashboardOptions
{
    port?: string;
    open: boolean;
    foreground?: boolean;
    stop?: boolean;
}

const defaultPort = 4173;
const stopHint = "Stop it with: wk dashboard --stop";

export const dashboardCommand = new Command("dashboard")
    .description("Open the project dashboard in the browser (read-only; runs in the background and returns at once)")
    .option("--port <number>", `first port to try (default: the last one used, else ${defaultPort})`)
    .option("--no-open", "do not open the browser, only print the address")
    .option("--foreground", "run the server in this terminal until Ctrl+C")
    .option("--stop", "stop the dashboard running for this project")
    .action(async (options: DashboardOptions) => {
        const projectDir = process.cwd();
        await assertProject(projectDir);

        if (options.stop) {
            console.log(await stopDashboard(projectDir) ? "Dashboard stopped." : "The dashboard is not running.");
            return;
        }

        const requestedPort = parsePort(options.port);

        if (options.foreground) {
            await runInForeground(projectDir, requestedPort ?? defaultPort, options.open);
            return;
        }

        await runInBackground(projectDir, requestedPort, options.open);
    });

async function runInForeground(projectDir: string, port: number, open: boolean): Promise<void>
{
    let server;

    try {
        server = await runDashboardInForeground(projectDir, port);
    } catch (error) {
        console.error(`The dashboard could not start: ${error instanceof Error ? error.message : String(error)}`);
        process.exit(1);
    }

    console.log(`Dashboard: ${server.url}`);
    console.log("Press Ctrl+C to stop.");

    if (open) {
        openBrowser(server.url);
    }
}

async function runInBackground(projectDir: string, requestedPort: number | undefined, open: boolean): Promise<void>
{
    const running = await findRunningDashboard(projectDir);

    if (running) {
        report(running.url, `It is already running. ${stopHint}`, open);
        return;
    }

    const port = requestedPort ?? readDashboardState(projectDir)?.port ?? defaultPort;

    try {
        const state = await startDashboardInBackground(projectDir, port);
        report(state.url, `It keeps running in the background. ${stopHint}`, open);
    } catch (error) {
        if (!(error instanceof DashboardStartError)) {
            throw error;
        }

        console.error(error.message);

        if (error.logTail) {
            console.error(error.logTail);
        }

        process.exit(1);
    }
}

function report(url: string, note: string, open: boolean): void
{
    console.log(`Dashboard: ${url}`);
    console.log(note);

    if (open) {
        openBrowser(url);
    }
}

function parsePort(value: string | undefined): number | undefined
{
    if (value === undefined) {
        return undefined;
    }

    const port = Number(value);

    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        console.error(`Invalid port "${value}": use a whole number from 0 to 65535, e.g. --port ${defaultPort}.`);
        process.exit(1);
    }

    return port;
}
