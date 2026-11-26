/** One spelling for matching: lower case, no punctuation, no nukta or nasal-mark variants. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[़়ঁ‌‍]/g, '')
    .replace(/ँ/g, 'ं')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}
