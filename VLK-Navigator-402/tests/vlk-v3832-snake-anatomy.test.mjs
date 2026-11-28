import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bodyHalfWidth, snakeBody, snakeGeometry, snakePoint, tongueFlick, SNAKE_DURATION } from '../components/vlk/snake-motion.ts';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const brand = read('components/vlk/command-brand.tsx');
const hero = read('components/vlk/hero-emblem.tsx');

test('v38.32: тіло звужується до хвоста й до шиї, найтовще — у середині', () => {
  assert.equal(bodyHalfWidth(0), 0, 'хвіст сходить нанівець');
  // Від хвоста товщина лише зростає до найтовщого місця.
  let previous = -1, peak = 0, peakAt = 0;
  for (let i = 0; i <= 1000; i += 1) {
    const s = i / 1000, w = bodyHalfWidth(s);
    assert.ok(Number.isFinite(w) && w >= 0 && w <= 1.1, `товщина скінченна при s=${s}`);
    if (s <= 0.26) { assert.ok(w >= previous - 1e-9, 'хвіст без потовщень назад'); previous = w; }
    if (w > peak) { peak = w; peakAt = s; }
  }
  assert.ok(peakAt > 0.25 && peakAt < 0.62, `найтовще місце в середині тіла, а не скраю (${peakAt})`);
  assert.ok(bodyHalfWidth(1) < peak * 0.75, 'перед головою тіло помітно тонше');
  assert.ok(bodyHalfWidth(1) > 0.3, 'шия все ж не нитка — голові є на чому триматися');
});

test('v38.32: без параметрів поза лишається точно тією, що була', () => {
  for (let i = 0; i <= 200; i += 1) {
    const p = i / 200;
    const next = snakeBody(p), old = snakeGeometry(p);
    assert.ok(Math.hypot(next.head[0] - old.head[0], next.head[1] - old.head[1]) < 1e-9, `голова збігається при p=${p}`);
    // Кожна вершина без хвилі лежить точно на маршруті, а не поряд із ним.
    const values = next.path.match(/[-\d.]+/g).map(Number);
    const count = values.length / 2 - 1;
    for (let k = 0; k <= count; k += 1) {
      const expected = snakePoint(p * k / count);
      assert.ok(Math.hypot(values[k * 2] - expected[0], values[k * 2 + 1] - expected[1]) < 1e-3,
        `вершина ${k} на маршруті при p=${p}`);
    }
  }
});

test('v38.32: хвиля гасне біля голови, тож голова не сходить з маршруту', () => {
  for (const phase of [0, 1.1, 2.7, 4.4]) {
    const swayed = snakeBody(1, { sway: 1.2, phase });
    const still = snakeBody(1);
    assert.ok(Math.hypot(swayed.head[0] - still.head[0], swayed.head[1] - still.head[1]) < 1e-9, 'голова на місці за будь-якої фази');
    // Але тіло таки рухається: десь посередині відхилення помітне.
    const a = swayed.path.match(/[-\d.]+/g).map(Number), b = still.path.match(/[-\d.]+/g).map(Number);
    let maxShift = 0;
    for (let k = 0; k + 1 < Math.min(a.length, b.length); k += 2) maxShift = Math.max(maxShift, Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1]));
    if (phase !== 0 || true) assert.ok(maxShift > 0.2, `хвиля справді зміщує тіло (фаза ${phase}, зсув ${maxShift.toFixed(2)})`);
  }
});

test('v38.32: контур тіла замкнений і всюди ширший за серцевину', () => {
  const shape = snakeBody(1, { shell: 2.4, core: 1.7 });
  for (const d of [shape.outline, shape.core]) {
    assert.match(d, /^M/, 'контур починається рухом');
    assert.match(d, /Z$/, 'контур замкнений');
    assert.ok(d.match(/[-\d.]+/g).every(v => Number.isFinite(Number(v))), 'жодного NaN у контурі');
  }
  // Оболонка ширша за серцевину: площа більша.
  const span = (d) => { const v = d.match(/[-\d.]+/g).map(Number); let minX = Infinity, maxX = -Infinity;
    for (let i = 0; i < v.length; i += 2) { minX = Math.min(minX, v[i]); maxX = Math.max(maxX, v[i]); } return maxX - minX; };
  assert.ok(span(shape.outline) > span(shape.core), 'оболонка охоплює серцевину');
});

test('v38.32: язик висолоплюється двічі за цикл і лише коротко', () => {
  let visible = 0;
  for (let t = 0; t <= SNAKE_DURATION; t += 10) {
    const v = tongueFlick(t, SNAKE_DURATION);
    assert.ok(v >= 0 && v <= 1, 'значення в межах');
    if (v > 0.01) visible += 10;
  }
  assert.equal(tongueFlick(0, SNAKE_DURATION), 0, 'на початку язика немає');
  assert.equal(tongueFlick(SNAKE_DURATION, SNAKE_DURATION), 0, 'наприкінці теж');
  assert.ok(visible > 0 && visible < SNAKE_DURATION * 0.25, `язик видно лише мить (${visible} мс)`);
});

test('v38.32: обидві емблеми малюють тіло, язик і шанують «менше руху»', () => {
  for (const [name, source] of [['шапка', brand], ['герой', hero]]) {
    assert.match(source, /snakeBody\(/, `${name}: тіло зі змінною товщиною`);
    assert.match(source, /data-snake-layer="shell"/, `${name}: оболонка`);
    assert.match(source, /data-snake-layer="core"/, `${name}: серцевина`);
    assert.match(source, /data-snake-tongue/, `${name}: язик`);
    assert.match(source, /data-snake-body/, `${name}: наявний контракт тіла збережено`);
    assert.match(source, /data-snake-head/, `${name}: наявний контракт голови збережено`);
    assert.match(source, /prefers-reduced-motion: reduce/, `${name}: системне «менше руху»`);
    assert.match(source, /cancelAnimationFrame/, `${name}: кадр скасовується`);
    assert.doesNotMatch(source, /<image/, `${name}: жодного растру поверх вектора`);
  }
});

test('v38.32: доступна назва кнопок містить їхній видимий напис', () => {
  const page = read('app/page.tsx');
  // Повернення до переліку: було «Повернутися до списку статей» при написі «Терапевт».
  assert.match(page, /— повернутися до переліку/);
  assert.doesNotMatch(page, /aria-label=\{query\.trim\(\) \? "Повернутися до результатів пошуку"/);
  // Пояснення: назва починається з видимого напису.
  const doc = read('components/vlk/explanation-document.tsx');
  assert.match(doc, /const visibleLabel = selectedPoint && selectedPoint !== "—"/);
  assert.match(doc, /aria-label=\{`\$\{visibleLabel\} · \$\{ariaLabel\}`\}/);
  // Панель переліку більше не <aside> з чужою роллю.
  assert.match(page, /<div className="command-sidebar[\s\S]{0,400}?role="tabpanel"/);
  assert.doesNotMatch(page, /<aside className="command-sidebar/);
});
