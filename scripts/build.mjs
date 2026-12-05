// Builds the package: compiles the Node code, type-checks and bundles the dashboard UI, copies the data folders and the dashboard's translations.
import { spawnSync } from "node:child_process";
import { cpSync } from "node:fs";
import { createRequire } from "node:module";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const typescriptCompiler = require.resolve("typescript/bin/tsc");
const dataFolders = ["themes", "types", "agents", "dashboard/locales"];

try {
    runTypescript([]);
    runTypescript(["-p", "tsconfig.ui.json"]);

    for (const folder of dataFolders) {
        cpSync(`src/${folder}`, `dist/${folder}`, { recursive: true });
    }

    await bundleDashboard();
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
}

function runTypescript(args) {
    const result = spawnSync(process.execPath, [typescriptCompiler, ...args], { stdio: "inherit" });

    if (result.status !== 0) {
        throw new Error(`Build failed: tsc ${args.join(" ")} exited with code ${result.status}.`);
    }
}

/** The dashboard UI as one script and one stylesheet: dist/dashboard/ui/app.js and app.css. */
async function bundleDashboard() {
    await build({
        entryPoints: ["src/dashboard/ui/main.tsx"],
        outfile: "dist/dashboard/ui/app.js",
        bundle: true,
        format: "iife",
        minify: true,
        target: "es2020",
        charset: "utf8",
        jsx: "automatic",
        jsxImportSource: "preact",
        logLevel: "warning",
    });
}
