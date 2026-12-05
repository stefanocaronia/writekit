import { createRequire } from "node:module";

const packageJson = createRequire(import.meta.url)("../../package.json") as { version: string };

/** The installed writekit version, from package.json. */
export const writekitVersion: string = packageJson.version;
