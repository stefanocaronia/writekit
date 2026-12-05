import { existsSync, watch, type FSWatcher } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { dirExists } from "../support/fs-utils.js";

export interface ProjectWatcher
{
    close(): void;
}

export interface WatchOptions
{
    debounceMilliseconds?: number;
    /** Project-relative folders to watch besides the project's own, e.g. `locales`. */
    additionalFolders?: string[];
}

const watchedFolders = [
    ".",
    "outline",
    "outline/chapters",
    "manuscript",
    "characters",
    "world",
    "contributors",
    "arguments",
    "concepts",
    "notes",
    "assets",
];

const buildTriggers = new Set([
    "manuscript", "config.yaml", "style.yaml", "synopsis.md",
    "backcover.md", "assets", "contributors", "timeline.yaml",
    "thesis.md", "abstract.md",
]);

const defaultDebounceMilliseconds = 500;
const manuscriptFolder = "manuscript";
const partFolderPattern = /^part-/;
const ignoredFiles = new Set(["AGENTS.md"]);
const ignoredRootFolders = new Set(["build", "node_modules", ".git"]);

/** Calls `onChange` with the project-relative path of a changed file; calls never overlap. */
export async function watchProject(projectDir: string, onChange: (changedPath: string) => Promise<void> | void, options: WatchOptions = {}): Promise<ProjectWatcher>
{
    const debounceMilliseconds = options.debounceMilliseconds ?? defaultDebounceMilliseconds;
    const folders = [...watchedFolders, ...(options.additionalFolders ?? [])];
    const watchers = new Map<string, FSWatcher>();
    let closed = false;
    let running = false;
    let pendingChange: string | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // One run at a time: changes that arrive during a run cause exactly one more run, with the latest path.
    async function run(changedPath: string): Promise<void>
    {
        if (running) {
            pendingChange = changedPath;
            return;
        }

        running = true;

        try {
            await onChange(changedPath);

            while (pendingChange !== null && !closed) {
                const next = pendingChange;
                pendingChange = null;
                await onChange(next);
            }
        } finally {
            running = false;
        }
    }

    function report(folder: string, filename: string | null): void
    {
        if (closed || !filename || filename.startsWith(".") || ignoredFiles.has(filename)) {
            return;
        }

        if (folder === "." && ignoredRootFolders.has(filename)) {
            return;
        }

        const changedPath = folder === "." ? filename : `${folder}/${filename}`;

        // A folder that has its own watcher reports its files itself; the event on its parent is noise (Windows sends one when it is merely read).
        if (watchers.has(changedPath) && existsSync(join(projectDir, changedPath))) {
            return;
        }

        // A folder to watch that appears after the start, such as a new part, is watched from now on.
        if (folders.includes(changedPath) || (folder === manuscriptFolder && partFolderPattern.test(filename))) {
            void watchFolder(changedPath);
        }

        if (timer) {
            clearTimeout(timer);
        }

        timer = setTimeout(() => {
            timer = null;
            void run(changedPath);
        }, debounceMilliseconds);
    }

    async function watchFolder(folder: string): Promise<void>
    {
        if (closed || watchers.has(folder) || !(await dirExists(join(projectDir, folder)))) {
            return;
        }

        const watcher = watch(join(projectDir, folder), (_eventType, filename) => report(folder, filename));

        // A watched folder that is deleted or renamed stops being watched instead of crashing the process.
        watcher.on("error", () => {
            watcher.close();
            watchers.delete(folder);
        });

        watchers.set(folder, watcher);
    }

    for (const folder of [...folders, ...(await partFolders(projectDir))]) {
        await watchFolder(folder);
    }

    return {
        close(): void
        {
            closed = true;

            if (timer) {
                clearTimeout(timer);
                timer = null;
            }

            for (const watcher of watchers.values()) {
                watcher.close();
            }

            watchers.clear();
        },
    };
}

/** Whether a change to this path means the outputs must be rebuilt. */
export function changeAffectsBuild(changedPath: string): boolean
{
    const folder = changedPath.split("/")[0];
    return buildTriggers.has(folder) || buildTriggers.has(changedPath);
}

/** The `manuscript/part-*` folders that exist now. */
async function partFolders(projectDir: string): Promise<string[]>
{
    try {
        const entries = await readdir(join(projectDir, manuscriptFolder), { withFileTypes: true });
        return entries
            .filter((entry) => entry.isDirectory() && partFolderPattern.test(entry.name))
            .map((entry) => `${manuscriptFolder}/${entry.name}`);
    } catch {
        return [];
    }
}
