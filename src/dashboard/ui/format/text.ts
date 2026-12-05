/** Text as a filter compares it: without accents and case, "Élodie" → "elodie". */
export function matchable(text: string): string
{
    return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
