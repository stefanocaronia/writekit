import { spawn } from "node:child_process";

/** Opens `url` in the default browser, detached; any failure is ignored, since the address is always printed too. */
export function openBrowser(url: string): void
{
    const [command, args] = browserCommand(url);

    try {
        const child = spawn(command, args, {
            detached: true,
            stdio: "ignore",
            windowsHide: true,
            // `start ""` needs its empty title passed as written: Node would escape the quotes.
            windowsVerbatimArguments: process.platform === "win32",
        });

        child.on("error", () => {});
        child.unref();
    } catch {
        // No browser opener on this system.
    }
}

function browserCommand(url: string): [string, string[]]
{
    if (process.platform === "win32") {
        return ["cmd", ["/c", "start", "\"\"", url]];
    }

    if (process.platform === "darwin") {
        return ["open", [url]];
    }

    return ["xdg-open", [url]];
}
