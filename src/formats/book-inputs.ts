import { loadConfig, loadChapters, loadContributors, loadBackcover, resolveCover, type BookConfig, type Chapter, type Contributor } from "../project/parse.js";
import { loadType, hasType, type ProjectType } from "../project/project-type.js";
import { loadTheme, type Theme } from "../support/theme.js";

const DEFAULT_TYPE = "novel";

/** What `wk build` reads once for every format: the config, the chapters, the theme and the project type. */
export interface BookSources {
    config: BookConfig;
    chapters: Chapter[];
    theme: Theme;
    typeName: string;
    /** Undefined when the configured type is unknown. */
    typeDef?: ProjectType;
}

/** The parts of the book a format reads besides the chapters. */
export interface BookExtras {
    contributors: Contributor[];
    backcover: string;
    coverPath: string | null;
}

/** Loads the sources of the book as `wk build` does, without writing anything. */
export async function loadBookSources(projectDir: string): Promise<BookSources> {
    const config = await loadConfig(projectDir);
    const chapters = await loadChapters(projectDir);
    const theme = await loadTheme(config.theme, projectDir);
    const typeName = config.type || DEFAULT_TYPE;
    const typeDef = await hasType(typeName, projectDir) ? await loadType(typeName, projectDir) : undefined;

    return { config, chapters, theme, typeName, typeDef };
}

/** The contributors, the back cover and the cover image of the book. */
export async function loadBookExtras(projectDir: string, config: BookConfig): Promise<BookExtras> {
    return {
        contributors: await loadContributors(projectDir),
        backcover: await loadBackcover(projectDir),
        coverPath: await resolveCover(projectDir, config),
    };
}
