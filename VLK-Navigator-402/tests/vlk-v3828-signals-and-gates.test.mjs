import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const here = (name) => existsSync(new URL(`../${name}`, import.meta.url));
const css = read('app/globals.css');
const ticker = read('components/vlk/edition-ticker.tsx');
const pkg = JSON.parse(read('package.json'));
// Заборонені слова шукаємо в коді без коментарів: лікар бачить рядки, не пояснення.
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const tickerCode = strip(ticker);

test('v38.28: стрічка показує стан монітора, а не лише дату', () => {
  // Обидва сигнали рахує сервер (publicState): stale — звірка давніша за 36 год,
  // detected — джерело змінилося. Клієнт їх лише відображає.
  assert.match(ticker, /next\.stale === true/);
  assert.match(ticker, /next\.status === "detected"/);
  assert.match(ticker, /data-alert=\{signal\.detected \? "" : undefined\}/);
  assert.match(ticker, /джерело змінилося — зміни на перевірці/);
  assert.match(ticker, /звірку давно не оновлювали/);
  // Стан смуги вже описаний у системі — нових кольорів не заводимо.
  assert.match(css, /\.edition-ticker\[data-alert\] \{/);
});

test('v38.28: офлайн стрічка не вигадує ні дати, ні свіжості', () => {
  // Відомий останній успіх беремо з записаного стану; «несвіжість» без
  // сервера не стверджуємо, бо власного годинника компонент не має.
  assert.match(ticker, /detected: recordedState\.status === "detected"/);
  assert.match(ticker, /stale: false/);
  assert.doesNotMatch(tickerCode, /Date\.now|new Date\(\)/);
  assert.doesNotMatch(tickerCode, /latest\.edition|attemptedAt/);
  assert.doesNotMatch(tickerCode, /актуальн|чинн/i);
  // Констатація стану не стає ні живою областю, ні посиланням.
  assert.doesNotMatch(ticker, /aria-live|role="(?:status|alert|log)"/);
  assert.doesNotMatch(ticker, /<a |<details|<summary/);
});

test('v38.28: примітки стрічки успадковують колір смуги', () => {
  assert.match(css, /\.edition-ticker-note \{[^}]*border-left: 1px solid color-mix\(in srgb, currentColor/);
  assert.doesNotMatch(css.slice(css.indexOf('v38.28 — видимий стан звірки')), /#[0-9a-f]{3,8}\b/i);
});

test('v38.28: CI перевіряє те саме, що й локальний випуск, і збірку з чистого архіву', () => {
  assert.ok(here('.github/workflows/ci.yml'), 'workflow перевірок існує');
  const ci = read('.github/workflows/ci.yml');
  for (const step of ['npm ci', 'npm run lint', 'npx tsc --noEmit', 'npm test', 'npm run build:next', 'npm run test:e2e']) {
    assert.ok(ci.includes(step), `CI виконує ${step}`);
  }
  // Саме цей крок ловить дефект, що зупинив збірку v38.26.
  assert.match(ci, /git archive HEAD \| tar -x -C/);
  assert.match(ci, /clean-archive:/);
  assert.match(ci, /permissions:\s*\n\s*contents: read/);
});

test('v38.28: прогін e2e не може стати хибно зеленим або хибно червоним', () => {
  const runner = read('scripts/run-e2e.mjs');
  // Чужий сервер на тому самому порту подавав би стару збірку.
  assert.match(runner, /Порт \$\{port\} зайнятий/);
  assert.match(runner, /createServer\(\)/);
  // npx лишав next-server осиротілим і займав порт наступному прогону.
  assert.match(runner, /detached: true/);
  assert.match(runner, /process\.kill\(-server\.pid, 'SIGTERM'\)/);
  assert.equal(pkg.scripts['test:e2e'], 'node scripts/run-e2e.mjs');
});

test('v38.28: каркас чужої автентифікації прибрано з дерева', () => {
  assert.ok(!here('app/chatgpt-auth.ts'), 'невикористаний модуль видалено');
  for (const file of ['app/layout.tsx', 'app/page.tsx']) {
    assert.doesNotMatch(read(file), /oai-authenticated|chatgpt-auth/);
  }
});

test('v38.28: версії каркаса лишаються точними, без діапазонів', () => {
  for (const name of ['next', 'react', 'react-dom']) {
    assert.match(pkg.dependencies[name], /^\d+\.\d+\.\d+$/, `${name} закріплено точною версією`);
  }
  // Виправлення 25 повідомлень безпеки Next: нижче цієї версії не опускаємося.
  const [major, minor] = pkg.dependencies.next.split('.').map(Number);
  assert.ok(major > 16 || (major === 16 && minor >= 4), 'Next не нижче 16.4');
});
