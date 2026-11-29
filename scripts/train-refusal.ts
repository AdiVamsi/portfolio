/*
 * Fits the answer-or-refuse step on the tuning questions and writes lib/mind/refusal.ts.
 * Never reads eval/held-out.json. Run: node scripts/train-refusal.ts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { facts } from '../lib/evidence.ts';
import { parseModel, SearchEngine, SIGNALS, type Signals } from '../lib/mind/engine.ts';

type Question = { q: string; expect: string[]; field?: 'source' };
type QuestionSet = { answerable: Question[]; offTopic: string[] };

const root = new URL('../', import.meta.url);
const modelDir = new URL(process.env.MODEL_DIR ?? 'public/mind/', root);
const modelFile = readdirSync(modelDir).find((name) => name.endsWith('.bin'));
if (!modelFile) throw new Error('No model file');
const bytes = readFileSync(new URL(modelFile, modelDir));
const model = parseModel(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
);

const sets = readdirSync(new URL('eval/', root))
  .filter((name) => name.startsWith('dev'))
  .map((name) => JSON.parse(readFileSync(new URL(`eval/${name}`, root), 'utf8')) as QuestionSet);

const passes = (question: Question, found: typeof facts) =>
  found.some((fact) =>
    question.expect.some((phrase) =>
      (question.field === 'source' ? fact.source : fact.text)
        .toLowerCase()
        .includes(phrase.toLowerCase()),
    ),
  );

type Sample = { x: number[]; y: 0 | 1; q: string };

function samples(engine: SearchEngine): Sample[] {
  const rows: Sample[] = [];
  const vector = (signals: Signals) => SIGNALS.map((name) => signals[name]);
  for (const set of sets) {
    for (const question of set.answerable) {
      const probe = engine.probe(question.q);
      /* A wrong top three should neither teach answering nor refusing */
      if (probe && passes(question, probe.facts)) {
        rows.push({ x: vector(probe.signals), y: 1, q: question.q });
      }
    }
    for (const q of set.offTopic) {
      const probe = engine.probe(q);
      if (probe) rows.push({ x: vector(probe.signals), y: 0, q });
    }
  }
  return rows;
}

function fit(rows: Sample[], steps = 6000, rate = 0.15, decay = 0.004) {
  const size = SIGNALS.length;
  const weights = new Array<number>(size).fill(0);
  let bias = 0;
  const positives = rows.filter((row) => row.y === 1).length;
  const balance = [rows.length / (2 * (rows.length - positives)), rows.length / (2 * positives)];

  for (let step = 0; step < steps; step++) {
    const gradient = new Array<number>(size).fill(0);
    let biasGradient = 0;
    for (const { x, y } of rows) {
      const z = bias + x.reduce((sum, value, i) => sum + value * weights[i], 0);
      const error = (1 / (1 + Math.exp(-z)) - y) * balance[y];
      x.forEach((value, i) => {
        gradient[i] += error * value;
      });
      biasGradient += error;
    }
    for (let i = 0; i < size; i++) {
      weights[i] -= rate * (gradient[i] / rows.length + decay * weights[i]);
    }
    bias -= (rate * biasGradient) / rows.length;
  }

  const round = (value: number) => Number(value.toFixed(4));
  return { bias: round(bias), weights: weights.map(round) };
}

const predict = (fitted: ReturnType<typeof fit>, x: number[]) =>
  1 / (1 + Math.exp(-(fitted.bias + x.reduce((sum, v, i) => sum + v * fitted.weights[i], 0))));

function crossValidate(rows: Sample[], folds = 8) {
  const scored = rows.map((row) => ({ ...row, p: 0 }));
  for (let fold = 0; fold < folds; fold++) {
    const fitted = fit(rows.filter((_, i) => i % folds !== fold));
    scored.forEach((row, i) => {
      if (i % folds === fold) row.p = predict(fitted, row.x);
    });
  }
  return scored;
}

const withModel = samples(new SearchEngine(facts, model));
const keywords = samples(new SearchEngine(facts, null));
const scored = crossValidate(withModel);

console.log('threshold  answered  refused   (cross-validated)');
for (const threshold of [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65]) {
  const yes = scored.filter((row) => row.y === 1);
  const no = scored.filter((row) => row.y === 0);
  console.log(
    `  ${threshold.toFixed(2)}    ${yes.filter((r) => r.p >= threshold).length}/${yes.length}    ${
      no.filter((r) => r.p < threshold).length
    }/${no.length}`,
  );
}
if (process.argv.includes('-v')) {
  console.log('wrongly refused:', scored.filter((r) => r.y === 1 && r.p < 0.5).map((r) => r.q));
  console.log('wrongly answered:', scored.filter((r) => r.y === 0 && r.p >= 0.5).map((r) => r.q));
}

const threshold = Number(process.env.THRESHOLD ?? 0.45);
const line = (fitted: ReturnType<typeof fit>) =>
  `{\n  bias: ${fitted.bias},\n  weights: [${fitted.weights.join(', ')}],\n}`;
writeFileSync(
  new URL('lib/mind/refusal.ts', root),
  `/* Written by scripts/train-refusal.ts. Weights follow the order of SIGNALS in engine.ts. */
export const THRESHOLD = ${threshold};

export const REFUSAL = ${line(fit(withModel))};

/* Used while the embedding model is still loading */
export const REFUSAL_KEYWORDS = ${line(fit(keywords))};
`,
);
