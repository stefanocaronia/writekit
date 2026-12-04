import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

/** This package's own CLI, so the build is exactly the `wk build` the user would type. */
const cliPath = fileURLToPath(new URL("../../cli.js", import.meta.url));

/** Runs `wk build` for a project as a child process, one at a time. */
export class BuildRunner
{
    private running = false;

    constructor(private readonly projectDir: string, private readonly onFinished: () => Promise<void> | void)
    {
    }

    /** Starts a build and returns true, or returns false when one is already running. */
    start(): boolean
    {
        if (this.running) {
            return false;
        }

        this.running = true;
        const output: Buffer[] = [];
        const child = spawn(process.execPath, [cliPath, "build"], {
            cwd: this.projectDir,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"],
        });

        child.stdout.on("data", (chunk: Buffer) => output.push(chunk));
        child.stderr.on("data", (chunk: Buffer) => output.push(chunk));
        child.on("error", (error) => this.finish(`Dashboard: wk build could not start. ${error.message}`));
        child.on("close", (code) => {
            this.finish(code === 0 ? null : `Dashboard: wk build failed with exit code ${code}.\n${Buffer.concat(output).toString("utf-8")}`);
        });

        return true;
    }

    private finish(failure: string | null): void
    {
        if (!this.running) {
            return;
        }

        this.running = false;

        if (failure) {
            console.error(failure);
        }

        void Promise.resolve(this.onFinished()).catch((error: unknown) => {
            console.error(`Dashboard: ${error instanceof Error ? error.message : String(error)}`);
        });
    }
}
