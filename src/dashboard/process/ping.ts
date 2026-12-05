import { get } from "node:http";
import { resolve } from "node:path";
import type { DashboardPing } from "../server/index.js";

const pingTimeoutMilliseconds = 2_000;

/**
 * What the dashboard listening on `port` says about itself, or null when nothing answers like a dashboard.
 * Asks 127.0.0.1 directly: `localhost` may resolve to ::1 first, where the server does not listen.
 */
export function pingDashboard(port: number): Promise<DashboardPing | null>
{
    return new Promise((resolvePing) => {
        const request = get({ host: "127.0.0.1", port, path: "/api/ping", agent: false, timeout: pingTimeoutMilliseconds }, (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => resolvePing(response.statusCode === 200 ? parsePing(Buffer.concat(chunks).toString("utf-8")) : null));
            response.on("error", () => resolvePing(null));
        });

        request.on("timeout", () => request.destroy());
        request.on("error", () => resolvePing(null));
    });
}

/** True when the dashboard answering `ping` serves the project in `projectDir`. */
export function servesProject(ping: DashboardPing | null, projectDir: string): ping is DashboardPing
{
    return ping !== null && sameDirectory(ping.project, projectDir);
}

function parsePing(body: string): DashboardPing | null
{
    try {
        const ping = JSON.parse(body) as Partial<DashboardPing>;

        if (typeof ping.writekit === "string" && typeof ping.project === "string" && typeof ping.pid === "number") {
            return { writekit: ping.writekit, project: ping.project, pid: ping.pid };
        }
    } catch {
        // Not a dashboard.
    }

    return null;
}

/** Windows paths compare without regard to case: `f:\book` and `F:\Book` are the same folder. */
function sameDirectory(first: string, second: string): boolean
{
    const normalize = (path: string) => process.platform === "win32" ? resolve(path).toLowerCase() : resolve(path);
    return normalize(first) === normalize(second);
}
