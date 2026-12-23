/** First letter of a name for the avatar. In Bangla it keeps its vowel sign (নাদিয়া -> না). */
export function initial(name: string): string {
  const [first] = new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(name.trim());
  return first?.segment.toUpperCase() ?? '';
}
