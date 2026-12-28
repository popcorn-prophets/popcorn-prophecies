/** Finds the first term in the text. Matches whole words, so that "AI" doesn't match "Taiwan". */
export function mentions(text: string, terms: string[]): string | undefined {
  return terms.find((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(
      `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`,
      "iu",
    ).test(text);
  });
}
