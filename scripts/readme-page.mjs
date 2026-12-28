// Takes the files of the "A complete page" sample out of a README, so that a test can build them as
// they're written there.

const SECTION = '## A complete page';

// The line that starts the paragraph before a file names it.
const NAMES_A_FILE = /^Save this as `([^`]+)`/;

/**
 * Each file of the sample, by its path in the site. The sample ends at the next heading.
 *
 * @param {string} readme
 * @returns {Record<string, string>}
 */
export function completePage(readme) {
  const lines = readme.split('\n');
  const start = lines.indexOf(SECTION);
  if (start < 0) throw new Error(`The README has no "${SECTION}" section.`);

  /** @type {Record<string, string>} */
  const files = {};
  let path;
  /** The lines of the code block that's open. */
  let code;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('```')) {
      if (code === undefined) code = [];
      else {
        if (path) files[path] = `${code.join('\n')}\n`;
        path = code = undefined;
      }
    } else if (code) code.push(line);
    // A line in a code block can look like a heading, so this comes after it.
    else if (line.startsWith('#')) break;
    else path = NAMES_A_FILE.exec(line)?.[1] ?? path;
  }
  if (Object.keys(files).length === 0) {
    throw new Error(`No "Save this as" sample under "${SECTION}".`);
  }
  return files;
}
