/** Number of whitespace-separated words in `text`. */
export function countWords(text: string): number {
    return text.split(/\s+/).filter((word) => word.length > 0).length;
}
