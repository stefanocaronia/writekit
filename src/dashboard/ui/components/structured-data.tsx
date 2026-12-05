import { Icon } from "./icon.tsx";

const EMPTY = "—";
// Levels of nesting shown as rows; anything deeper is written as compact JSON.
const DEEPEST_LEVEL = 3;

/** Where a text value leads, shown as a linked chip. */
export interface DataLink
{
    href: string;
    icon?: string;
}

/** Finds the link of a text value, if it has one. */
type LinkFinder = (text: string) => DataLink | undefined;

interface StructuredDataProps
{
    /** A YAML document's content as parsed. */
    data: Record<string, unknown>;
    /** Text values it returns a link for become linked chips. */
    linkFor?: LinkFinder;
    /** Lays the top-level rows out in two columns where there is room, for a long list of short settings. */
    columns?: boolean;
}

/** A mapping as rows of key and value, keys as the file writes them; nested data indented, up to three levels. */
export function StructuredData({ data, linkFor, columns = false }: StructuredDataProps)
{
    return <MappingRows mapping={data} level={1} linkFor={linkFor} columns={columns} />;
}

/** Strings, numbers and booleans as written; null, "" and empty lists or mappings as an em dash. */
export function scalarText(value: unknown): string
{
    if (isEmpty(value)) {
        return EMPTY;
    }

    return typeof value === "string" ? value : String(value);
}

interface RowsProps
{
    mapping: Record<string, unknown>;
    level: number;
    linkFor?: LinkFinder;
    columns?: boolean;
}

function MappingRows({ mapping, level, linkFor, columns = false }: RowsProps)
{
    return (
        <dl class={`data-view${level > 1 ? " data-view--nested" : ""}${columns ? " data-view--columns" : ""}`}>
            {Object.entries(mapping).map(([key, value]) => (
                <div class="data-view__row" key={key}>
                    <dt class="data-view__key" dir="auto">{key}</dt>
                    <dd class="data-view__value">
                        <Value value={value} level={level} linkFor={linkFor} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

interface ValueProps
{
    value: unknown;
    level: number;
    linkFor?: LinkFinder;
}

function Value({ value, level, linkFor }: ValueProps)
{
    const link = typeof value === "string" ? linkFor?.(value) : undefined;

    if (link) {
        return <span class="data-view__chips"><LinkedChip text={value as string} link={link} /></span>;
    }

    if (isEmpty(value) || isScalar(value)) {
        return <span dir="auto">{scalarText(value)}</span>;
    }

    if (Array.isArray(value) && value.every(isScalar)) {
        return (
            <span class="data-view__chips">
                {value.map((item, index) => {
                    const itemLink = typeof item === "string" ? linkFor?.(item) : undefined;
                    return itemLink
                        ? <LinkedChip key={index} text={item as string} link={itemLink} />
                        : <span class="chip chip--regular" key={index} dir="auto">{scalarText(item)}</span>;
                })}
            </span>
        );
    }

    if (level >= DEEPEST_LEVEL) {
        return <code class="data-view__json" dir="ltr">{JSON.stringify(value)}</code>;
    }

    if (Array.isArray(value)) {
        return (
            <ol class="data-view__list">
                {value.map((item, index) => (
                    <li class="data-view__item" key={index}>
                        {isMapping(item) && !isEmpty(item)
                            ? <MappingRows mapping={item} level={level + 1} linkFor={linkFor} />
                            : <Value value={item} level={level + 1} linkFor={linkFor} />}
                    </li>
                ))}
            </ol>
        );
    }

    return <MappingRows mapping={value as Record<string, unknown>} level={level + 1} linkFor={linkFor} />;
}

function LinkedChip({ text, link }: { text: string; link: DataLink })
{
    return (
        <a class="chip chip--regular chip--link" href={link.href}>
            {link.icon && <Icon name={link.icon} size={12} />}
            <span dir="auto">{text}</span>
        </a>
    );
}

function isScalar(value: unknown): boolean
{
    return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function isMapping(value: unknown): value is Record<string, unknown>
{
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isEmpty(value: unknown): boolean
{
    if (value === null || value === undefined || value === "") {
        return true;
    }

    if (Array.isArray(value)) {
        return value.length === 0;
    }

    return isMapping(value) && Object.keys(value).length === 0;
}
