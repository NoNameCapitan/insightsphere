import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const script = new URL('../scripts/bounded-command.mjs',import.meta.url);
const run = (limit,code) => spawnSync(process.execPath,[script.pathname,limit,'50ms',process.execPath,'-e',code],{encoding:'utf8',timeout:5000});
test('portable timeout preserves successful and failing exit codes',()=>{
 assert.equal(run('2s','process.exit(0)').status,0);assert.equal(run('2s','process.exit(7)').status,7);
});
test('portable timeout kills an unresponsive command and returns 124',()=>{
 const result = run('300ms',"process.on('SIGTERM',()=>{});setInterval(()=>{},10)");
 assert.equal(result.status,124);assert.equal(result.error,undefined);
});
test('invalid timeout fails instead of launching an unbounded command',()=>{
 const result=run('forever',"console.log('EXECUTED')");assert.notEqual(result.status,0);assert.doesNotMatch(result.stdout,/EXECUTED/);
});
