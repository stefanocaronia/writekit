const EMPTY = "—";
// Levels of nesting shown as rows; anything deeper is written as compact JSON.
const DEEPEST_LEVEL = 3;

interface StructuredDataProps
{
    /** A YAML document's content as parsed. */
    data: Record<string, unknown>;
}

/** A mapping as rows of key and value, keys as the file writes them; nested data indented, up to three levels. */
export function StructuredData({ data }: StructuredDataProps)
{
    return <MappingRows mapping={data} level={1} />;
}

/** Strings, numbers and booleans as written; null, "" and empty lists or mappings as an em dash. */
export function scalarText(value: unknown): string
{
    if (isEmpty(value)) {
        return EMPTY;
    }

    return typeof value === "string" ? value : String(value);
}

function MappingRows({ mapping, level }: { mapping: Record<string, unknown>; level: number })
{
    return (
        <dl class={`data-view${level > 1 ? " data-view--nested" : ""}`}>
            {Object.entries(mapping).map(([key, value]) => (
                <div class="data-view__row" key={key}>
                    <dt class="data-view__key" dir="auto">{key}</dt>
                    <dd class="data-view__value">
                        <Value value={value} level={level} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function Value({ value, level }: { value: unknown; level: number })
{
    if (isEmpty(value) || isScalar(value)) {
        return <span dir="auto">{scalarText(value)}</span>;
    }

    if (Array.isArray(value) && value.every(isScalar)) {
        return (
            <span class="data-view__chips">
                {value.map((item, index) => <span class="chip chip--regular" key={index} dir="auto">{scalarText(item)}</span>)}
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
                        {isMapping(item) && !isEmpty(item) ? <MappingRows mapping={item} level={level + 1} /> : <Value value={item} level={level + 1} />}
                    </li>
                ))}
            </ol>
        );
    }

    return <MappingRows mapping={value as Record<string, unknown>} level={level + 1} />;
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
