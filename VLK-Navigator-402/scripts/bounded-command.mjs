import { spawn } from 'node:child_process';
import { constants } from 'node:os';
function duration(value) {
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(value ?? '');
  if (!match) throw new Error(`Invalid timeout: ${value}`);
  const ms = Number(match[1]) * ({ ms:1, s:1000, m:60000, h:3600000 }[match[2] ?? 's']);
  if (ms <= 0 || ms > 2147483647) throw new Error('Invalid timeout range');
  return ms;
}
const [limit, grace, command, ...args] = process.argv.slice(2);
const limitMs = duration(limit), graceMs = duration(grace);
if (!command) throw new Error('Missing command');
const child = spawn(command, args, { stdio:'inherit', detached:process.platform !== 'win32' });
let timedOut = false, interrupted, killTimer;
function signalGroup(signal) {
  if (!child.pid) return;
  try {
    if (process.platform === 'win32') child.kill(signal);
    else process.kill(-child.pid, signal);
  } catch (error) { if (error.code !== 'ESRCH') throw error; }
}
function terminate(signal) {
  signalGroup(signal);
  killTimer ??= setTimeout(() => signalGroup('SIGKILL'), graceMs);
}
const timer = setTimeout(() => { timedOut = true; terminate('SIGTERM'); }, limitMs);
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => { interrupted = signal; terminate(signal); });
child.on('error', error => {
  clearTimeout(timer); clearTimeout(killTimer);
  console.error(error.message); process.exitCode = 127;
});
child.on('close', (code, signal) => {
  clearTimeout(timer);
  if (timedOut || interrupted) signalGroup('SIGKILL');
  clearTimeout(killTimer);
  process.exitCode = timedOut ? 124 : interrupted ? 128 + constants.signals[interrupted] : code ?? 128 + (constants.signals[signal] ?? 1);
});
