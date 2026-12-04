import type { Translator } from "../i18n/index.ts";

/** Reading time as `wk stats` prints it, in the language: "24 min", "2h", "3h 13m". */
export function formatReadingTime(minutes: number, translator: Translator): string
{
    if (minutes < 60) {
        return translator.translate("common.readingMinutes", { minutes });
    }

    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest > 0 ? translator.translate("common.readingHoursMinutes", { hours, minutes: rest }) : translator.translate("common.readingHours", { hours });
}
