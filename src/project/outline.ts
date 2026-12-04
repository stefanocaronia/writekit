import { join } from "node:path";
import { countWords } from "../support/words.js";
import { markdownFiles, readMarkdown } from "./markdown-files.js";

const OUTLINE_FOLDER = "outline/chapters";

export interface OutlineChapter {
    chapter: number;
    title: string;
    pov?: string;
    characters: string[];
    location?: string;
    /** Project-relative path, e.g. "outline/chapters/03.md". */
    path: string;
    /** Words in the body, frontmatter excluded. */
    words: number;
    /** The text under the frontmatter: what happens in the chapter. */
    body: string;
}

/** The files of `outline/chapters/` in name order; none when the folder is missing or unreadable. */
export async function loadOutlineChapters(projectDir: string): Promise<OutlineChapter[]> {
    try {
        const files = await markdownFiles(join(projectDir, OUTLINE_FOLDER));
        const chapters: OutlineChapter[] = [];

        for (const file of files) {
            const path = `${OUTLINE_FOLDER}/${file}`;
            const { data, body } = await readMarkdown(projectDir, path);
            const chapter: OutlineChapter = {
                chapter: (data.chapter as number) ?? 0,
                title: (data.title as string) ?? "",
                characters: Array.isArray(data.characters) ? data.characters as string[] : [],
                path,
                words: countWords(body),
                body,
            };

            if (data.pov !== undefined) {
                chapter.pov = data.pov as string;
            }

            if (data.location !== undefined) {
                chapter.location = data.location as string;
            }

            chapters.push(chapter);
        }

        return chapters;
    } catch {
        return [];
    }
}
