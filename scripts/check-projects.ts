// Vitest says nothing about a project whose pattern matches no file, so its tests could stop running
// unnoticed. This makes that an error.
import type { TestProject } from 'vitest/node';

export default async function setup({ vitest }: TestProject): Promise<void> {
  for (const project of vitest.projects) {
    // All of its files, whatever the command line asks for.
    const { testFiles } = await project.globTestFiles();
    if (testFiles.length === 0) {
      throw new Error(`The "${project.name}" tests match no file. Check their \`include\`.`);
    }
  }
}
