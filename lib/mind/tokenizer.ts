/* Words in, word pieces out. Shared by the page, the eval script, and the model builder. */

/* Terms whose punctuation carries the meaning */
const JOINED: Array<[RegExp, string]> = [
  [/\bh-e-b\b/g, 'heb'],
  [/\bci\s*\/\s*cd\b/g, 'cicd'],
  [/\bon[\s-]?call\b/g, 'oncall'],
  [/\b(isn'?t|aren'?t|not) (so |very |too )?(sure|certain|confident)\b/g, 'unsure'],
  [/\bb\.?\s?tech\b/g, 'bachelors'],
  [/\bm\.s\.?(?=\W|$)/g, 'masters'],
  [/\bc\+\+/g, 'cplusplus'],
  [/\bc#/g, 'csharp'],
  [/\.net\b/g, 'dotnet'],
  [/\bnode\.?js\b/g, 'nodejs'],
  [/\bnext\.?js\b/g, 'nextjs'],
  [/\bq&a\b/g, 'qa'],
  [/(\d)\s*%/g, '$1 percent'],
];

export function normalize(text: string): string {
  let value = text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[’‘]/g, "'")
    .toLowerCase();
  for (const [pattern, replacement] of JOINED) value = value.replace(pattern, replacement);
  return value.replace(/'s\b/g, '').replace(/'/g, '');
}

export function normalizeWords(text: string): string[] {
  return normalize(text).match(/[a-z0-9]+/g) ?? [];
}

/* Greedy longest-match word pieces, the scheme the embedding model was trained with */
export function pieces(word: string, vocab: Map<string, number>): number[] {
  const ids: number[] = [];
  let start = 0;

  while (start < word.length) {
    let end = word.length;
    let found = -1;
    while (end > start) {
      const id = vocab.get((start ? '##' : '') + word.slice(start, end));
      if (id !== undefined) {
        found = id;
        break;
      }
      end -= 1;
    }
    if (found < 0) return [];
    ids.push(found);
    start = end;
  }

  return ids;
}

/* Light stemming so "refunds" matches "refund" and "validated" matches "validation" */
export function stem(word: string): string {
  if (word.length < 4 || /\d/.test(word)) return word;
  let value = word;
  for (const [suffix, replacement, minimum] of [
    ['ization', 'ize', 3],
    ['ations', 'ate', 3],
    ['ation', 'ate', 3],
    ['ities', 'ity', 3],
    ['iness', 'y', 3],
    ['ingly', '', 4],
    ['edly', '', 4],
    ['ments', 'ment', 3],
    ['ies', 'y', 3],
    ['sses', 'ss', 2],
    ['ings', '', 4],
    ['ing', '', 4],
    ['ied', 'y', 3],
    ['ers', 'er', 3],
    ['ed', '', 4],
    ['es', 'e', 3],
    ['s', '', 3],
    ['ly', '', 4],
  ] as Array<[string, string, number]>) {
    if (value.endsWith(suffix) && value.length - suffix.length >= minimum && !value.endsWith('ss')) {
      value = value.slice(0, -suffix.length) + replacement;
      break;
    }
  }
  if (value.length > 4 && value.endsWith('e')) value = value.slice(0, -1);
  if (/([bdgmnprt])\1$/.test(value) && value.length > 4) value = value.slice(0, -1);
  return value;
}
