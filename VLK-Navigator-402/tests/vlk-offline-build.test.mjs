import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('Next offline manifest omits build-specific Pages manifests but retains runtime assets', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'vlk-offline-fixture-'));
  try {
    await mkdir(path.join(root, '.next/static/local-build-id'), { recursive: true });
    await mkdir(path.join(root, 'public'));
    for (const name of ['_buildManifest.js', '_ssgManifest.js', '_clientMiddlewareManifest.js', 'runtime.js', 'runtime.css']) {
      await writeFile(path.join(root, '.next/static/local-build-id', name), name);
    }
    for (const name of ['sw.js', 'vlk-command-emblem.png', 'vlk-command-header.png', 'vlk-402-hero-emblem.webp']) {
      await writeFile(path.join(root, 'public', name), name);
    }
    execFileSync(process.execPath, [path.resolve('scripts/generate-offline-manifest.mjs'), 'next'], { cwd: root });
    const manifest = JSON.parse(await readFile(path.join(root, 'public/offline-manifest.json'), 'utf8'));
    assert.deepEqual(manifest.assets, ['/_next/static/local-build-id/runtime.css', '/_next/static/local-build-id/runtime.js']);
    assert.match(manifest.version, /^[a-f0-9]{64}$/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
