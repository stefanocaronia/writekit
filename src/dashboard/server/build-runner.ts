import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/** This package's own CLI, so the build is exactly the `wk build` the user would type. */
const cliPath = fileURLToPath(new URL("../../cli.js", import.meta.url));

/** How much of the build's output a status carries: the end, where the errors are. */
const outputLimit = 4_000;

/** Colour and other terminal escape sequences, which mean nothing outside a terminal. */
const ansiSequence = /\x1b\[[0-?]*[ -/]*[@-~]/g;

/** What the dashboard knows about the last build it ran, published as the `build` event. */
export interface BuildStatus
{
    state: "running" | "succeeded" | "failed";
    startedAt: string;
    finishedAt?: string;
    exitCode?: number;
    /** The last 4,000 characters of the build's combined output, without colour codes. */
    output?: string;
}

/** Runs `wk build` for a project as a child process, one at a time, and reports each change of its status. */
export class BuildRunner
{
    private running = false;

    constructor(
        private readonly projectDir: string,
        private readonly onFinished: () => Promise<void> | void,
        private readonly onStatus: (status: BuildStatus) => void = () => {},
        private readonly now: () => Date = () => new Date(),
    )
    {
    }

    /** Starts a build and returns true, or returns false when one is already running. */
    start(): boolean
    {
        if (this.running) {
            return false;
        }

        this.running = true;
        const startedAt = this.now().toISOString();
        const output: Buffer[] = [];
        const child = spawn(process.execPath, [cliPath, "build"], {
            cwd: this.projectDir,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"],
        });

        this.onStatus({ state: "running", startedAt });
        child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
        child.stderr.on("data", (chunk: Buffer) => output.push(chunk));
        child.on("error", (error) => {
            const message = `wk build could not start. ${error.message}`;
            void this.finish({ state: "failed", startedAt, output: message }, `Dashboard: ${message}`);
        });
        child.on("close", (code) => {
            const text = Buffer.concat(output).toString("utf-8");
            const status: BuildStatus = { state: code === 0 ? "succeeded" : "failed", startedAt, output: lastOutput(text) };

            if (code !== null) {
                status.exitCode = code;
            }

            void this.finish(status, code === 0 ? null : `Dashboard: wk build failed with exit code ${code}.\n${text}`);
        });

        return true;
    }

    /** Refreshes the project first, so a page that hears the build ended already has the new outputs. */
    private async finish(status: BuildStatus, failure: string | null): Promise<void>
    {
        if (!this.running) {
            return;
        }

        this.running = false;

        if (failure) {
            console.error(failure);
        }

        try {
            await this.onFinished();
        } catch (error) {
            console.error(`Dashboard: ${error instanceof Error ? error.message : String(error)}`);
        }

        this.onStatus({ ...status, finishedAt: this.now().toISOString() });
    }
}

/** The end of the output, colour codes removed. */
function lastOutput(text: string): string
{
    return text.replace(ansiSequence, "").slice(-outputLimit);
}
