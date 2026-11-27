import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const css = read('app/globals.css');
const page = read('app/page.tsx');

test('v38.30: виділення тексту береться з палітри і різне в темах', () => {
  // Один жорстко заданий rgba на обидві теми означав, що в темній виділення
  // майже не читалося: 18% темно-синього поверх темної поверхні.
  assert.match(css, /^::selection \{ background: color-mix\(in srgb, var\(--accent-ink\) \d+%, transparent\); \}$/m);
  assert.match(css, /^\.dark ::selection \{ background: color-mix\(in srgb, var\(--accent-ink\) \d+%, transparent\); \}$/m);
  assert.doesNotMatch(css, /::selection \{[^}]*rgba?\(/);
  // Колір тексту у виділенні не перевизначається, тож контраст лишається від теми.
  assert.doesNotMatch(css, /::selection \{[^}]*(?<!background-)color:/);
});

test('v38.30: каретка акцентна й дістає до діалогів у порталах', () => {
  assert.match(css, /^:is\(input, textarea\) \{ caret-color: var\(--accent-ink\); \}$/m);
  assert.match(css, /^#vlk-search \{ caret-color: var\(--brand-tint\); \}$/m);
  // Прив'язка до .app-shell лишала поля діалогів Radix із типовою кареткою.
  assert.doesNotMatch(css, /\.app-shell[^\n{]*\{[^}]*caret-color/);
});

test('v38.30: жоден елемент керування не підміняє іконку юнікод-гліфом', () => {
  assert.match(page, /<X className="size-3\.5" aria-hidden="true" \/>/);
  assert.match(page, /data-history-remove/);
  const files = ['app/page.tsx', ...readdirSync(new URL('../components/vlk', import.meta.url))
    .filter((name) => name.endsWith('.tsx')).map((name) => `components/vlk/${name}`)];
  for (const file of files) {
    // Гліф усередині речення (×10⁹/л у формулах) лишається; самотній гліф як
    // вміст елемента — ні: іконки в цьому застосунку малює lucide.
    assert.doesNotMatch(read(file), />\s*[×✕✖⨯]\s*</u, `${file} без гліфа замість іконки`);
  }
  assert.doesNotMatch(page, /Tab — перехід між запитами, × — прибрати один/);
});
