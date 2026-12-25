// Scripted opponents that sit down at a real table, for trying the game alone.
//   bun scripts/bot.mjs CODE            one opponent joins the room with that code
//   bun scripts/bot.mjs CODE 3          three of them
// MD_WS picks another server (default ws://localhost:3400/ws); BOT_PACE the pause in milliseconds.
import { decide } from './lib/brain.mjs';

const [code, count = '1'] = process.argv.slice(2);
if (!code) { console.error('Which room? bun scripts/bot.mjs CODE [how many]'); process.exit(1); }
const URL = process.env.MD_WS || 'ws://localhost:3400/ws';
const PACE = Number(process.env.BOT_PACE ?? 1100);

for (const name of ['Robin', 'Sam', 'Alex', 'Jo'].slice(0, Number(count))) {
  const ws = new WebSocket(URL);
  let timer;
  ws.onopen = () => ws.send(JSON.stringify({ type: 'joinRoom', roomId: code.toUpperCase(), name, icon: 'robot' }));
  ws.onclose = () => clearTimeout(timer);
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === 'error') console.log(`${name}: ${m.msg}`);
    if (m.type !== 'view') return;
    clearTimeout(timer);
    timer = setTimeout(() => { const move = decide(m.view); if (move) ws.send(JSON.stringify(move)); }, PACE);
  };
}
