import { Command } from "commander";
import { checkProject, printCheckResults } from "./check.js";
import { loadConfig, loadChapters } from "../project/parse.js";
import { syncProject } from "./sync.js";
import { loadTheme } from "../support/theme.js";
import { loadType, hasType } from "../project/project-type.js";
import { loadTypePlugin, typeOptions as resolveTypeOptions } from "../project/type-plugin.js";
import { assertProject } from "../support/fs-utils.js";
import { watchProject, changeAffectsBuild } from "../project/watcher.js";
import { resolveConfiguredFormats, buildFormat as runFormatBuild } from "../formats/format-registry.js";
import { c, icon } from "../support/ui.js";

function timestamp(): string {
    return c.dim(`[${new Date().toLocaleTimeString()}]`);
}

function elapsed(start: number): string {
    const ms = Date.now() - start;
    return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

async function runCycle(
    projectDir: string,
    changedFile?: string,
): Promise<void> {
    if (changedFile) {
        console.log(`${timestamp()} ${c.magenta("changed")} ${c.cyan(changedFile)}`);
    }

    const needsBuild = !changedFile || changeAffectsBuild(changedFile);

    // Check
    const checkStart = Date.now();
    console.log(`${timestamp()} Starting ${c.yellow("check")}...`);
    const result = await checkProject(projectDir);

    if (result.errors.length > 0 || result.warnings.length > 0) {
        await printCheckResults(result);
        if (result.errors.length > 0) {
            console.log(`${timestamp()} ${c.red("check failed")} ${c.dim(`after ${elapsed(checkStart)}`)}\n`);
            return;
        }
    }
    console.log(`${timestamp()} Finished ${c.yellow("check")} ${c.green("✓")} ${c.dim(elapsed(checkStart))}`);

    // Build — reload config every cycle to pick up changes
    if (needsBuild) {
        const config = await loadConfig(projectDir);
        const formats = await resolveConfiguredFormats(projectDir, config.build_formats);
        const chapters = await loadChapters(projectDir);
        if (chapters.length === 0) {
            console.log(`${timestamp()} ${c.dim("No chapters — skipping build")}`);
        } else {
            const theme = await loadTheme(config.theme, projectDir);
            const typeName = config.type || "novel";
            const typeDef = await hasType(typeName, projectDir) ? await loadType(typeName, projectDir) : undefined;
            const typePlugin = typeDef ? await loadTypePlugin(typeName, projectDir) : null;

            if (typeDef && typePlugin?.onBuild) {
                await typePlugin.onBuild({
                    projectDir,
                    typeName,
                    typeDef,
                    config,
                    chapters,
                    theme,
                    formats,
                    typeOptions: resolveTypeOptions(config),
                });
            }

            for (const fmt of formats) {
                const buildStart = Date.now();
                console.log(`${timestamp()} Starting ${c.yellow(`build ${fmt}`)}...`);
                try {
                    await runFormatBuild(fmt, projectDir, config, chapters, theme, typeDef?.sections, typeDef?.features, typeDef?.default_preset);
                    console.log(`${timestamp()} Finished ${c.yellow(`build ${fmt}`)} ${c.green("✓")} ${c.dim(elapsed(buildStart))}`);
                } catch (e) {
                    console.log(`${timestamp()} ${c.red(`build ${fmt} failed`)} ${c.dim(elapsed(buildStart))} ${c.dim(String(e))}`);
                }
            }
        }
    } else if (changedFile) {
        console.log(`${timestamp()} ${c.dim("Build skipped (non-content change)")}`);
    }

    // Sync
    const syncStart = Date.now();
    await syncProject(projectDir);
    console.log(`${timestamp()} Finished ${c.yellow("sync")} ${c.green("✓")} ${c.dim(elapsed(syncStart))}`);

    console.log();
}

export const watchCommand = new Command("watch")
    .description("Watch for changes, run check and rebuild all configured formats")
    .action(async () => {
        const projectDir = process.cwd();
        await assertProject(projectDir);

        const config = await loadConfig(projectDir);
        const formats = await resolveConfiguredFormats(projectDir, config.build_formats);

        console.log(`\n${icon.watch} ${c.bold("Watching for changes...")} ${c.dim(`(build: ${formats.join(", ")})`)}`);
        console.log(`${c.dim("  Press Ctrl+C to stop.")}\n`);

        // Initial run
        await runCycle(projectDir);

        const watcher = await watchProject(projectDir, (changedPath) => runCycle(projectDir, changedPath));

        process.on("SIGINT", () => {
            console.log(`\n\n${icon.done} ${c.dim("Stopping watch.")}\n`);
            watcher.close();
            process.exit(0);
        });
    });
