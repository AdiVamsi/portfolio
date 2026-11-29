/*
 * In-browser hybrid search over the facts on this site. No network, no DOM.
 *
 * Each fact is scored three ways and the scores are blended:
 *   question  how close the visitor's question is to a question the fact answers
 *   topic     how close it is in meaning to the fact itself
 *   words     how many of its words the fact supports, by exact match or by meaning
 * Named technologies must match word for word, and questions without support are refused.
 */
import { displayWords, overviewIds, profileIds, type Fact } from '../evidence.ts';
import { questionsFor } from './questions.ts';
import { REFUSAL, REFUSAL_KEYWORDS, THRESHOLD } from './refusal.ts';
import { normalize, normalizeWords, pieces, stem } from './tokenizer.ts';
import {
  BROAD,
  CONCEPTS,
  EVERYDAY,
  GENERIC,
  OVERVIEW_PATTERNS,
  PRIVATE_PATTERNS,
  STOPWORDS,
  TECH_ALIASES,
  TECH_NAMES,
  TECH_PHRASES,
  TECHNOLOGIES,
  WORK,
} from './vocabulary.ts';

export type Model = {
  dims: number;
  tokens: number;
  vocab: Map<string, number>;
  rows: Float32Array;
};

export type Hit = {
  fact: Fact;
  score: number;
  /* How strongly each displayed word supports the match, 0 to 1 */
  heat: number[];
};

export type SearchResult = {
  kind: 'empty' | 'overview' | 'found' | 'none' | 'private';
  hits: Hit[];
  /* Named technologies in the question that the site does not mention */
  missing: string[];
  /* Words in the question nothing on the site supports */
  unsupported: string[];
  /* Score of every fact, in the order given to the engine */
  scores: number[];
  ms: number;
};

/* Blend chosen by scoring every combination on the tuning questions in eval/dev*.json */
export const DEFAULTS = {
  question: 0.45,
  topic: 0.1,
  words: 0.45,
  /* Emphasis on rarer words when averaging a sentence */
  emphasis: 0.3,
};

export type Settings = typeof DEFAULTS;

/*
 * Whether to answer or refuse: a small logistic regression trained by
 * scripts/train-refusal.ts on the tuning questions.
 */
export const SIGNALS = [
  'score',
  'asked',
  'same',
  'words',
  'topic',
  'stray',
  'anchor',
  'share',
  'lead',
  'length',
  'strong',
] as const;

export type Signals = Record<(typeof SIGNALS)[number], number>;

/* ---------- model ---------- */

export function parseModel(buffer: ArrayBuffer): Model {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'MND1') throw new Error('Not a search model');

  const metaLength = view.getUint32(4, true);
  const decoder = new TextDecoder();
  const meta = JSON.parse(decoder.decode(bytes.subarray(8, 8 + metaLength))) as {
    dims: number;
    count: number;
    bits: 4 | 8;
    vocabBytes: number;
  };

  let offset = 8 + metaLength;
  const tokens = decoder.decode(bytes.subarray(offset, offset + meta.vocabBytes)).split('\n');
  offset += meta.vocabBytes;
  offset += (4 - (offset % 4)) % 4;

  const scales = new Float32Array(buffer, offset, meta.count);
  offset += meta.count * 4;

  const rows = new Float32Array(meta.count * meta.dims);
  const rowBytes = meta.bits === 4 ? Math.ceil(meta.dims / 2) : meta.dims;
  for (let row = 0; row < meta.count; row++) {
    for (let i = 0; i < meta.dims; i++) {
      const packed =
        meta.bits === 4
          ? ((bytes[offset + row * rowBytes + (i >> 1)] >> (i & 1 ? 4 : 0)) & 15) - 8
          : bytes[offset + row * rowBytes + i] - 128;
      rows[row * meta.dims + i] = packed * scales[row];
    }
  }

  return {
    dims: meta.dims,
    tokens: meta.count,
    vocab: new Map(tokens.map((token, index) => [token, index])),
    rows,
  };
}

function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function unit(vector: Float32Array): Float32Array {
  const length = Math.sqrt(dot(vector, vector)) || 1;
  return vector.map((value) => value / length);
}

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));

/* ---------- search ---------- */

type Term = {
  word: string;
  stem: string;
  vector: Float32Array | null;
  /* Rarer words say more about intent */
  weight: number;
};

type Query = Term & { exactOnly: boolean; partial: boolean; alternates: Term[] };

type Ranked = {
  entry: IndexedFact;
  asked: number;
  words: number;
  topic: number;
  score: number;
};

type IndexedFact = {
  fact: Fact;
  position: number;
  terms: Term[];
  /* Words found only in the name of the project or employer */
  nameOnly: Set<string>;
  /* Words searched but not shown in the answer */
  unseen: Set<string>;
  topic: Float32Array | null;
  questions: Array<Float32Array | null>;
  questionStems: Array<Set<string>>;
  display: string[][];
};

const VECTOR_FLOOR = 0.36;
const VECTOR_CEILING = 0.78;
const VECTOR_MAX = 0.86;
const ALTERNATE_WEIGHT = 0.8;
const LIST_WEIGHT = 0.9;
const NAME_WEIGHT = 0.9;
/* Asked about a technology, an answer that never names it is hardly an answer */
const UNSEEN_TECH_WEIGHT = 0.4;
const SAME_QUESTION = 0.72;
const CERTAIN = 0.95;
const STRAY_LIMIT = 0.5;
const EVERYDAY_FLOOR = 0.25;
/* Typical length of a mid-frequency word vector in the model */
const TYPICAL_LENGTH = 80;

const knownTech = new Set([...TECHNOLOGIES, 'reactnative']);
const conceptWords = CONCEPTS.map(([phrase]) => phrase).filter((phrase) => !phrase.includes(' '));

/* Edits needed to turn one word into the other, giving up past the limit */
function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], before[j - 2] + 1);
      }
    }
    if (Math.min(...current) > limit) return limit + 1;
    before = previous;
    previous = current;
  }

  return previous[b.length];
}

function confidence(signals: Signals, hasModel: boolean): number {
  const { bias, weights } = hasModel ? REFUSAL : REFUSAL_KEYWORDS;
  let total = bias;
  SIGNALS.forEach((name, i) => {
    total += weights[i] * signals[name];
  });
  return 1 / (1 + Math.exp(-total));
}

const rewriteTech = (text: string) =>
  TECH_PHRASES.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);

const wordsOf = (text: string) => normalizeWords(rewriteTech(normalize(text)));

/* Each displayed word's terms. "Spring Boot" counts as one technology across both words. */
function displayTerms(words: string[]): string[][] {
  const terms = words.map(wordsOf);
  for (let i = 0; i + 1 < words.length; i++) {
    const together = wordsOf(`${words[i]} ${words[i + 1]}`);
    const joined = together.find((term) => !terms[i].includes(term) && !terms[i + 1].includes(term));
    if (joined && knownTech.has(joined)) {
      terms[i] = [...terms[i], joined];
      terms[i + 1] = [...terms[i + 1], joined];
    }
  }
  return terms;
}

const isFiller = (word: string) => STOPWORDS.has(word) || /^\d$/.test(word);

export class SearchEngine {
  private readonly model: Model | null;
  private readonly settings: Settings;
  private readonly index: IndexedFact[];
  private readonly documentFrequency = new Map<string, number>();
  private readonly cache = new Map<string, Term>();
  private readonly corpusStems = new Set<string>();
  private readonly spellings: string[];
  /* Every listed question, word for word, and the fact that answers it */
  private readonly known = new Map<string, IndexedFact>();
  private readonly everyday: Float32Array[];
  private readonly work: Float32Array[];

  constructor(facts: Fact[], model: Model | null, settings: Partial<Settings> = {}) {
    this.model = model;
    this.settings = { ...DEFAULTS, ...settings };

    const landmarks = (words: string[]) =>
      words
        .map((word) => this.wordVector(word))
        .filter((vector) => vector !== null)
        .map(unit);
    this.everyday = landmarks(EVERYDAY);
    this.work = landmarks(WORK);

    const ownWords = facts.map((fact) => wordsOf(`${fact.match ?? fact.text} ${fact.also ?? ''}`));
    const wordsPerFact = facts.map((fact, position) => [
      ...ownWords[position],
      ...wordsOf(fact.source),
    ]);

    for (const words of wordsPerFact) {
      for (const key of new Set(words.map(stem))) {
        this.documentFrequency.set(key, (this.documentFrequency.get(key) ?? 0) + 1);
        this.corpusStems.add(key);
      }
    }

    this.spellings = [
      ...new Set([...wordsPerFact.flat(), ...conceptWords, ...knownTech]),
    ].filter((word) => word.length >= 5);

    this.index = facts.map((fact, position) => {
      const unique = [...new Set(wordsPerFact[position])].filter((word) => !isFiller(word));
      const own = new Set(ownWords[position]);
      const seen = new Set(wordsOf(`${fact.text} ${fact.source}`));
      const questions = (questionsFor[fact.id] ?? []).map(wordsOf);

      return {
        fact,
        position,
        terms: unique.map((word) => this.term(word)),
        nameOnly: new Set(unique.filter((word) => !own.has(word))),
        unseen: new Set(unique.filter((word) => !seen.has(word))),
        topic: this.sentenceVector(wordsOf(fact.text)),
        questions: questions.map((words) => this.sentenceVector(words)),
        questionStems: questions.map(
          (words) => new Set(words.filter((word) => !isFiller(word)).map(stem)),
        ),
        display: displayTerms(displayWords(fact.text)),
      };
    });

    for (const entry of this.index) {
      for (const question of questionsFor[entry.fact.id] ?? []) {
        this.known.set(wordsOf(question).join(' '), entry);
      }
    }
  }

  get size(): number {
    return this.index.length;
  }

  get hasModel(): boolean {
    return this.model !== null;
  }

  /* One vector per fact, used to place facts with similar meaning near each other */
  factVectors(): Array<Float32Array | null> {
    return this.index.map((entry) => entry.topic);
  }

  search(question: string, options: { typing?: boolean; limit?: number } = {}): SearchResult {
    const started = performance.now();
    const limit = options.limit ?? 3;
    const finish = (result: Omit<SearchResult, 'ms' | 'scores'>, scores: number[] = []) => ({
      ...result,
      scores,
      ms: performance.now() - started,
    });

    const cleaned = rewriteTech(normalize(question));
    const words = normalizeWords(cleaned);
    if (!words.length) return finish({ kind: 'empty', hits: [], missing: [], unsupported: [] });

    if (PRIVATE_PATTERNS.some((pattern) => pattern.test(cleaned))) {
      return finish({ kind: 'private', hits: [], missing: [], unsupported: [] });
    }

    const { queries, missing } = this.parse(words, Boolean(options.typing));
    const general = OVERVIEW_PATTERNS.some((pattern) => pattern.test(cleaned));
    const onlyBroad = !missing.length && queries.every((query) => BROAD.has(query.word));

    /* "Why AI?" is all filler to the rest of the search, but it is a question with an answer */
    const known = this.known.get(words.join(' '));
    if (known && !general && queries.every((query) => GENERIC.has(query.word))) {
      const scores = this.index.map((entry) => (entry === known ? 1 : 0));
      const hit = { fact: known.fact, score: 1, heat: this.heat(known, queries) };
      return finish({ kind: 'found', hits: [hit], missing, unsupported: [] }, scores);
    }

    if (!queries.length && words.some((word) => /^\d+$/.test(word))) {
      return finish({ kind: 'none', hits: [], missing, unsupported: [] });
    }

    if (general || onlyBroad) {
      const aboutWork = /\b(project|projects|portfolio|built|build|flagship|demo)\b/.test(cleaned);
      const hits = (aboutWork || !general ? overviewIds : profileIds)
        .map((id) => this.index.find((entry) => entry.fact.id === id))
        .filter((entry): entry is IndexedFact => Boolean(entry))
        .map((entry) => ({ fact: entry.fact, score: 0, heat: entry.display.map(() => 0) }));
      return finish({ kind: 'overview', hits: hits.slice(0, limit), missing, unsupported: [] });
    }

    if (!queries.length) return finish({ kind: 'none', hits: [], missing, unsupported: [] });

    const { best, ranked } = this.rank(queries);
    const unknown = queries
      .filter((query, position) => !query.partial && best[position] < 0.34 && !GENERIC.has(query.word))
      .sort((a, b) => b.weight - a.weight);
    const unsupported = unknown
      .filter((query) => query.weight >= unknown[0].weight * 0.75)
      .map((query) => query.word);

    const signals = this.signals(queries, best, ranked);
    const vague = queries.length === 1 && GENERIC.has(queries[0].word) && signals.same === 0;
    const elsewhere = signals.stray >= STRAY_LIMIT && signals.same < 0.6;
    const unsure = confidence(signals, this.model !== null) < THRESHOLD;
    if (!known && (vague || elsewhere || unsure)) {
      return finish({ kind: 'none', hits: [], missing, unsupported });
    }

    const scores = this.index.map(() => 0);
    for (const { entry, score } of ranked) scores[entry.position] = clamp(score);

    /* With a certain answer on top, loosely related facts are only noise */
    const share = ranked[0].asked >= CERTAIN ? 0.64 : 0.45;
    const worthy = ranked.filter(({ score }) => score >= ranked[0].score * share);
    const chosen: Ranked[] = [];
    const take = (candidates: Ranked[], onePerPlace: boolean) => {
      for (const candidate of candidates) {
        if (chosen.length >= limit) return;
        const { fact, topic } = candidate.entry;
        const skip = chosen.some(({ entry }) => {
          if (entry.fact.source !== fact.source) return false;
          return onePerPlace || (entry.topic && topic && dot(entry.topic, topic) > 0.88);
        });
        if (!skip) chosen.push(candidate);
      }
    };
    /* A technology is better shown in three places than three times in one */
    if (queries.every((query) => query.exactOnly)) take(worthy, true);
    take(worthy.filter((candidate) => !chosen.includes(candidate)), false);
    chosen.sort((a, b) => b.score - a.score);

    return finish(
      {
        kind: 'found',
        hits: chosen.map(({ entry, score }) => ({
          fact: entry.fact,
          score: clamp(score),
          heat: this.heat(entry, queries),
        })),
        missing,
        unsupported,
      },
      scores,
    );
  }

  /* Ungated view of a question, for training the refusal step */
  probe(question: string): { signals: Signals; facts: Fact[] } | null {
    const words = wordsOf(question);
    const { queries } = this.parse(words, false);
    if (!queries.length) return null;
    const { best, ranked } = this.rank(queries);
    return {
      signals: this.signals(queries, best, ranked),
      facts: ranked.slice(0, 3).map(({ entry }) => entry.fact),
    };
  }

  /* ---------- ranking ---------- */

  private signals(queries: Query[], best: number[], ranked: Ranked[]): Signals {
    const total = queries.reduce((sum, query) => sum + query.weight, 0) || 1;
    const supported = queries.reduce((sum, query, i) => sum + query.weight * best[i], 0);
    const [top] = ranked;

    return {
      score: top.score,
      asked: top.asked,
      same: clamp((top.asked - 0.6) / 0.4),
      words: top.words,
      topic: top.topic,
      stray: Math.max(
        0,
        ...queries.map((query, i) => (best[i] < 0.5 && !query.partial ? this.everydayMargin(query) : 0)),
      ),
      anchor: Math.max(0, ...queries.map((query, i) => query.weight * best[i])),
      share: supported / total,
      lead: top.score - (ranked[3]?.score ?? 0),
      length: Math.log(queries.length),
      strong: Math.min(3, best.filter((value) => value >= 0.75).length) / 3,
    };
  }

  private rank(queries: Query[]): { best: number[]; ranked: Ranked[] } {
    const totalWeight = queries.reduce((sum, query) => sum + query.weight, 0);
    const questionVector = this.sentenceVector(queries.map((query) => query.word));
    const stems = queries.map((query) => query.stem);
    const onlyTech = queries.every((query) => query.exactOnly);
    const best = queries.map(() => 0);

    const ranked = this.index.map((entry) => {
      let sum = 0;
      queries.forEach((query, position) => {
        const support = this.support(query, entry.terms, entry);
        best[position] = Math.max(best[position], support);
        sum += query.weight * support;
      });
      const words = totalWeight ? sum / totalWeight : 0;

      const topic = questionVector && entry.topic ? this.ramp(dot(questionVector, entry.topic)) : 0;

      let asked = 0;
      entry.questions.forEach((vector, position) => {
        const meaning = questionVector && vector ? this.ramp(dot(questionVector, vector)) : 0;
        const known = entry.questionStems[position];
        const shared = stems.filter((item) => known.has(item)).length;
        const overlap = shared / Math.max(stems.length, known.size, 1);
        asked = Math.max(asked, Math.max(meaning, overlap));
      });

      const { settings } = this;
      const blended = this.model
        ? settings.question * asked + settings.topic * topic + settings.words * words
        : 0.35 * asked + 0.65 * words;
      /* A near-identical question is strong evidence even when its wording is all filler */
      const score = onlyTech
        ? /* A named technology is either there or it is not */
          0.86 * words + 0.14 * (asked >= SAME_QUESTION ? asked : 0)
        : Math.max(blended, asked >= SAME_QUESTION ? asked * 0.85 : 0);

      return {
        entry,
        asked,
        words,
        topic,
        /* A list is weaker evidence, unless it answers exactly this question */
        score: entry.fact.list && !onlyTech && asked < CERTAIN ? score * LIST_WEIGHT : score,
      };
    });

    ranked.sort((a, b) => b.score - a.score);
    return { best, ranked };
  }

  private ramp(cosine: number): number {
    return clamp((cosine - 0.2) / 0.7);
  }

  private support(query: Query, terms: Term[], entry?: IndexedFact): number {
    const listed = entry?.fact.list ?? false;
    let best = 0;
    let related = 0;

    for (const term of terms) {
      let match = this.similarity(query, term, query.exactOnly || listed, query.partial);
      if (entry?.nameOnly.has(term.word)) match *= NAME_WEIGHT;
      if (query.exactOnly && entry?.unseen.has(term.word)) match *= UNSEEN_TECH_WEIGHT;
      best = Math.max(best, match);
      if (best >= 1) return 1;
      for (const alternate of query.alternates) {
        if (this.similarity(alternate, term, true, false) >= 1) {
          related += 1;
          break;
        }
      }
    }

    /* Several related words together are better evidence than one */
    if (related) {
      const bonus = listed ? 0 : 0.05 * (related - 1);
      best = Math.max(best, Math.min(0.96, ALTERNATE_WEIGHT + bonus));
    }
    return best;
  }

  private similarity(a: Term, b: Term, exactOnly: boolean, partial: boolean): number {
    if (a.word === b.word || a.stem === b.stem) return 1;
    if (partial && a.word.length >= 2 && b.word.startsWith(a.word)) {
      return 0.55 + 0.45 * (a.word.length / b.word.length);
    }
    if (exactOnly || !a.vector || !b.vector) return 0;
    const cosine = dot(a.vector, b.vector);
    return clamp((cosine - VECTOR_FLOOR) / (VECTOR_CEILING - VECTOR_FLOOR)) * VECTOR_MAX;
  }

  private heat(entry: IndexedFact, queries: Query[]): number[] {
    const content = entry.display.map((parts) => parts.filter((part) => !isFiller(part)));
    const direct = content.map((parts) =>
      Math.max(
        0,
        ...parts.map((part) => {
          const target = [this.term(part)];
          return Math.max(0, ...queries.map((query) => this.support(query, target)));
        }),
      ),
    );
    if (Math.max(0, ...direct) >= 0.5) return direct;

    /* Matched as a whole question, so mark the words that name what the fact is about */
    const named = new Set(wordsOf(entry.fact.label).filter((word) => !isFiller(word)).map(stem));
    const essence = content.map((parts) => (parts.some((part) => named.has(stem(part))) ? 0.6 : 0));
    if (essence.some(Boolean)) return essence;

    const question = this.sentenceVector(queries.map((query) => query.word));
    if (!question) return direct;
    const closeness = content.map((parts) =>
      Math.max(
        0,
        ...parts.map((part) => {
          const { vector } = this.term(part);
          return vector && !GENERIC.has(part) ? dot(question, vector) : 0;
        }),
      ),
    );
    const bar = [...closeness].sort((x, y) => y - x)[1] ?? 0;
    return closeness.map((value) => (value > 0 && value >= bar ? 0.6 : 0));
  }

  /* ---------- question parsing ---------- */

  private parse(words: string[], typing: boolean): { queries: Query[]; missing: string[] } {
    const queries: Query[] = [];
    const missing: string[] = [];
    const isPartial = (position: number) => typing && position === words.length - 1;
    const spelled = words.map((word, position) =>
      isPartial(position) ? word : this.correct(word),
    );
    const expansions = this.concepts(spelled);

    spelled.forEach((raw, position) => {
      const word = TECH_ALIASES[raw] ?? raw;
      const partial = isPartial(position);
      if (isFiller(word)) return;

      if (knownTech.has(word)) {
        if (!this.corpusStems.has(stem(word))) {
          if (partial && this.startsSomething(word)) return;
          const name = TECH_NAMES[word] ?? word;
          if (!missing.includes(name)) missing.push(name);
          return;
        }
        queries.push({ ...this.term(word), exactOnly: true, partial, alternates: [] });
        return;
      }

      queries.push({
        ...this.term(word),
        exactOnly: false,
        partial,
        alternates: (expansions.get(position) ?? []).map((item) => this.term(item)),
      });
    });

    return { queries, missing };
  }

  /* Fix likely typos, but leave real English words alone */
  private correct(word: string): string {
    if (word.length < 7 || /\d/.test(word) || this.model?.vocab.has(word)) return word;
    if (TECH_ALIASES[word] || knownTech.has(word) || this.corpusStems.has(stem(word))) return word;

    const limit = word.length >= 9 ? 2 : 1;
    let bestWord = word;
    let bestDistance = limit + 1;
    for (const candidate of this.spellings) {
      if (candidate[0] !== word[0]) continue;
      const distance = editDistance(word, candidate, limit);
      if (distance > 1 && candidate.slice(0, 3) !== word.slice(0, 3)) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestWord = candidate;
      }
    }
    return bestWord;
  }

  /* Related terms for each word, from the concept table */
  private concepts(words: string[]): Map<number, string[]> {
    const found = new Map<number, string[]>();
    const stems = words.map(stem);

    for (const [phrase, related] of CONCEPTS) {
      const parts = phrase.split(' ').map(stem);
      for (let start = 0; start + parts.length <= stems.length; start++) {
        if (!parts.every((part, offset) => stems[start + offset] === part)) continue;
        const items = related.split(' ');
        for (let offset = 0; offset < parts.length; offset++) {
          const position = start + offset;
          found.set(position, [...(found.get(position) ?? []), ...items]);
        }
      }
    }

    return found;
  }

  private startsSomething(prefix: string): boolean {
    for (const key of this.corpusStems) if (key !== prefix && key.startsWith(prefix)) return true;
    return false;
  }

  /* How much closer a word is to everyday life than to anything about work */
  private everydayMargin(term: Term): number {
    const { vector } = term;
    if (!vector || GENERIC.has(term.word)) return 0;
    const closest = (vectors: Float32Array[]) =>
      Math.max(0, ...vectors.map((item) => dot(vector, item)));
    const everyday = closest(this.everyday);
    return everyday >= EVERYDAY_FLOOR ? Math.max(0, everyday - closest(this.work)) : 0;
  }

  /* ---------- vectors ---------- */

  private term(word: string): Term {
    const cached = this.cache.get(word);
    if (cached) return cached;

    const raw = this.wordVector(word);
    const length = raw ? Math.sqrt(dot(raw, raw)) : 0;
    const frequency = this.documentFrequency.get(stem(word)) ?? 0;
    const rarity = Math.log(1 + (60 - Math.min(frequency, 59) + 0.5) / (frequency + 0.5)) / 4.5;
    const informative = raw ? clamp(length / TYPICAL_LENGTH, 0.1, 1.5) : 1;

    const term: Term = {
      word,
      stem: stem(word),
      vector: raw ? unit(raw) : null,
      weight: GENERIC.has(word) ? 0.3 : informative * (0.5 + 0.5 * Math.min(1, rarity)),
    };
    this.cache.set(word, term);
    return term;
  }

  /* Sum of the word's pieces. Rarer pieces are longer, so they count for more. */
  private wordVector(word: string): Float32Array | null {
    if (!this.model) return null;
    const ids = pieces(word, this.model.vocab);
    if (!ids.length) return null;
    const { dims, rows } = this.model;
    const sum = new Float32Array(dims);
    for (const id of ids) for (let i = 0; i < dims; i++) sum[i] += rows[id * dims + i];
    return sum;
  }

  private sentenceVector(words: string[]): Float32Array | null {
    if (!this.model) return null;
    const content = words.filter((word) => !isFiller(word));
    const sum = new Float32Array(this.model.dims);
    let used = 0;
    for (const word of content.length ? content : words) {
      const vector = this.wordVector(word);
      if (!vector) continue;
      const length = Math.sqrt(dot(vector, vector));
      const scale = (length / TYPICAL_LENGTH) ** this.settings.emphasis;
      for (let i = 0; i < sum.length; i++) sum[i] += vector[i] * scale;
      used += 1;
    }
    return used ? unit(sum) : null;
  }
}
