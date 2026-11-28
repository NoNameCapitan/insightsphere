import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const glyphs = read('components/vlk/domain-icon.tsx');
const atlas = read('components/vlk/specialty-icon.tsx');
const page = read('app/page.tsx');
const css = read('app/globals.css');

test('v38.31: гліфи понять стоять на тому самому кістяку, що й атлас спеціальностей', () => {
  // Та сама сітка, той самий контур: інакше вони читалися б як чужі поруч.
  for (const token of ['viewBox: "0 0 24 24"', 'fill: "none"', 'stroke: "currentColor"',
    'strokeWidth: 1.9', 'strokeLinecap: "round"', 'strokeLinejoin: "round"']) {
    assert.ok(glyphs.includes(token), `спільна основа: ${token}`);
    assert.ok(atlas.includes(token), `атлас має те саме: ${token}`);
  }
  assert.match(glyphs, /className=\{`si si-domain si-case \$\{className\}`\}/);
  assert.match(glyphs, /className=\{`si si-domain si-tdv \$\{className\}`\}/);
  // Назви належать кнопкам, а не малюнкам.
  assert.equal((glyphs.match(/aria-hidden="true" focusable="false"/g) ?? []).length, 2);
});

test('v38.31: гліфи в робочій смузі не несуть руху', () => {
  // Рух атласу — одна навмисна мить на плитці спеціальності. У кнопці, якою
  // користуються постійно, анімація на кожному наведенні була б шумом.
  for (const motion of ['si-ecg', 'si-gleam', 'si-incision', 'si-neural-signal', 'si-eye-glint', 'pathLength']) {
    assert.ok(!glyphs.includes(motion), `без класу руху: ${motion}`);
  }
  assert.doesNotMatch(css, /\.si-domain[^\n{]*\{[^}]*animation/);
});

test('v38.31: власні поняття більше не позначені загальними гліфами', () => {
  assert.doesNotMatch(page, /ClipboardList|Table2/);
  assert.equal((page.match(/<CaseGlyph \/>/g) ?? []).length, 2, 'шапка і кнопка пункту');
  assert.equal((page.match(/<TdvGlyph \/>/g) ?? []).length, 2, 'шапка і посилання на головному екрані');
  // Колір — від кнопки, а в темній смузі бренду функційна деталь золота.
  assert.match(css, /\.si-domain \.si-accent \{ stroke: var\(--accent-ink\); \}/);
  assert.match(css, /\.si-domain \.si-tint \{ fill: currentColor; fill-opacity: \.12; \}/);
  assert.match(css, /\.command-header \.si-domain \.si-accent \{ stroke: var\(--brand-tint\); \}/);
});

test('v38.31: розкритий пункт сам підводиться у видиму частину аркуша', () => {
  assert.match(page, /item\.scrollIntoView\(\{ block: taller \? "start" : "nearest"/);
  // Два кадри: за один React ще не домальовує розкритий пункт.
  assert.match(page, /requestAnimationFrame\(\(\) => requestAnimationFrame\(/);
  // Системне «менше руху» вимикає плавність, а не саме підведення.
  assert.match(page, /matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/);
  assert.match(page, /behavior: smooth \? "smooth" : "auto"/);
});

test('v38.31: повернення до переліку статей — повноцінна ціль дотику', () => {
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.article-list-return \{[^}]*min-height: 44px/);
});
