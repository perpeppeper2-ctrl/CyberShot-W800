import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test('index.html IDs are unique and include elements referenced by main.js', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id found');
  const main = readFileSync(join(root, 'src/main.js'), 'utf8');
  const referenced = new Set([
    ...[...main.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]),
    ...[...readFileSync(join(root, 'src/editor/PhotoEditor.js'), 'utf8').matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]),
  ]);
  for (const id of referenced) assert.ok(ids.includes(id), `missing element #${id} in index.html`);
});

test('all ES module imports are relative and resolve to existing files', () => {
  const files = walk(join(root, 'src')).filter((f) => f.endsWith('.js'));
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const spec = match[1];
      assert.ok(spec.startsWith('.'), `bare import "${spec}" in ${file}`);
      const target = resolve(dirname(file), spec);
      assert.ok(existsSync(target), `missing import target ${spec} from ${file}`);
    }
  }
});

test('HTML references app assets that exist and the page contains disclaimers', () => {
  for (const rel of ['styles/main.css', 'src/main.js']) {
    assert.ok(existsSync(join(root, rel)), `missing ${rel}`);
  }
  assert.match(html, /not affiliated with or endorsed by Sony/i);
  assert.match(html, /Software simulation only/i);
  assert.match(html, /Flash \(software\)/);
});

test('no oversized unused Capacitor dependencies and build script exists', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dependencies['@capacitor/core'], '8.7.1');
  assert.equal(pkg.dependencies['@capacitor/android'], '8.7.1');
  assert.ok(!('@capacitor/app' in pkg.dependencies));
  assert.ok(existsSync(join(root, 'scripts/build.mjs')));
});
