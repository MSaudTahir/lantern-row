// Measures every piece of text on every distinct card and reports anything that runs off the card
// or sits on top of something else. Uses the deck popup, so it covers every card, in every pack.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
import { PACKS } from '../../shared/cards.js';
const URL = process.env.MD_URL || 'http://localhost:3400';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(URL, { waitUntil: 'networkidle' });
await enter(page, 'Ann');
await page.click('[data-tab=decks]');
await page.click('.home-deck');
await page.waitForTimeout(600);

const report = [];
// Name decks on the command line to check only those.
const wanted = process.argv.slice(2);
let missing = 0;
for (const { id: tab } of PACKS.filter((p) => !wanted.length || wanted.includes(p.id))) {
  const got = await page.evaluate(async (id) => { await window.__mdStore.getState().choosePack(id); return window.__mdStore.getState().packId; }, tab);
  if (got !== tab) { missing++; console.log(`[${tab}] DID NOT LOAD`); continue; }
  await page.waitForTimeout(350);
  const found = await page.evaluate(() => {
    const W = 200, H = 280, PAD = 3;
    const out = [];
    window.__artStats = { cards: 0, texts: 0, shapes: 0 };
    document.querySelectorAll('.col-card').forEach((slot) => {
      const svg = slot.querySelector('svg');
      if (!svg) return;
      const name = slot.getAttribute('title') || '?';
      window.__artStats.cards++;
      const boxes = [];
      const root = svg.getScreenCTM();
      svg.querySelectorAll('text').forEach((t) => {
        if (!t.textContent.trim()) return;
        let b;
        try { b = t.getBBox(); } catch { return; }
        // Map the box into the card's own coordinates, so translated and 180°-rotated groups are
        // measured where they actually appear.
        const m = root.inverse().multiply(t.getScreenCTM());
        const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
          .map(([px, py]) => ({ x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f }));
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        boxes.push({
          text: t.textContent.trim().slice(0, 22),
          x: Math.min(...xs), y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys),
          glyph: t.closest('.mglyph'),
          el: t,
        });
      });
      for (const b of boxes) {
        if (b.x < -PAD || b.y < -PAD || b.x + b.w > W + PAD || b.y + b.h > H + PAD) {
          out.push({ name, kind: 'off-card', text: b.text, box: [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)] });
        }
      }
      // Text hidden behind a graphic drawn later (a corner badge over a line of text, say).
      const shapes = [];
      const order = [...svg.querySelectorAll('*')];
      svg.querySelectorAll('circle, rect').forEach((el) => {
        const fill = el.getAttribute('fill') || '';
        if (!fill || fill === 'none' || fill === 'transparent') return;
        let b;
        try { b = el.getBBox(); } catch { return; }
        if (b.width > 150 && b.height > 200) return;         // the card's own background
        const m = root.inverse().multiply(el.getScreenCTM());
        const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]
          .map(([px, py]) => ({ x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f }));
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        shapes.push({ el, idx: order.indexOf(el), opaque: fill !== 'none',
          x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
      });
      window.__artStats.texts += boxes.length;
      window.__artStats.shapes += shapes.length;
      for (const b of boxes) {
        const ti = order.indexOf(b.el);
        for (const sh of shapes) {
          if (sh.idx < ti) continue;                          // painted before the text: harmless
          if (sh.el.contains(b.el)) continue;
          const ox = Math.min(b.x + b.w, sh.x + sh.w) - Math.max(b.x, sh.x);
          const oy = Math.min(b.y + b.h, sh.y + sh.h) - Math.max(b.y, sh.y);
          if (ox > 2 && oy > 2) out.push({ name, kind: 'covered', text: b.text, box: [Math.round(ox), Math.round(oy)] });
        }
      }

      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          // The money symbol is drawn as one monogram, so its own pieces are meant to touch.
          if (a.glyph && a.glyph === b.glyph) continue;
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (ox > 1.5 && oy > 1.5) {
            out.push({ name, kind: 'overlap', text: `${a.text} ⟷ ${b.text}`, box: [Math.round(ox), Math.round(oy)] });
          }
        }
      }
    });
    return { out, stats: window.__artStats };
  });
  report.push([tab, found.out, found.stats]);
}
let total = missing;
for (const [tab, found, stats] of report) {
  console.log(`\n[${tab}] ${found.length ? `${found.length} issue(s)` : 'clean'} — ${stats.cards} cards, ${stats.texts} text boxes, ${stats.shapes} shapes checked`);
  const seen = new Set();
  for (const f of found) {
    const key = `${f.kind}|${f.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    total++;
    console.log(`  ${f.kind.padEnd(9)} ${f.name.padEnd(22)} ${JSON.stringify(f.text)} ${JSON.stringify(f.box)}`);
  }
}
console.log(`\n${total === 0 ? 'NO CARD ART ISSUES' : `${total} distinct card art issue(s)`}`);
await browser.close();
process.exitCode = total ? 1 : 0;
