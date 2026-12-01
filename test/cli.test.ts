import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('gate reports JSON findings with exit 1, clean replay with exit 0 and malformed input with exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'webmcp-contract-check-'));
  const evidence = join(dir, 'evidence.json');
  const baseline = JSON.parse(readFileSync(join(root, 'fixtures', 'baseline.json'), 'utf8'));
  const transcript = JSON.parse(readFileSync(join(root, 'fixtures', 'passing.json'), 'utf8'));
  try {
    const run = (capture: unknown) => {
      writeFileSync(evidence, JSON.stringify(capture));
      const result = spawnSync(process.execPath, [
        '--experimental-strip-types', '--disable-warning=ExperimentalWarning', 'src/cli.ts',
        'gate', 'fixtures/baseline.json', evidence,
      ], { cwd: root, encoding: 'utf8', timeout: 10_000 });
      if (result.error) throw result.error;
      return result;
    };
    const clean = run({ ...baseline, ...transcript });
    assert.equal(clean.status, 0, clean.stderr);
    assert.deepEqual(JSON.parse(clean.stdout).findings, []);

    const removed = run({ tools: [], cases: [] });
    assert.equal(removed.status, 1, removed.stderr);
    assert.equal(JSON.parse(removed.stdout).findings[0].message, 'tool removed');

    const malformed = run({ tools: [], cases: 'invalid' });
    assert.equal(malformed.status, 2, malformed.stderr);
    assert.match(malformed.stderr, /\$\/cases: expected an array/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
