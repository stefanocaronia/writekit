import { renderProjectHtml } from "../../formats/html.js";

/**
 * The book as HTML for the preview, rendered in memory on the first request after a change and kept until the next one.
 * Nothing is written into `build/`.
 */
export class BookPreview
{
    private html: string | null = null;
    private currentVersion = 1;

    constructor(private readonly projectDir: string, private readonly onStale: (version: number) => void)
    {
    }

    /** Increases each time the preview becomes stale. */
    get version(): number
    {
        return this.currentVersion;
    }

    /** The rendered book, or a page that says why it cannot be rendered; a failure is not kept, the next request tries again. */
    async current(): Promise<string>
    {
        if (this.html !== null) {
            return this.html;
        }

        const version = this.currentVersion;

        try {
            const html = await renderProjectHtml(this.projectDir);

            // A change that arrived while rendering makes this result stale already.
            if (version === this.currentVersion) {
                this.html = html;
            }

            return html;
        } catch (error) {
            return unavailablePage(error instanceof Error ? error.message : String(error));
        }
    }

    /** The project changed in a way that changes the book: render again on the next request and tell the listeners. */
    markStale(): void
    {
        this.html = null;
        this.currentVersion++;
        this.onStale(this.currentVersion);
    }
}

function unavailablePage(reason: string): string
{
    return [
        "<!doctype html>",
        "<html lang=\"en\">",
        "<head>",
        "<meta charset=\"utf-8\">",
        "<title>The book cannot be shown</title>",
        "<style>body { font-family: system-ui, sans-serif; margin: 2rem; line-height: 1.5; } pre { white-space: pre-wrap; }</style>",
        "</head>",
        "<body>",
        "<h1>The book cannot be shown right now</h1>",
        "<p>writekit could not turn the project into a book. Fix the problem below and the preview will update by itself.</p>",
        `<pre>${escapeHtml(reason)}</pre>`,
        "</body>",
        "</html>",
        "",
    ].join("\n");
}

function escapeHtml(text: string): string
{
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
