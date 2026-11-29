/*
 * Scores the homepage search on every build and writes the numbers the page shows.
 * Fails the build if the search gets clearly worse. Run: npm run eval:search
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { facts } from '../lib/evidence.ts';
import { parseModel, SearchEngine, type SearchResult } from '../lib/mind/engine.ts';

type Question = { q: string; expect: string[]; field?: 'source' };
type QuestionSet = {
  answerable: Question[];
  offTopic: string[];
  notListed: Array<{ q: string; term: string }>;
};
type Score = { passed: number; total: number };

const root = new URL('../', import.meta.url);
const read = <T>(path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8')) as T;

const manifest = read<{ file: string }>('lib/mind/manifest.json');
const bytes = readFileSync(new URL(`public/mind/${manifest.file}`, root));
const engine = new SearchEngine(
  facts,
  parseModel(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  ),
);

const names = readdirSync(new URL('eval/', root)).filter((name) => name.endsWith('.json'));
const sets = names.map((name) => ({ name, data: read<QuestionSet>(`eval/${name}`) }));

const supports = (question: Question, fact: (typeof facts)[number]) =>
  question.expect.some((phrase) =>
    (question.field === 'source' ? fact.source : fact.text)
      .toLowerCase()
      .includes(phrase.toLowerCase()),
  );

/* A question whose evidence was edited off the site is no longer a fair question */
const isFair = (question: Question) => facts.some((fact) => supports(question, fact));

/* Nor is asking for a technology to be missing once the site lists it */
const stillUnlisted = (term: string) =>
  !facts.some((fact) =>
    new RegExp(`(^|[^a-z0-9])${term.replace(/[^a-z0-9 ]/gi, '\\$&')}($|[^a-z0-9])`, 'i').test(fact.text),
  );

const answered = (question: Question, result: SearchResult) =>
  result.hits.some((hit) => supports(question, hit.fact));

const empty = (): Score => ({ passed: 0, total: 0 });
const add = (score: Score, passed: boolean) => {
  score.total += 1;
  if (passed) score.passed += 1;
};

const published = empty();
const regression = empty();
const refused = empty();
const unlisted = empty();
const failures: string[] = [];

for (const { name, data } of sets) {
  const heldOut = name === 'held-out.json';
  for (const question of data.answerable.filter(isFair)) {
    const passed = answered(question, engine.search(question.q));
    add(heldOut ? published : regression, passed);
    if (!passed) failures.push(`${name}: ${question.q}`);
  }
  for (const q of data.offTopic) {
    const passed = ['none', 'private'].includes(engine.search(q).kind);
    add(refused, passed);
    if (!passed) failures.push(`${name}: answered off-topic "${q}"`);
  }
  for (const { q, term } of data.notListed.filter((item) => stillUnlisted(item.term))) {
    const passed = engine.search(q).missing.some((item) => item.toLowerCase() === term);
    add(unlisted, passed);
    if (!passed) failures.push(`${name}: did not flag "${term}"`);
  }
}

const report = { facts: engine.size, published, regression, refused, unlisted };
writeFileSync(
  new URL('lib/mind/eval-report.json', root),
  `${JSON.stringify(report, null, 2)}\n`,
);

const show = (label: string, { passed, total }: Score) =>
  console.log(`  ${label.padEnd(34)} ${passed}/${total}  ${((100 * passed) / total).toFixed(0)}%`);
console.log(`Search check on ${engine.size} facts`);
show('published questions, not trained on', published);
show('tuning questions', regression);
show('off-topic questions refused', refused);
show('unlisted technologies flagged', unlisted);
if (process.argv.includes('-v')) console.log(failures.map((item) => `    ${item}`).join('\n'));

const floors: Array<[string, Score, number]> = [
  ['published questions', published, 0.8],
  ['tuning questions', regression, 0.85],
  ['off-topic refusals', refused, 0.85],
  ['unlisted technologies', unlisted, 0.95],
];
const broken = floors.filter(([, { passed, total }, floor]) => total > 0 && passed / total < floor);
if (broken.length) {
  for (const [label, , floor] of broken) console.error(`Search check failed: ${label} below ${floor * 100}%`);
  process.exit(1);
}
