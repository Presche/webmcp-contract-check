import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { checkCases, diffTools, gateContract, readTools } from '../src/contracts.ts';

function fixture(name: string) {
  return JSON.parse(readFileSync(new URL('../fixtures/' + name + '.json', import.meta.url), 'utf8'));
}

test('accepts a recorded call matching the input and output contract', () => {
  assert.deepEqual(checkCases(fixture('baseline'), fixture('passing')), { checked: 1, findings: [] });
});

test('pinpoints a nested output regression', () => {
  const { findings } = checkCases(fixture('baseline'), fixture('regression'));
  assert.equal(findings.length, 1);
  assert.equal(findings[0].path, '$/cases/0/output/items/0/available');
});

test('reports missing input and unexpected output with escaped paths', () => {
  const run = fixture('passing');
  run.cases[0].input = {};
  run.cases[0].output['unexpected/~'] = true;
  const { findings } = checkCases(fixture('baseline'), run);
  assert.deepEqual(findings.map(item => item.path), ['$/cases/0/input/limit', '$/cases/0/output/unexpected~1~0']);
});

test('does not accept an unrecognized schema keyword', () => {
  const manifest = fixture('baseline');
  manifest.tools[0].inputSchema['$ref'] = '#/$defs/input';
  assert.throws(() => readTools(manifest), /unsupported JSON Schema keyword/);
});

test('rejects duplicate tool names instead of overwriting the first registration', () => {
  const manifest = fixture('baseline');
  manifest.tools.push(manifest.tools[0]);
  assert.throws(() => readTools(manifest), /duplicate tool/);
});

test('treats a missing output schema as unverified', () => {
  const manifest = fixture('baseline');
  delete manifest.tools[0].outputSchema;
  assert.equal(checkCases(manifest, fixture('passing')).findings[0].message, 'output schema is absent from the manifest');
});

test('ignores display descriptions, object ordering and required ordering when comparing schemas', () => {
  const baseline = fixture('baseline');
  const edited = fixture('baseline');
  const item = edited.tools[0].outputSchema.properties.items.items;
  item.required.reverse();
  item.properties = { available: item.properties.available, id: item.properties.id };
  item.description = 'Updated text';
  assert.deepEqual(diffTools(baseline, edited), { compared: 1, added: [], findings: [] });
});

test('flags removal and schema changes and names additions', () => {
  const baseline = fixture('baseline');
  baseline.tools.push({ name: 'old_tool', inputSchema: true, outputSchema: true });
  const edited = fixture('baseline');
  edited.tools[0].outputSchema = null;
  edited.tools.push({ name: 'new_tool', inputSchema: true, outputSchema: true });
  const report = diffTools(baseline, edited);
  assert.deepEqual(report.added, ['new_tool']);
  assert.deepEqual(report.findings.map(item => item.path), ['$/tools/list_catalog_items/outputSchema', '$/tools/old_tool']);
});

test('reports the last tool being removed, including when no calls were recorded', () => {
  const baseline = fixture('baseline');
  const empty = { tools: [], cases: [] };
  const expected = [{ tool: 'list_catalog_items', path: '$/tools/list_catalog_items', message: 'tool removed' }];
  assert.deepEqual(diffTools(baseline, empty).findings, expected);
  assert.deepEqual(gateContract(baseline, empty).findings, expected);
  assert.throws(() => diffTools(empty, baseline), /expected at least one tool/);
});

test('gates existing calls and checks exercised additions against their current contracts', () => {
  const baseline = fixture('baseline');
  const capture = { ...fixture('baseline'), ...fixture('passing') };
  capture.tools.push({ name: 'sample', inputSchema: true, outputSchema: { type: 'boolean' } });
  capture.cases.push({ tool: 'sample', input: {}, output: true });
  assert.deepEqual(gateContract(baseline, capture), { compared: 1, added: ['sample'], checked: 2, findings: [] });
  capture.cases[1].output = 'yes';
  assert.equal(gateContract(baseline, capture).findings[0].path, '$/cases/1/output');
});

test('fails when a baseline tool has no replay and preserves its baseline output schema for replay', () => {
  const baseline = fixture('baseline');
  const capture = { ...fixture('baseline'), ...fixture('regression') };
  capture.tools[0].outputSchema = true;
  const { findings } = gateContract(baseline, capture);
  assert.deepEqual(findings.map(item => item.path), [
    '$/tools/list_catalog_items/outputSchema', '$/cases/0/output/items/0/available',
  ]);
  capture.cases = [];
  assert.equal(gateContract(baseline, capture).findings[1].message, 'no recorded invocation for baseline tool');
});
