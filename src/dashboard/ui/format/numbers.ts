import type { Translator } from "../i18n/index.ts";

const MINUS_SIGN = "−";
const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const formats = new Map<string, Intl.NumberFormat>();

/** 48210 → "48,210" in English, "48.210" in Italian. */
export function formatNumber(value: number, language: string): string
{
    return numberFormat(language, "integer").format(value);
}

/** 2.25 → "2.3", one decimal. */
export function formatDecimal(value: number, language: string): string
{
    return numberFormat(language, "decimal").format(value);
}

/** 46 → "46%", "46 %" or "%46" as the language writes it. */
export function formatPercent(value: number, language: string): string
{
    return numberFormat(language, "percent").format(value / 100);
}

/** A word delta with its sign: "+412 words", "−96 words". */
export function formatWordDelta(delta: number, translator: Translator): string
{
    const sign = delta < 0 ? MINUS_SIGN : "+";
    return translator.translate("common.wordDelta", { count: Math.abs(delta), delta: `${sign}${formatNumber(Math.abs(delta), translator.language)}` });
}

/** A file's size in the language: "820 KB" under a megabyte, else "2.4 MB". */
export function formatFileSize(bytes: number, translator: Translator): string
{
    if (bytes < BYTES_PER_MEGABYTE) {
        const kilobytes = Math.max(1, Math.round(bytes / BYTES_PER_KILOBYTE));
        return translator.translate("common.kilobytes", { size: formatNumber(kilobytes, translator.language) });
    }

    return translator.translate("common.megabytes", { size: formatDecimal(bytes / BYTES_PER_MEGABYTE, translator.language) });
}

/** An axis label in the language's short form: 500 → "500", 2000 → "2K" in English, "2000" in Italian. */
export function formatAxisValue(value: number, language: string): string
{
    return numberFormat(language, "compact").format(value);
}

type NumberStyle = "integer" | "decimal" | "percent" | "compact";

const OPTIONS: Record<NumberStyle, Intl.NumberFormatOptions> = {
    integer: {},
    decimal: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
    percent: { style: "percent", maximumFractionDigits: 0 },
    compact: { notation: "compact", maximumFractionDigits: 1 },
};

/** One formatter per language and style, kept: there are a handful of each. */
function numberFormat(language: string, style: NumberStyle): Intl.NumberFormat
{
    const key = `${language}|${style}`;
    let format = formats.get(key);

    if (!format) {
        try {
            format = new Intl.NumberFormat(language, OPTIONS[style]);
        } catch {
            format = new Intl.NumberFormat("en", OPTIONS[style]);
        }

        formats.set(key, format);
    }

    return format;
}
