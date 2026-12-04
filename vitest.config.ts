import { defineConfig } from "vitest/config";
import { rmSync } from "node:fs";
import { join } from "node:path";

export default defineConfig({
    // The dashboard UI is TSX for Preact: automatic JSX runtime imported from "preact".
    oxc: {
        jsx: {
            runtime: "automatic",
            importSource: "preact",
        },
    },
    test: {
        globalSetup: "./test/global-setup.ts",
    },
});
