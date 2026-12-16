// Copies the static web app into dist/ for Capacitor sync and GitHub Pages.
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const entries = ['index.html', 'styles', 'src', 'resources/icons/icon.svg', 'PRIVACY.md'];

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const entry of entries) {
  const from = join(root, entry);
  if (!(await exists(from))) continue;
  const to = entry === 'resources/icons/icon.svg'
    ? join(dist, 'icon.svg')
    : join(dist, entry);
  await mkdir(dirname(to), { recursive: true });
  await cp(from, to, { recursive: true });
}

// Disable Jekyll processing on GitHub Pages so files/folders are served as-is.
await writeFile(join(dist, '.nojekyll'), '');

console.log(`web build ready: ${dist}`);
