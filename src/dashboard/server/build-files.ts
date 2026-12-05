import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { loadBuildOutputs } from "../../snapshot/index.js";

interface FileType
{
    contentType: string;
    inline: boolean;
}

const buildFolderPrefix = "build/";

const fileTypes: Record<string, FileType> = {
    html: { contentType: "text/html; charset=utf-8", inline: true },
    pdf: { contentType: "application/pdf", inline: true },
    epub: { contentType: "application/epub+zip", inline: false },
    docx: { contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", inline: false },
    md: { contentType: "text/markdown; charset=utf-8", inline: false },
};

/**
 * Streams the build output called `name`, only when it is one of the outputs `loadBuildOutputs` lists now.
 * The name is looked up in that list, never joined into a path. Returns false, writing nothing, for any other name.
 */
export async function sendBuildFile(projectDir: string, name: string, response: ServerResponse, htmlSecurityPolicy: string): Promise<boolean>
{
    const outputs = await loadBuildOutputs(projectDir, []);
    const output = outputs.find((candidate) => candidate.path.slice(buildFolderPrefix.length) === name);
    const type = output ? fileTypes[output.format] : undefined;

    if (!output || !type) {
        return false;
    }

    const file = join(projectDir, ...output.path.split("/"));
    let size: number;

    try {
        size = (await stat(file)).size;
    } catch {
        return false;
    }

    response.statusCode = 200;
    response.setHeader("Content-Type", type.contentType);
    response.setHeader("Content-Length", size);
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Content-Disposition", contentDisposition(type.inline, name));

    if (output.format === "html") {
        response.setHeader("Content-Security-Policy", htmlSecurityPolicy);
    }

    await pipeline(createReadStream(file), response);
    return true;
}

/** `inline` or `attachment` with the file name, ASCII-safe in `filename` and exact in `filename*`. */
function contentDisposition(inline: boolean, name: string): string
{
    if (inline) {
        return "inline";
    }

    const asciiName = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
    const encodedName = encodeURIComponent(name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    return `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
}
