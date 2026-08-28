/*
 * Downloads MathJax 3 into vendor/mathjax/ so the app works fully offline.
 * Without it, index.html falls back to loading MathJax from the jsDelivr CDN.
 *
 * Usage:  node tools/vendor-mathjax.mjs
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '3.2.2';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'vendor', 'mathjax');

const work = mkdtempSync(join(tmpdir(), 'mathjax-'));
try {
  console.log(`Downloading mathjax@${VERSION} via npm...`);
  execSync(`npm pack mathjax@${VERSION}`, { cwd: work, stdio: 'inherit' });
  execSync(`tar xzf mathjax-${VERSION}.tgz`, { cwd: work, stdio: 'inherit' });

  mkdirSync(dest, { recursive: true });
  copyFileSync(join(work, 'package', 'es5', 'tex-svg.js'), join(dest, 'tex-svg.js'));
  copyFileSync(join(work, 'package', 'LICENSE'), join(dest, 'LICENSE'));
  console.log(`Done: ${join(dest, 'tex-svg.js')}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
