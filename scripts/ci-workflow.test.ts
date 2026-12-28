// @vitest-environment node
// ci.yml's `ci` job is the one check that a merge waits for, so a job that it lets through unrun is a
// change nobody tested. This runs that job's script, as it is in the workflow, on made-up results.
// It needs bash and jq, which GitHub's runners and a Mac have.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf-8');

/** One job's YAML: from its name to the next key indented by two spaces. */
const job = (name: string) => {
  const start = workflow.indexOf(`\n  ${name}:\n`);
  expect(start, name).toBeGreaterThan(-1);
  const rest = workflow.slice(start + 1);
  const end = rest.slice(1).search(/^ {2}[\w-]+:\s*$/m);
  return end < 0 ? rest : rest.slice(0, end + 1);
};

const gate = job('ci');
/** The `run: |` block of the gate's only step, without its indent. */
const script = gate
  .slice(gate.indexOf('        run: |\n') + '        run: |\n'.length)
  .replace(/^ {10}/gm, '');

type Result = 'success' | 'failure' | 'cancelled' | 'skipped';
interface Needs {
  changes?: Result;
  quality?: Result;
  test?: Result;
  e2e?: Result;
  /** What `changes` said. A job that failed has no outputs. */
  outputs?: Record<string, string>;
}

function run({
  changes = 'success',
  quality = 'success',
  test = 'success',
  e2e = 'success',
  outputs = { test: 'true', e2e: 'true' },
}: Needs) {
  const NEEDS = JSON.stringify({
    changes: { result: changes, outputs },
    quality: { result: quality, outputs: {} },
    test: { result: test, outputs: {} },
    e2e: { result: e2e, outputs: {} },
  });
  const { status, stdout } = spawnSync('bash', ['-c', script], {
    env: { PATH: process.env['PATH'], NEEDS },
    encoding: 'utf-8',
  });
  return { passed: status === 0, stdout };
}

it('finds the script', () => {
  expect(script).toContain('for job in $(jq -r');
  expect(script.trimEnd().endsWith('exit "$failed"')).toBe(true);
});

it('always runs, and waits for every other job', () => {
  expect(gate).toContain('if: ${{ always() }}');
  const others = [...workflow.slice(workflow.indexOf('\njobs:\n')).matchAll(/^ {2}([\w-]+):\s*$/gm)]
    .map((match) => match[1]!)
    .filter((name) => name !== 'ci');
  expect(others).toEqual(['changes', 'quality', 'test', 'e2e']);
  expect(gate).toContain(`needs: [${others.join(', ')}]`);
});

it('skips a job only on the word of `changes`', () => {
  expect(job('test')).toContain("if: ${{ needs.changes.outputs.test == 'true' }}");
  expect(job('e2e')).toContain("if: ${{ needs.changes.outputs.e2e == 'true' }}");
  expect(job('quality')).not.toMatch(/^ {4}(if|needs):/m);
  expect(job('changes')).not.toMatch(/^ {4}(if|needs):/m);
});

it('runs everything for any event but a pull request', () => {
  expect(job('changes')).toContain('if [ "$EVENT_NAME" != pull_request ]; then args+=(--main); fi');
});

it('passes when every job succeeded', () => {
  expect(run({}).passed).toBe(true);
});

it('passes when a job was skipped because `changes` said so', () => {
  const noBrowser = run({ e2e: 'skipped', outputs: { test: 'true', e2e: 'false' } });
  expect(noBrowser.passed).toBe(true);
  expect(noBrowser.stdout).toContain('e2e: not needed');
  expect(noBrowser.stdout).toContain('test: success');
  const qualityOnly = { test: 'false', e2e: 'false' };
  expect(run({ test: 'skipped', e2e: 'skipped', outputs: qualityOnly }).passed).toBe(true);
});

it.each<[string, Needs]>([
  ['quality failed', { quality: 'failure' }],
  ['test failed', { test: 'failure' }],
  ['e2e failed', { e2e: 'failure' }],
  ['changes failed', { changes: 'failure', outputs: {} }],
  ['a job was cancelled', { e2e: 'cancelled' }],
  ['quality was cancelled', { quality: 'cancelled' }],
  ['changes was cancelled', { changes: 'cancelled', outputs: {}, test: 'skipped', e2e: 'skipped' }],
  // A failed `changes` skips the jobs that need it.
  [
    'changes failed, so the rest never ran',
    { changes: 'failure', outputs: {}, test: 'skipped', e2e: 'skipped' },
  ],
  [
    'changes failed after it said to skip',
    {
      changes: 'failure',
      outputs: { test: 'false', e2e: 'false' },
      test: 'skipped',
      e2e: 'skipped',
    },
  ],
  ['e2e was skipped though it was needed', { e2e: 'skipped' }],
  [
    'test was skipped though it was needed',
    { test: 'skipped', outputs: { test: 'true', e2e: 'false' }, e2e: 'skipped' },
  ],
  ['a job was skipped and `changes` said nothing', { e2e: 'skipped', outputs: {} }],
  [
    'a job was skipped on an answer that is not "false"',
    { e2e: 'skipped', outputs: { test: 'true', e2e: '' } },
  ],
  ['quality was skipped', { quality: 'skipped' }],
  [
    'quality was skipped, whatever `changes` said',
    { quality: 'skipped', outputs: { test: 'true', e2e: 'true', quality: 'false' } },
  ],
  [
    'one skip was allowed and another job failed',
    { e2e: 'skipped', test: 'failure', outputs: { test: 'true', e2e: 'false' } },
  ],
  [
    'a skip was allowed and quality failed',
    {
      quality: 'failure',
      test: 'skipped',
      e2e: 'skipped',
      outputs: { test: 'false', e2e: 'false' },
    },
  ],
])('fails when %s', (_name, needs) => {
  expect(run(needs).passed).toBe(false);
});
