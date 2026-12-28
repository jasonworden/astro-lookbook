// @vitest-environment node
// The workflow that publishes to npm holds no token, so its shape is what keeps others from
// publishing. These are the rules from CONTRIBUTING.md's "Releases" that a careless edit could break.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8');

/** The workflow without its comments, so the rules can't be met or broken by prose. */
const workflow = read('.github/workflows/release.yml').replace(/(^|\s)#.*$/gm, '$1');

/** Each job's YAML, by name: the keys indented by two spaces under `jobs:`. */
const jobs = Object.fromEntries(
  workflow
    .slice(workflow.indexOf('\njobs:\n') + '\njobs:\n'.length)
    .split(/^(?= {2}[\w-]+:\s*$)/m)
    .filter((job) => job.trim())
    .map((job) => [job.trim().split(':')[0]!, job]),
);
const jobsWith = (pattern: RegExp) => Object.keys(jobs).filter((name) => pattern.test(jobs[name]!));

it('has the jobs these rules are about', () => {
  expect(Object.keys(jobs)).toEqual(['build', 'publish', 'github-release']);
});

it('gives no job a permission it does not ask for', () => {
  expect(workflow).toMatch(/^permissions: \{\}$/m);
  expect(jobsWith(/^ {4}permissions:$/m)).toEqual(Object.keys(jobs));
  expect(workflow).not.toMatch(/write-all|read-all/);
});

it('lets only the publish job get an npm credential, and only from main', () => {
  expect(jobsWith(/id-token:/)).toEqual(['publish']);
  expect(jobsWith(/environment:/)).toEqual(['publish']);
  expect(jobs['publish']).toMatch(/^ {4}environment: npm$/m);
});

it('runs nothing from the repository or its dependencies in the publish job', () => {
  const publish = jobs['publish']!;
  expect(publish).not.toMatch(/actions\/checkout|\.\/\.github|\bpnpm\b|\bnpx\b/);
  expect(publish).not.toMatch(/\bnpm (?:ci|i|install|run|exec|test)\b/);
  expect(publish).not.toMatch(/^\s+cache:/m);
  expect(publish).toContain('package-manager-cache: false');
  expect(publish).toMatch(/npm publish .*--ignore-scripts/);
});

it('restores no cache in the job that packs the tarball', () => {
  expect(jobs['build']).toContain('package-manager-cache: false');
  expect(jobs['build']).not.toMatch(/actions\/cache|^\s+cache:/m);
});

it('releases only what ci passed on main', () => {
  const build = jobs['build']!;
  expect(build).toContain("github.event.workflow_run.conclusion == 'success'");
  expect(build).toContain("github.event.workflow_run.event == 'push'");
  expect(build).toContain("github.event.workflow_run.head_branch == 'main'");
  expect(build).toContain('head_repository.full_name == github.repository');
  expect(build).toContain('ref: ${{ github.event.workflow_run.head_sha }}');
  expect(jobs['github-release']).toContain('HEAD_SHA: ${{ github.event.workflow_run.head_sha }}');
});

it('uses no stored secret', () => {
  expect(workflow).not.toMatch(/\bsecrets\b|NPM_TOKEN|NODE_AUTH_TOKEN|_authToken/);
});

it('pins every action to a commit', () => {
  const actions = [...workflow.matchAll(/uses:\s*(\S+)/g)].map((match) => match[1]!);
  expect(actions).not.toEqual([]);
  expect(actions.filter((action) => !/@[0-9a-f]{40}$/.test(action))).toEqual([]);
});

// npm compares it with the repository that the publish comes from, and refuses a mismatch.
it('names this repository in package.json', () => {
  const manifest = JSON.parse(read('package.json')) as { repository: { url: string } };
  const repository = /github\.repository == '([^']+)'/.exec(jobs['build']!)?.[1];
  expect(repository).toBeDefined();
  expect(manifest.repository.url).toBe(`git+https://github.com/${repository}.git`);
});
