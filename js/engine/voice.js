// Text consistency: what the player reads must fit the hero (js/data/lexicon.js).
// In tests and Monte Carlo a mismatch throws; in the browser it is logged and the game
// goes on, so a false positive never breaks someone's life mid-way.

import { VOICE } from '../data/lexicon.js';
import { InvariantError } from './state.js';

// onText(S, text, where): optional hook that sees every shown text (tools/readthrough.js)
export const voiceConfig = { strict: true, onText: null };

// B: the event's role bindings — a person bound by role is known to be alive (CONTENT.md Т2)
export function voiceErrors(S, text, B = {}) {
  if (!text) return [];
  return VOICE.filter(r => r.re.test(text) && !r.ok(S, B)).map(r => `${r.why}: «${text.match(r.re)[0]}»`);
}

export function checkVoice(S, text, where, B = {}) {
  if (voiceConfig.onText) voiceConfig.onText(S, text, where);
  const errs = voiceErrors(S, text, B);
  if (!errs.length) return;
  const msg = `${where}: ${errs.join('; ')}`;
  if (voiceConfig.strict) throw new InvariantError(msg);
  console.warn(msg); // eslint-disable-line no-console
}
