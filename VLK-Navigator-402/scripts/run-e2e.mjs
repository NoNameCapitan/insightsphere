#!/usr/bin/env node
// Піднімає вже зібраний застосунок на окремому порту, проганяє tests/e2e і
// гасить сервер у будь-якому разі. Нічого не збирає сам: перед запуском має
// відпрацювати npm run build:next, інакше next start не має що подавати.
//
// Два застереження, без яких прогін бреше:
// 1) порт перевіряється наперед — інакше перевірки мовчки підуть до чужого
//    сервера, що подає стару збірку, і впадуть без причини;
// 2) сервер запускається власною групою процесів і гаситься групою — npx
//    лишав би next-server осиротілим, і наступний прогін зайняв би порт.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';

const port = Number(process.env.VLK_E2E_PORT ?? 3399);
const base = `http://127.0.0.1:${port}`;
const specs = process.argv.slice(2);
const files = specs.length ? specs : ['tests/e2e/vlk-journeys.test.mjs'];
const next = new URL('../node_modules/.bin/next', import.meta.url);

if (!existsSync(new URL('../.next', import.meta.url))) {
  console.error('Немає .next — спершу виконайте npm run build:next.');
  process.exit(69);
}
if (!existsSync(next)) {
  console.error('Немає node_modules/.bin/next — спершу встановіть залежності.');
  process.exit(69);
}

const free = await new Promise((resolve) => {
  const probe = createServer();
  probe.once('error', () => resolve(false));
  probe.once('listening', () => probe.close(() => resolve(true)));
  probe.listen(port, '127.0.0.1');
});
if (!free) {
  console.error(`Порт ${port} зайнятий. Зупиніть той процес або задайте VLK_E2E_PORT.`);
  process.exit(70);
}

const server = spawn(next.pathname, ['start', '-p', String(port)], { stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let serverLog = '';
server.stdout.on('data', (chunk) => { serverLog += chunk; });
server.stderr.on('data', (chunk) => { serverLog += chunk; });

let stopped = false;
const stop = () => {
  if (stopped || server.pid === undefined) return;
  stopped = true;
  // Гасимо всю групу: next start лишає по собі дочірній next-server.
  try { process.kill(-server.pid, 'SIGTERM'); } catch { /* Уже завершився. */ }
};
process.on('exit', stop);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stop(); process.exit(1); });

const ready = async () => {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) return false;
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(2000) });
      if (response.ok) return true;
    } catch { /* Сервер ще піднімається. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
};

if (!await ready()) {
  console.error(`Сервер не відповів на ${base} за 60 с.\n${serverLog.slice(-1200)}`);
  stop();
  process.exit(70);
}

const runner = spawn(process.execPath, ['--test', ...files], {
  stdio: 'inherit',
  env: { ...process.env, VLK_E2E_URL: base },
});
const [code] = await new Promise((resolve) => runner.on('exit', (...args) => resolve(args)));
stop();
process.exit(code ?? 1);
