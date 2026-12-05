import { Command } from "commander";
import { join } from "node:path";
import { fileExists } from "../support/fs-utils.js";
import { checkProject, type CheckResult } from "../check/index.js";

export { checkProject, type CheckResult } from "../check/index.js";

export async function printCheckResults({ warnings, errors }: CheckResult): Promise<void> {
    const { c, icon } = await import("../support/ui.js");

    for (const error of errors) {
        console.log(`  ${icon.error} ${c.red(error)}`);
    }
    for (const warning of warnings) {
        console.log(`  ${icon.warn}  ${c.yellow(warning)}`);
    }

    if (errors.length === 0 && warnings.length === 0) {
        console.log(`  ${icon.check} ${c.green("All good! No issues found.")}\n`);
    } else {
        console.log(
            `\n  ${c.bold(`${errors.length} error(s), ${warnings.length} warning(s)`)}\n`,
        );
    }
}

export const checkCommand = new Command("check")
    .description("Validate project structure and frontmatter")
    .option("--json", "Print the issues as JSON")
    .action(async (options: { json?: boolean }) => {
        const { c, icon } = await import("../support/ui.js");
        const projectDir = process.cwd();

        if (!(await fileExists(join(projectDir, "config.yaml")))) {
            console.error(
                `\n${icon.error} ${c.red("No config.yaml found. Are you inside a writekit project?")}\n`,
            );
            process.exit(1);
        }

        if (!options.json) {
            console.log(`\n${icon.quill} ${c.bold("Checking project...")}\n`);
        }

        const result = await checkProject(projectDir);
        if (options.json) {
            console.log(JSON.stringify({
                ok: result.errors.length === 0,
                errors: result.errors.length,
                warnings: result.warnings.length,
                issues: result.issues,
            }, null, 2));
        } else {
            await printCheckResults(result);
        }

        if (result.errors.length > 0) {
            process.exit(1);
        }
    });
