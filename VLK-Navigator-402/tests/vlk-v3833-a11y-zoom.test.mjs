import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const css = read('app/globals.css');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

test('v38.33: сповіщення має видиме кільце фокуса', () => {
  // Воно є зупинкою клавіатури, тож користувач мусить бачити, де опинився.
  assert.match(css, /\[data-sonner-toast\]:focus-visible \{[^}]*outline: 2px solid var\(--accent-ink\)/);
  assert.match(css, /\.dark \[data-sonner-toast\]:focus-visible \{ outline-color: var\(--brand-tint\); \}/);
  // Кільце лише для клавіатури: миша його не викликає.
  assert.doesNotMatch(css, /\[data-sonner-toast\]:focus \{/);
});

test('v38.33: при великому тексті підписи переносяться, а не зрізаються', () => {
  // Ряд дій шапки переноситься замість того, щоб ховати останню кнопку за краєм.
  assert.match(css, /\.header-actions \{ flex-wrap: wrap; justify-content: flex-end; row-gap: 4px; \}/);
  // Довгий підпис ТДВ переноситься, ціль дотику лишається 44 px.
  assert.match(css, /\.welcome-screen \.home-tdv-action \{[\s\S]{0,200}?white-space: normal;/);
  assert.match(css, /\.welcome-screen \.home-tdv-action \{[\s\S]{0,200}?min-height: 44px;/);
  assert.match(css, /\.welcome-screen \.home-tdv-action \{[\s\S]{0,200}?height: auto;/);
});

test('v38.33: перевірка доступності живе в репозиторії й чекає на сповіщення', () => {
  assert.ok(existsSync(new URL('../scripts/qa/a11y-scan.mjs', import.meta.url)), 'скрипт перевірки на місці');
  const scan = read('scripts/qa/a11y-scan.mjs');
  // Саме очікування робить результат відтворюваним: axe посеред появи
  // сповіщення давав мерехтливе порушення контрасту.
  assert.match(scan, /async function settle\(page\)/);
  assert.match(scan, /!document\.querySelector\('\[data-sonner-toast\]'\)/);
  assert.match(scan, /await settle\(page\);/);
  // Усі чотири екрани в обох темах.
  for (const screen of ['головний екран', 'робоче місце', 'випадок', 'ТДВ']) {
    assert.ok(scan.includes(screen), `екран «${screen}» у прогоні`);
  }
  assert.match(scan, /for \(const colorScheme of \['light', 'dark'\]\)/);
  // Серйозні порушення валять прогін, а не лише друкуються.
  assert.match(scan, /process\.exit\(serious\.length \? 1 : 0\)/);
  assert.equal(pkg.scripts['qa:a11y'], 'node scripts/qa/a11y-scan.mjs');
});

test('v38.33: критичну вразливість у збірці закрито', () => {
  // cross-spawn: впровадження команд і аргументів у Windows.
  const entries = Object.entries(lock.packages).filter(([name]) => /node_modules\/cross-spawn$/.test(name));
  assert.ok(entries.length > 0, 'cross-spawn присутній у дереві');
  for (const [name, meta] of entries) {
    const [major, minor, patch] = meta.version.split('.').map(Number);
    const atLeast = major > 7 || (major === 7 && (minor > 1 || (minor === 1 && patch >= 1)));
    assert.ok(atLeast, `${name} має бути не нижче 7.1.1, а не ${meta.version}`);
  }
});
