import type { ComponentChildren } from "preact";

/** A piece of running text: plain text, a line break, or marked-up text. */
export type MarkdownInline =
    | string
    | { kind: "break" }
    | { kind: "code"; text: string }
    | { kind: "strong" | "emphasis"; children: MarkdownInline[] };

/** A block of a Markdown document, as the dashboard shows it. */
export type MarkdownBlock =
    | { kind: "paragraph"; content: MarkdownInline[] }
    | { kind: "heading"; level: number; content: MarkdownInline[] }
    | { kind: "list"; ordered: boolean; start: number; items: MarkdownBlock[][] }
    | { kind: "quote"; blocks: MarkdownBlock[] }
    | { kind: "rule" }
    | { kind: "code"; text: string };

interface MarkdownProps
{
    source: string;
    /** Names the document already shows: a first `# ` heading that only repeats one of them is left out. */
    title?: string[];
    /** When true, a level-1 heading that opens the text is left out whatever it says: the place already shows its own title. */
    skipLeadingTitle?: boolean;
    /** Shown when there is nothing to read. */
    empty: ComponentChildren;
}

/** Author text written in Markdown, as Preact elements: never as HTML, so markup in the source shows as text. */
export function Markdown({ source, title = [], skipLeadingTitle = false, empty }: MarkdownProps)
{
    const parsed = parseMarkdown(source);
    const blocks = skipLeadingTitle ? withoutLeadingTitle(parsed) : withoutRepeatedTitle(parsed, title);

    if (blocks.length === 0) {
        return <p class="card__quiet">{empty}</p>;
    }

    return <div class="markdown reading-text">{renderBlocks(blocks)}</div>;
}

/** The blocks of a Markdown text: paragraphs, headings, lists, block quotes, rules and fenced code. */
export function parseMarkdown(source: string): MarkdownBlock[]
{
    const lines = source.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
    return parseBlocks(lines);
}

/** The text of inline content without its marks: "**Plot**" → "Plot". */
export function plainText(content: MarkdownInline[]): string
{
    return content.map((part) => {
        if (typeof part === "string") {
            return part;
        }

        if (part.kind === "break") {
            return " ";
        }

        return part.kind === "code" ? part.text : plainText(part.children);
    }).join("");
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const RULE = /^ {0,3}([-*_])(?:[ ]*\1){2,}[ ]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:[ ]+(.*?))?(?:[ ]+#+)?[ ]*$/;
const QUOTE = /^ {0,3}> ?(.*)$/;
const LIST_ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])[ ]+(.*)$/;
const EMPTY_LIST_ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])[ ]*$/;
const HARD_BREAK = "\u0000";

function parseBlocks(lines: string[]): MarkdownBlock[]
{
    const blocks: MarkdownBlock[] = [];
    let index = 0;

    while (index < lines.length) {
        const line = lines[index];

        if (line.trim() === "") {
            index++;
            continue;
        }

        const fence = line.match(FENCE);

        if (fence) {
            const code: string[] = [];
            index++;

            while (index < lines.length && !lines[index].trimStart().startsWith(fence[1])) {
                code.push(lines[index]);
                index++;
            }

            blocks.push({ kind: "code", text: code.join("\n") });
            index++;
            continue;
        }

        if (RULE.test(line)) {
            blocks.push({ kind: "rule" });
            index++;
            continue;
        }

        const heading = line.match(HEADING);

        if (heading) {
            blocks.push({ kind: "heading", level: heading[1].length, content: parseInline(heading[2] ?? "") });
            index++;
            continue;
        }

        if (QUOTE.test(line)) {
            const quoted: string[] = [];

            while (index < lines.length && QUOTE.test(lines[index])) {
                quoted.push(lines[index].replace(QUOTE, "$1"));
                index++;
            }

            blocks.push({ kind: "quote", blocks: parseBlocks(quoted) });
            continue;
        }

        if (listMarker(line)) {
            index = parseList(lines, index, blocks);
            continue;
        }

        const paragraph: string[] = [];

        while (index < lines.length && lines[index].trim() !== "" && (paragraph.length === 0 || !startsBlock(lines[index]))) {
            paragraph.push(lines[index]);
            index++;
        }

        blocks.push({ kind: "paragraph", content: parseInline(joinLines(paragraph)) });
    }

    return blocks;
}

interface ListMarker
{
    ordered: boolean;
    start: number;
    /** Where the item's text starts, in columns. */
    indent: number;
    text: string;
}

function listMarker(line: string): ListMarker | undefined
{
    const match = line.match(LIST_ITEM) ?? line.match(EMPTY_LIST_ITEM);

    if (!match) {
        return undefined;
    }

    const marker = match[2];
    const ordered = /\d/.test(marker);
    const text = match[3] ?? "";
    const indent = text ? line.length - text.length : match[1].length + marker.length + 1;
    return { ordered, start: ordered ? Number.parseInt(marker, 10) : 1, indent, text };
}

/** Reads one list from `start`, adds it to `blocks` and returns the index of the first line after it. */
function parseList(lines: string[], start: number, blocks: MarkdownBlock[]): number
{
    const first = listMarker(lines[start]);

    if (!first) {
        return start + 1;
    }

    const items: MarkdownBlock[][] = [];
    let index = start;

    while (index < lines.length) {
        const marker = listMarker(lines[index]);

        if (!marker || marker.ordered !== first.ordered) {
            break;
        }

        const content = [marker.text];
        index++;

        while (index < lines.length) {
            const line = lines[index];
            const indented = line.length - line.trimStart().length >= marker.indent;

            if (line.trim() === "") {
                const next = lines.slice(index + 1).find((later) => later.trim() !== "");
                const continues = next !== undefined && next.length - next.trimStart().length >= marker.indent;

                if (!continues) {
                    break;
                }

                content.push("");
            } else if (indented) {
                content.push(line.slice(marker.indent));
            } else if (listMarker(line) || startsBlock(line) || content[content.length - 1] === "") {
                break;
            } else {
                content.push(line.trim());
            }

            index++;
        }

        items.push(parseBlocks(content));

        // A blank line may separate the items of one list.
        const next = nextFilledLine(lines, index);
        const nextMarker = next === undefined ? undefined : listMarker(lines[next]);

        if (next !== undefined && nextMarker && nextMarker.ordered === first.ordered) {
            index = next;
        } else {
            break;
        }
    }

    blocks.push({ kind: "list", ordered: first.ordered, start: first.start, items });
    return index;
}

function nextFilledLine(lines: string[], from: number): number | undefined
{
    for (let index = from; index < lines.length; index++) {
        if (lines[index].trim() !== "") {
            return index;
        }
    }

    return undefined;
}

/** A line that ends a paragraph: a heading, rule, quote, fence, or a list item that cannot be text (a number other than 1 can). */
function startsBlock(line: string): boolean
{
    const marker = listMarker(line);
    const interruptingList = marker !== undefined && marker.text !== "" && (!marker.ordered || marker.start === 1);
    return FENCE.test(line) || RULE.test(line) || HEADING.test(line) || QUOTE.test(line) || interruptingList;
}

/** The lines of a paragraph as one text: a line ending in two spaces or a backslash breaks, any other line end is a space. */
function joinLines(lines: string[]): string
{
    return lines.map((line, index) => {
        const last = index === lines.length - 1;
        const trimmed = line.trim();

        if (last) {
            return trimmed.replace(/\\$/, "");
        }

        return / {2,}$/.test(line) || trimmed.endsWith("\\") ? `${trimmed.replace(/\\$/, "")}${HARD_BREAK}` : `${trimmed} `;
    }).join("");
}

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!>|~<]/;

/** Emphasis, strong text, code spans and breaks; a link keeps its text, an image its description. */
export function parseInline(text: string): MarkdownInline[]
{
    const parts: MarkdownInline[] = [];
    let plain = "";
    let index = 0;

    const flush = () => {
        if (plain) {
            parts.push(plain);
            plain = "";
        }
    };

    while (index < text.length) {
        const character = text[index];

        if (character === HARD_BREAK) {
            flush();
            parts.push({ kind: "break" });
            index++;
            continue;
        }

        if (character === "\\" && index + 1 < text.length && ESCAPABLE.test(text[index + 1])) {
            plain += text[index + 1];
            index += 2;
            continue;
        }

        if (character === "`") {
            const run = text.slice(index).match(/^`+/)?.[0] ?? "`";
            const close = text.indexOf(run, index + run.length);

            if (close !== -1) {
                flush();
                parts.push({ kind: "code", text: text.slice(index + run.length, close).trim() });
                index = close + run.length;
                continue;
            }

            plain += run;
            index += run.length;
            continue;
        }

        if (character === "*" || character === "_") {
            const marked = emphasisAt(text, index);

            if (marked) {
                flush();
                parts.push({ kind: marked.kind, children: parseInline(marked.inner) });
                index = marked.end;
                continue;
            }
        }

        if (character === "[" || (character === "!" && text[index + 1] === "[")) {
            const link = linkAt(text, character === "!" ? index + 1 : index);

            if (link) {
                flush();
                parts.push(...parseInline(link.label));
                index = link.end;
                continue;
            }
        }

        plain += character;
        index++;
    }

    flush();
    return parts;
}

/** `**strong**`, `__strong__`, `*emphasis*` or `_emphasis_` starting at `start`; underscores inside a word stay text. */
function emphasisAt(text: string, start: number): { kind: "strong" | "emphasis"; inner: string; end: number } | undefined
{
    const mark = text[start];
    const double = text[start + 1] === mark;
    const delimiter = double ? mark + mark : mark;
    const opening = start + delimiter.length;

    if (opening >= text.length || /\s/.test(text[opening]) || (mark === "_" && isWordCharacter(text[start - 1]))) {
        return undefined;
    }

    let search = opening + 1;

    while (search < text.length) {
        const close = text.indexOf(delimiter, search);

        if (close === -1) {
            return undefined;
        }

        const tripled = !double && text[close + 1] === mark;
        const closesWord = !(mark === "_" && isWordCharacter(text[close + delimiter.length]));

        if (!/\s/.test(text[close - 1]) && !tripled && closesWord) {
            return { kind: double ? "strong" : "emphasis", inner: text.slice(opening, close), end: close + delimiter.length };
        }

        search = close + (tripled ? 2 : 1);
    }

    return undefined;
}

/** `[label](target)` or `[label][reference]` starting at `start` (the `[`). */
function linkAt(text: string, start: number): { label: string; end: number } | undefined
{
    let depth = 0;

    for (let index = start; index < text.length; index++) {
        if (text[index] === "\\") {
            index++;
        } else if (text[index] === "[") {
            depth++;
        } else if (text[index] === "]") {
            depth--;

            if (depth === 0) {
                const after = text[index + 1];
                const closing = after === "(" ? ")" : after === "[" ? "]" : undefined;
                const end = closing ? text.indexOf(closing, index + 2) : -1;
                return end === -1 ? undefined : { label: text.slice(start + 1, index), end: end + 1 };
            }
        }
    }

    return undefined;
}

function isWordCharacter(character: string | undefined): boolean
{
    return character !== undefined && /[\p{L}\p{N}]/u.test(character);
}

/** The blocks without the first `# ` heading when it only repeats one of the names. */
/** The blocks without the first one when it is a `# ` heading. */
function withoutLeadingTitle(blocks: MarkdownBlock[]): MarkdownBlock[]
{
    const first = blocks[0];
    return first?.kind === "heading" && first.level === 1 ? blocks.slice(1) : blocks;
}

function withoutRepeatedTitle(blocks: MarkdownBlock[], names: string[]): MarkdownBlock[]
{
    const index = blocks.findIndex((block) => block.kind === "heading" && block.level === 1);
    const heading = blocks[index];

    if (heading?.kind !== "heading") {
        return blocks;
    }

    const text = comparable(plainText(heading.content));
    return names.some((name) => comparable(name) === text) ? blocks.filter((_, position) => position !== index) : blocks;
}

/** "Back Cover", "Backcover" and "back-cover" compare equal. */
function comparable(text: string): string
{
    return text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

// Inside a card the document's headings sit under the card's own h2.
const HEADING_TAGS = ["h3", "h3", "h4", "h5", "h5", "h5", "h5"] as const;

function renderBlocks(blocks: MarkdownBlock[]): ComponentChildren
{
    return blocks.map((block, index) => renderBlock(block, index));
}

function renderBlock(block: MarkdownBlock, key: number): ComponentChildren
{
    switch (block.kind) {
        case "paragraph":
            return <p key={key}>{renderInline(block.content)}</p>;
        case "heading": {
            const Tag = HEADING_TAGS[block.level];
            return <Tag key={key} class={`markdown__heading markdown__heading--${block.level}`}>{renderInline(block.content)}</Tag>;
        }
        case "list": {
            const items = block.items.map((item, index) => <li key={index}>{renderListItem(item)}</li>);
            return block.ordered ? <ol key={key} start={block.start}>{items}</ol> : <ul key={key}>{items}</ul>;
        }
        case "quote":
            return <blockquote key={key}>{renderBlocks(block.blocks)}</blockquote>;
        case "rule":
            return <hr key={key} />;
        case "code":
            return <pre key={key} class="markdown__code" dir="ltr"><code>{block.text}</code></pre>;
    }
}

/** A list item of one paragraph shows its text without a paragraph around it, so tight lists stay tight. */
function renderListItem(blocks: MarkdownBlock[]): ComponentChildren
{
    const [first, ...rest] = blocks;

    if (first?.kind === "paragraph") {
        return (
            <>
                {renderInline(first.content)}
                {rest.map((block, index) => renderBlock(block, index))}
            </>
        );
    }

    return renderBlocks(blocks);
}

function renderInline(content: MarkdownInline[]): ComponentChildren[]
{
    return content.map((part, index) => {
        if (typeof part === "string") {
            return part;
        }

        switch (part.kind) {
            case "break":
                return <br key={index} />;
            case "code":
                return <code key={index} class="code">{part.text}</code>;
            case "strong":
                return <strong key={index}>{renderInline(part.children)}</strong>;
            case "emphasis":
                return <em key={index}>{renderInline(part.children)}</em>;
        }
    });
}
