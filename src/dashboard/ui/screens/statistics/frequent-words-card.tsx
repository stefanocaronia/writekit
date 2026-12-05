import type { ProjectStats } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { frequentWordRows } from "./figures.ts";
import { BarRow } from "./bar-row.tsx";

/** The most used words with a bar relative to the first, in two columns on a wide screen; nothing when there are none. */
export function FrequentWordsCard({ words }: { words: ProjectStats["frequentWords"] })
{
    const { translate, language } = useTranslator();

    if (words.length === 0) {
        return null;
    }

    // On a wide screen the list runs down the first column, then the second.
    const rows = Math.ceil(words.length / 2);

    return (
        <Card className="statistics__wide">
            <CardTitle icon="words">{translate("statistics.frequent.title")}</CardTitle>
            <div class="bar-list bar-list--words" style={{ "--rows": String(rows) }}>
                {frequentWordRows(words).map((row) => (
                    <BarRow key={row.word} label={<span dir="auto">{row.word}</span>} fraction={row.fraction} figure={formatNumber(row.count, language)} />
                ))}
            </div>
            <p class="card__footnote">{translate("statistics.frequent.note")}</p>
        </Card>
    );
}
