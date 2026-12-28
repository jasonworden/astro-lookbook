// @vitest-environment node
// The workflow that publishes to npm holds no token, so its shape is what keeps others from
// publishing. These are the rules from CONTRIBUTING.md's "Releases" that a careless edit could break.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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

it('restores no cache in the job that packs the tarballs', () => {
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

it('packs no tarball without core/ in it, but for the command', () => {
  expect(jobs['build']).toContain(
    `if ! grep -qxE 'package/src/(core/kit\\.css|cli\\.js)' <<<"\${files}"; then`,
  );
  expect(jobs['build']).toMatch(/<<<"\$\{files\}"; then\n.*\n\s+exit 1\n/);
  // Only the command has a cli.js, so a kit that lost its core/ still fails.
  for (const { dir } of manifests) {
    expect(existsSync(new URL(`../packages/${dir}/src/cli.js`, import.meta.url)), dir).toBe(
      dir === 'lookbooklet',
    );
  }
  expect(jobs['build']).toContain('files="$(tar -tzf "${PACK_DIR}/${tarball}" | sort)"');
});

/** Each package's manifest, by its folder's name. Finder leaves a .DS_Store beside the folders. */
const manifests = readdirSync(new URL('../packages', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name: dir }) => ({
    dir,
    ...(JSON.parse(read(`packages/${dir}/package.json`)) as {
      version: string;
      repository?: { url?: string; directory?: string };
    }),
  }));

it('publishes only checked tarballs, and only those not on npm yet', () => {
  const publish = jobs['publish']!;
  expect(publish).toContain('sha256sum --check --strict <<<"${CHECKSUMS}"');
  expect(publish).toContain('done 3<<<"${CHECKSUMS}"');
  expect(publish.indexOf('npm view')).toBeGreaterThan(publish.indexOf('sha256sum --check'));
  expect(publish.indexOf('npm publish')).toBeGreaterThan(publish.indexOf('npm view'));
});

// npm compares it with the repository that the publish comes from, and refuses a mismatch.
it('names this repository in every package.json, and the package’s folder', () => {
  const repository = /github\.repository == '([^']+)'/.exec(jobs['build']!)?.[1];
  expect(repository).toBeDefined();
  expect(manifests).not.toEqual([]);
  for (const { dir, repository: found } of manifests) {
    expect(found?.url).toBe(`git+https://github.com/${repository}.git`);
    expect(found?.directory).toBe(`packages/${dir}`);
  }
});

// One tag and one GitHub Release cover them all.
it('gives every package the same version', () => {
  expect(new Set(manifests.map(({ version }) => version)).size).toBe(1);
});
