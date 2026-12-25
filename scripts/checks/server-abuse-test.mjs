// Hostile requests against a server of its own: nothing outside client/dist is served, and nothing
// a stranger sends takes the process down. Run it before putting a server on the internet.
import { spawn } from 'node:child_process';
import net from 'node:net';
import WebSocket from 'ws';

const PORT = 3474;
const proc = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT }, stdio: 'ignore' });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Raw sockets, because fetch tidies up paths before sending them.
function raw(text) {
  return new Promise((resolve) => {
    let got = '';
    const s = net.connect(PORT, '127.0.0.1', () => s.write(text));
    s.on('data', (d) => { got += d; });
    s.on('close', () => resolve(got));
    s.on('error', () => resolve(got));
    setTimeout(() => s.destroy(), 700);
  });
}
const get = (path) => raw(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);

for (let i = 0; i < 50 && !(await get('/')); i++) await wait(100);
const paths = ['/../package.json', '/..%2fpackage.json', '/%2e%2e/%2e%2e/server/server.js', '/..%5c..%5cpackage.json', '/assets/../../package.json',
  '//etc/passwd', '/%2fetc/passwd', '/....//....//package.json', '/%', '/%00', '/index.html%00.js', '/assets', `/${'a'.repeat(9000)}`, 'http://[', '*'];
for (const p of paths) {
  const res = await get(p);
  const status = res.split(' ')[1] || 'closed';
  check(p.slice(0, 40), !/"name": "lantern-row"|root:|createHub/.test(res) && (await get('/')).includes(' 200 '), status);
}

await raw('nonsense\r\n\r\n');
for (const body of ['{', 'null', '[]', '{"type":"__proto__"}', '{"type":"reconnect","token":{}}', '{"type":"joinRoom","roomId":{}}', '{"type":"hostGame","name":{"a":1},"pack":[]}', 'x'.repeat(100000), Buffer.from([0, 255, 1])]) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  ws.on('error', () => {});
  await new Promise((r) => { ws.on('open', r); setTimeout(r, 1000); });
  ws.send(body);
  await wait(60);
  ws.terminate();
}
check('odd messages are survived', (await get('/')).includes(' 200 ') && proc.exitCode === null);
proc.kill();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'SERVER HOLDS UP');
process.exit(failed ? 1 : 0);
