import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { ProjectType } from "./project-type.js";

/** A file of the project, listed but not read. */
export interface ProjectFile {
    /** Project-relative path with forward slashes, e.g. `reference/sources.pdf`. */
    path: string;
    name: string;
    sizeBytes: number;
    modifiedAt: string;
}

const REFERENCE_FOLDER = "reference";

/** The files directly inside `reference/`, any extension, by name; none when the type has no such folder or it is missing. */
export async function loadReferenceMaterial(projectDir: string, typeDef: ProjectType): Promise<ProjectFile[]> {
    if (!typeDef.dirs.includes(REFERENCE_FOLDER)) {
        return [];
    }

    let entries;
    try {
        entries = await readdir(join(projectDir, REFERENCE_FOLDER), { withFileTypes: true });
    } catch {
        return [];
    }

    const files: ProjectFile[] = [];

    for (const entry of entries.filter((candidate) => candidate.isFile()).sort((a, b) => a.name.localeCompare(b.name))) {
        const path = `${REFERENCE_FOLDER}/${entry.name}`;
        const file = await stat(join(projectDir, path));
        files.push({ path, name: entry.name, sizeBytes: file.size, modifiedAt: file.mtime.toISOString() });
    }

    return files;
}
