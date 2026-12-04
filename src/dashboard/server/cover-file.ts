import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";

/** An SVG is a document: in the dashboard's origin it must never run script or load anything. */
const svgSecurityPolicy = "sandbox; default-src 'none'; style-src 'unsafe-inline'";

const imageTypes: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
};

/**
 * Streams the cover image the snapshot names (`book.cover`, project-relative), only a common image type.
 * The path comes from the snapshot, never from the request. Returns false, writing nothing, when there is no such image.
 */
export async function sendCoverFile(projectDir: string, cover: string | null | undefined, response: ServerResponse): Promise<boolean>
{
    const extension = cover ? extname(cover).toLowerCase() : "";
    const contentType = imageTypes[extension];

    if (!cover || !contentType) {
        return false;
    }

    const file = join(projectDir, ...cover.split("/"));
    let size: number;

    try {
        const details = await stat(file);

        if (!details.isFile()) {
            return false;
        }

        size = details.size;
    } catch {
        return false;
    }

    response.statusCode = 200;
    response.setHeader("Content-Type", contentType);
    response.setHeader("Content-Length", size);
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");

    if (extension === ".svg") {
        response.setHeader("Content-Security-Policy", svgSecurityPolicy);
    }

    await pipeline(createReadStream(file), response);
    return true;
}
