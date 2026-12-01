import { readFile } from 'node:fs/promises';
import { checkCases, diffTools, gateContract } from './contracts.ts';

const commands = new Map<string, typeof checkCases | typeof diffTools | typeof gateContract>([
  ['verify', checkCases],
  ['diff', diffTools],
  ['gate', gateContract],
]);

async function main() {
  const [mode, baselinePath, comparisonPath, ...rest] = process.argv.slice(2);
  const command = commands.get(mode);
  if (!command || !baselinePath || !comparisonPath || rest.length) {
    throw new Error('Usage: webmcp-contract-check <verify|diff|gate> <baseline.json> <evidence.json>');
  }
  const [baseline, comparison] = await Promise.all(
    [baselinePath, comparisonPath].map(async path => {
      try {
        return JSON.parse(await readFile(path, 'utf8'));
      } catch (error) {
        throw new Error(path + ': ' + (error instanceof Error ? error.message : String(error)));
      }
    }),
  );
  const result = command(baseline, comparison);
  process.stdout.write(JSON.stringify({ mode, ...result }, null, 2) + '\n');
  if (result.findings.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
});
