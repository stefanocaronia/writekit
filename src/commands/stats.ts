import { Command } from "commander";
import { assertProject } from "../support/fs-utils.js";
import { computeStats, formatReadingTime, type ProjectStats } from "../project/stats.js";
import { formatAuthors } from "../support/metadata.js";
import { c, icon } from "../support/ui.js";

function bar(value: number, max: number, width = 20): string {
    const filled = max > 0 ? Math.round((value / max) * width) : 0;
    return c.green("█".repeat(filled)) + c.dim("░".repeat(width - filled));
}

function printHeader(stats: ProjectStats): void {
    console.log(`\n${icon.book} ${c.bold(stats.title)}`);
    const subtitle = [stats.type, stats.language].filter(Boolean).join(" · ");

    if (stats.authors.length > 0) {
        console.log(`  ${c.dim(formatAuthors(stats.authors))}`);
    }

    if (subtitle) {
        console.log(`  ${c.dim(subtitle)}`);
    }

    console.log();
}

function printOverview(stats: ProjectStats): void {
    const { drafts, folders } = stats;
    const line = (label: string, value: string) => console.log(`  ${label.padEnd(18)} ${c.bold(value)}`);
    const optionalLine = (label: string, count: number | undefined) => {
        if (count !== undefined && count > 0) {
            line(label, String(count));
        }
    };

    console.log(`  ${c.bold("Overview")}`);
    console.log(`  ${c.dim("─".repeat(40))}`);
    line("Chapters", String(stats.chapters.length));
    line("Total words", stats.totalWords.toLocaleString());
    line("Reading time", formatReadingTime(stats.readingMinutes));
    line("Avg draft", drafts.average !== null ? drafts.average.toFixed(1) : "—");
    line("Latest draft", drafts.latest !== null ? String(drafts.latest) : "—");
    line("Draft coverage", drafts.total > 0 ? `${drafts.tracked}/${drafts.total}` : "—");
    optionalLine("Contributors", stats.contributors);
    optionalLine("Characters", folders.characters);
    optionalLine("Locations", folders.world);
    optionalLine("Notes", folders.notes);
}

function printChapters(stats: ProjectStats): void {
    if (stats.chapters.length === 0) {
        return;
    }

    const maxChapterWords = Math.max(...stats.chapters.map((chapter) => chapter.words), 0);

    console.log(`\n  ${c.bold("Chapters")}`);
    console.log(`  ${c.dim("─".repeat(40))}`);

    for (const chapter of stats.chapters) {
        const paddedTitle = chapter.title.length > 22
            ? chapter.title.slice(0, 21) + "…"
            : chapter.title.padEnd(22);
        console.log(
            `  ${c.dim(String(chapter.number).padStart(2))} ${paddedTitle} ${bar(chapter.words, maxChapterWords)} ${c.bold(String(chapter.words).padStart(6))}`,
        );
    }

    const variation = c.dim(`(${stats.variation}% variation)`);
    console.log(`\n  ${c.dim("Avg:")} ${c.bold(stats.averageWords.toLocaleString())} words/chapter`);

    if (stats.balance === "balanced") {
        console.log(`  ${c.green("✓")} ${c.dim("Well balanced")} ${variation}`);
    } else if (stats.balance === "uneven") {
        console.log(`  ${c.yellow("~")} ${c.dim("Somewhat uneven")} ${variation}`);
    } else {
        console.log(`  ${c.red("!")} ${c.dim("Very uneven")} ${variation}`);
    }
}

function printFrequentWords(stats: ProjectStats): void {
    if (stats.frequentWords.length === 0) {
        return;
    }

    const maxCount = stats.frequentWords[0].count;
    console.log(`\n  ${c.bold("Most used words")}`);
    console.log(`  ${c.dim("─".repeat(40))}`);

    for (const { word, count } of stats.frequentWords) {
        console.log(`  ${word.padEnd(16)} ${bar(count, maxCount, 15)} ${c.dim(String(count))}`);
    }
}

export const statsCommand = new Command("stats")
    .description("Show detailed project statistics")
    .option("--json", "Print the statistics as JSON")
    .action(async (opts: { json?: boolean }) => {
        const projectDir = process.cwd();
        await assertProject(projectDir);

        const stats = await computeStats(projectDir);

        if (opts.json) {
            console.log(JSON.stringify(stats, null, 2));
            return;
        }

        printHeader(stats);
        printOverview(stats);
        printChapters(stats);
        printFrequentWords(stats);
        console.log();
    });
