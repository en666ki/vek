// CLI: node tools/lint.js — static content checks. Exit code 1 on errors.
import '../js/content.js';
import { EVENTS } from '../js/engine/events.js';
import { lint } from '../js/engine/lint.js';

const { errors, warnings } = lint(EVENTS);
for (const w of warnings) console.log('предупреждение:', w);
for (const e of errors) console.log('ОШИБКА:', e);
console.log(`\nсобытий: ${Object.keys(EVENTS).length}, ошибок: ${errors.length}, предупреждений: ${warnings.length}`);
process.exit(errors.length ? 1 : 0);
