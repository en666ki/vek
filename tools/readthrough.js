// Readthrough report (CONTENT.md §2.3): every distinct text each event shows, and which of
// the readthrough heroes saw it — so mismatches between milieux sit side by side.
//   node tools/readthrough.js [lives per hero] > readthrough.md
import '../js/content.js';
import { liveOne } from '../js/engine/sim.js';
import { voiceConfig } from '../js/engine/voice.js';
import { READTHROUGH } from '../tests/readthrough-heroes.js';

const n = Number(process.argv[2]) || 40;
const seen = new Map(); // where -> text -> Set(hero)
const label = h => Object.values(h).join(' ');

for (const h of READTHROUGH) {
  voiceConfig.onText = (S, text, where) => {
    const parts = Array.isArray(text) ? text : [text];
    for (const t of parts.filter(Boolean)) {
      if (!seen.has(where)) seen.set(where, new Map());
      const m = seen.get(where);
      if (!m.has(t)) m.set(t, new Set());
      m.get(t).add(label(h));
    }
  };
  for (let i = 1; i <= n; i++) liveOne(1000 + i, 'random', h);
}

const out = ['# Читка по срезам', '', `Герои: ${READTHROUGH.map(label).join('; ')}. По ${n} жизней на героя.`, ''];
for (const where of [...seen.keys()].sort()) {
  out.push(`## ${where}`, '');
  for (const [text, heroes] of seen.get(where)) out.push(`- ${text}`, `  — _${[...heroes].join('; ')}_`);
  out.push('');
}
console.log(out.join('\n'));
