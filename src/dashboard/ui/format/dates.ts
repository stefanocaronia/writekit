const formats = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat>();

/** The local time of an ISO date on a 24-hour clock: "14:32". */
export function formatClock(iso: string, language: string): string
{
    const date = validDate(iso);
    return date ? dateFormat(language, "clock").format(date) : "";
}

/** "Dec 4, 2026, 14:32" in English, "4 dic 2026, 14:32" in Italian. */
export function formatDateTime(iso: string, language: string): string
{
    const date = validDate(iso);
    return date ? dateFormat(language, "dateTime").format(date) : "";
}

/** When something happened, seen from `now`: "today 14:32", "yesterday", "Dec 3", or "Dec 3, 2025" in another year. */
export function formatRelativeTime(iso: string, now: Date, language: string): string
{
    const date = validDate(iso);

    if (!date) {
        return "";
    }

    const days = calendarDaysBetween(date, now);

    if (days === 0) {
        return `${relativeFormat(language).format(0, "day")} ${formatClock(iso, language)}`;
    }

    if (days === 1) {
        return relativeFormat(language).format(-1, "day");
    }

    return dateFormat(language, date.getFullYear() === now.getFullYear() ? "shortDate" : "fullDate").format(date);
}

type DateStyle = "clock" | "dateTime" | "shortDate" | "fullDate";

const OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
    clock: { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    dateTime: { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
    shortDate: { day: "numeric", month: "short" },
    fullDate: { day: "numeric", month: "short", year: "numeric" },
};

function dateFormat(language: string, style: DateStyle): Intl.DateTimeFormat
{
    return cached(`${language}|${style}`, () => new Intl.DateTimeFormat(language, OPTIONS[style]), () => new Intl.DateTimeFormat("en", OPTIONS[style]));
}

/** "today", "yesterday" in the language: `numeric: "auto"` words them instead of "in 0 days". */
function relativeFormat(language: string): Intl.RelativeTimeFormat
{
    return cached(`${language}|relative`, () => new Intl.RelativeTimeFormat(language, { numeric: "auto" }), () => new Intl.RelativeTimeFormat("en", { numeric: "auto" }));
}

/** One formatter per language and style, kept; an invalid language tag falls back to English. */
function cached<Format extends Intl.DateTimeFormat | Intl.RelativeTimeFormat>(key: string, create: () => Format, fallback: () => Format): Format
{
    let format = formats.get(key) as Format | undefined;

    if (!format) {
        try {
            format = create();
        } catch {
            format = fallback();
        }

        formats.set(key, format);
    }

    return format;
}

function validDate(iso: string): Date | undefined
{
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Whole local calendar days from `earlier` to `later`. */
function calendarDaysBetween(earlier: Date, later: Date): number
{
    const start = new Date(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
    const end = new Date(later.getFullYear(), later.getMonth(), later.getDate());
    return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}
