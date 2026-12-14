// CLI: node tools/simulate.js [lives=5000] — Monte Carlo report.
import '../js/content.js';
import { simulate, mean, median } from '../js/engine/sim.js';

const n = Number(process.argv[2] || 5000);
const t0 = Date.now();
const st = simulate({ n });
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '—');

console.log(`жизней: ${st.lives}/${n} за ${((Date.now() - t0) / 1000).toFixed(1)} с, ошибок: ${st.errors.length}`);
for (const e of st.errors.slice(0, 10)) console.log('  ОШИБКА seed', e.seed, e.strategy, e.message);
console.log(`решений за жизнь: среднее ${mean(st.decisions).toFixed(1)}, медиана ${median(st.decisions)}`);
console.log(`возраст смерти: среднее ${mean(st.deathAges).toFixed(1)}, медиана ${median(st.deathAges)}`);
console.log('причины смерти:', Object.entries(st.causes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, st.lives)}`).join(', '));

console.log('\nдоля умерших в периоде (от доживших до его начала):');
console.log('группа'.padEnd(18) + st.eraBins.map(([a, b]) => `${a}–${b}`.padStart(11)).join(''));
for (const [g, d] of Object.entries(st.groups).sort()) {
  let alive = d.n;
  const cells = d.died.map(x => { const c = pct(x, alive); alive -= x; return c.padStart(11); });
  console.log(`${g} (${d.n})`.padEnd(18) + cells.join(''));
}
if (st.unseenEvents.length) console.log('\nне сработали события:', st.unseenEvents.join(', '));
if (st.unseenChoices.length) console.log('не выбраны варианты:', st.unseenChoices.join(', '));
process.exit(st.errors.length ? 1 : 0);
