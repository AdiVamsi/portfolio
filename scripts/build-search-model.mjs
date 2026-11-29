/*
 * Shrinks an open embedding model into the small file the homepage search loads.
 * Rerun only to change the model: node scripts/build-search-model.mjs
 *
 * Source: minishlab/potion-base-4M (MIT), pinned by revision and checksum below.
 * Steps: keep the most frequent tokens plus every token this site uses, then quantize.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { facts } from '../lib/evidence.ts';
import { questionsFor } from '../lib/mind/questions.ts';
import { pieces, normalizeWords } from '../lib/mind/tokenizer.ts';
import { CONCEPTS, EVERYDAY, WORK } from '../lib/mind/vocabulary.ts';

const REVISION = '9b3cff412d30be9ae8603fe10224c224f3401869';
const BASE = `https://huggingface.co/minishlab/potion-base-4M/resolve/${REVISION}`;
const CHECKSUMS = {
  'model.safetensors': '8a7140edd17ffab30ddcff1135eda127df57abfae856203dbd7b3d061295c31a',
  'tokenizer.json': 'e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50',
};

const FREQUENT_TOKENS = Number(process.env.TOKENS ?? 8000);
const BITS = Number(process.env.BITS ?? 4);
const OUT = new URL(process.env.OUT ?? '../public/mind/', import.meta.url);

async function download(name) {
  const response = await fetch(`${BASE}/${name}`);
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== CHECKSUMS[name]) throw new Error(`${name}: checksum mismatch ${digest}`);
  return bytes;
}

const [model, tokenizerJson] = await Promise.all(Object.keys(CHECKSUMS).map(download));

const headerLength = Number(model.readBigUInt64LE(0));
const header = JSON.parse(model.subarray(8, 8 + headerLength).toString());
const tensor = header.embeddings;
const dims = tensor.shape[1];
const raw = model.subarray(
  8 + headerLength + tensor.data_offsets[0],
  8 + headerLength + tensor.data_offsets[1],
);
const source = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));

const fullVocab = new Map(Object.entries(JSON.parse(tokenizerJson.toString()).model.vocab));
const needed = new Set();
const siteText = [
  ...facts.map((fact) => `${fact.text} ${fact.source} ${fact.also ?? ''}`),
  ...Object.values(questionsFor).flat(),
  ...CONCEPTS.flat(),
  ...EVERYDAY,
  ...WORK,
];
for (const word of siteText.flatMap(normalizeWords)) {
  for (const id of pieces(word, fullVocab)) needed.add(id);
}

const kept = [...fullVocab.entries()]
  .filter(([token, id]) => (id < FREQUENT_TOKENS || needed.has(id)) && /^(##)?[a-z0-9]+$/.test(token))
  .sort((a, b) => a[1] - b[1]);

const levels = BITS === 4 ? 7 : 127;
const scales = new Float32Array(kept.length);
const rowBytes = BITS === 4 ? Math.ceil(dims / 2) : dims;
const data = new Uint8Array(kept.length * rowBytes);

kept.forEach(([, id], row) => {
  const vector = source.subarray(id * dims, (id + 1) * dims);
  let peak = 0;
  for (const value of vector) peak = Math.max(peak, Math.abs(value));
  const scale = peak / levels || 1;
  scales[row] = scale;
  for (let i = 0; i < dims; i++) {
    const q = Math.max(-levels, Math.min(levels, Math.round(vector[i] / scale)));
    if (BITS === 4) data[row * rowBytes + (i >> 1)] |= (q + 8) << (i & 1 ? 4 : 0);
    else data[row * rowBytes + i] = q + 128;
  }
});

const vocabBytes = Buffer.from(kept.map(([token]) => token).join('\n'));
const meta = Buffer.from(
  JSON.stringify({ dims, count: kept.length, bits: BITS, vocabBytes: vocabBytes.length }),
);
const pad = (length) => Buffer.alloc((4 - (length % 4)) % 4);
const lead = Buffer.alloc(8);
lead.write('MND1', 0);
lead.writeUInt32LE(meta.length, 4);

const file = Buffer.concat([
  lead,
  meta,
  vocabBytes,
  pad(lead.length + meta.length + vocabBytes.length),
  Buffer.from(scales.buffer),
  Buffer.from(data.buffer),
]);

const hash = createHash('sha256').update(file).digest('hex').slice(0, 10);
const name = `model-${hash}.bin`;

mkdirSync(OUT, { recursive: true });
for (const old of readdirSync(OUT)) if (/^model-.*\.bin$/.test(old)) rmSync(new URL(old, OUT));
writeFileSync(new URL(name, OUT), file);
writeFileSync(
  new URL('manifest.json', process.env.OUT ? OUT : new URL('../lib/mind/', import.meta.url)),
  `${JSON.stringify(
    {
      file: name,
      bytes: file.length,
      dims,
      tokens: kept.length,
      bits: BITS,
      source: 'minishlab/potion-base-4M',
      revision: REVISION,
    },
    null,
    2,
  )}\n`,
);

console.log(`${name}: ${kept.length} tokens, ${dims} dims, ${BITS}-bit, ${(file.length / 1024).toFixed(0)} KB`);
