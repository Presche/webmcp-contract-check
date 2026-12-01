import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { checkCases } from '../src/contracts.ts';

const fixture = (name: string) => JSON.parse(readFileSync(new URL('../fixtures/' + name + '.json', import.meta.url), 'utf8'));
const manifest = fixture('baseline');
const seed = fixture('passing').cases[0];
const input = { cases: Array.from({ length: 10000 }, () => seed) };
checkCases(manifest, input);
const samples = Array.from({ length: 5 }, () => {
  const start = performance.now();
  const result = checkCases(manifest, input);
  assert.deepEqual(result, { checked: input.cases.length, findings: [] });
  return performance.now() - start;
}).sort((a, b) => a - b);
console.log(JSON.stringify({
  platform: process.platform,
  node: process.version,
  casesPerRound: input.cases.length,
  repetitions: samples.length,
  milliseconds: samples.map(value => Number(value.toFixed(2))),
  medianMs: Number(samples[2].toFixed(2)),
}, null, 2));
