// Historical roles are reachable by those who could have had them, and only by them
// (CONTENT.md §6.7). A role is an entry of S.roles: { ev, role, t }.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../js/content.js';
import { liveOne } from '../js/engine/sim.js';
import { EVENTS } from '../js/engine/events.js';
import { createLife } from '../js/engine/state.js';

const STRATS = ['random', 'first', 'last'];

// Live up to n lives under the locks; return the first that took the role.
function findRole(role, locks, n) {
  for (let seed = 1; seed <= n; seed++) {
    const { S } = liveOne(seed, STRATS[seed % 3], locks);
    if (S.roles.some(r => r.role === role)) return S;
  }
  return null;
}

// role, audience, lives to try
const REACH = [
  ['latStrelok', { ethnicity: 'latvian', sex: 'm' }, 60],
  ['leftSRRevolt', { ethnicity: 'latvian', sex: 'm' }, 150],
  ['kalpak', { ethnicity: 'latvian', sex: 'm' }, 150],
  ['optant', { place: 'warsaw.city', ethnicity: 'polish', sex: 'm' }, 60],
  ['warsaw1920', { place: 'warsaw.city', ethnicity: 'polish', sex: 'm' }, 400],
  ['jablonna', { place: 'warsaw.city', ethnicity: 'jewish', sex: 'm' }, 400],
  ['whiteVolunteer', { place: 'spb.city', estate: 'noble', sex: 'm' }, 100],
  ['crimeaEvac', { place: 'spb.city', estate: 'noble', sex: 'm' }, 200],
  ['victim', { place: 'kiev.shtetl', ethnicity: 'jewish' }, 30],
  ['rescuer', { place: 'kiev.shtetl', ethnicity: 'ukrainian' }, 60],
  ['witness', { place: 'kiev.shtetl', ethnicity: 'ukrainian' }, 150],
  ['grave', { place: 'kiev.shtetl', ethnicity: 'ukrainian' }, 60],
  ['insurgent', { place: 'poltava.village', sex: 'm' }, 60],
  ['partisan', { place: 'poltava.village', sex: 'm' }, 150],
  ['volgaRising', { place: 'volga.colony' }, 100],
  ['kombed', { place: 'ryazan.village', estate: 'peasant' }, 300],
  ['nurse', { place: 'spb.city', sex: 'f' }, 60],
  ['redVolunteer', { place: 'lutsk.village', sex: 'm' }, 500],
];

for (const [role, locks, n] of REACH) {
  test(`role ${role} is reachable for ${JSON.stringify(locks)}`, () => {
    assert.ok(findRole(role, locks, n), `${role}: ни одной жизни из ${n}`);
  });
}

test('a Latvian rifleman of 1918 hears of Iskolat and stands guard in Moscow', () => {
  const S = findRole('latStrelok', { ethnicity: 'latvian', sex: 'm' }, 60);
  const ev = EVENTS['strelki.1918'];
  const L = createLife(1, { ethnicity: 'latvian', sex: 'm' });
  L.t = 1918.3; L.place = 'moscow.city';
  assert.match(typeof ev.text === 'function' ? ev.text(L) : ev.text, /Исколат/);
  assert.ok(S.service.some(s => s.army === 'RKKA'));
});

// Who could not have had a role does not get it.
test('roles stay with their people: riflemen are Latvians, no Jew joins the Whites', () => {
  const bad = [];
  for (const [locks, n] of [[{ place: 'livonia.village', ethnicity: 'german', sex: 'm' }, 200], [{ place: 'kiev.shtetl', ethnicity: 'jewish' }, 300]]) {
    for (let seed = 1; seed <= n; seed++) {
      const { S } = liveOne(seed, STRATS[seed % 3], locks);
      for (const r of S.roles) {
        if (r.ev === 'file.1937' && r.role === 'grave' && !S.flags.sovService && !S.flags.ledger && !S.flags.backing) bad.push(seed+': no standing to give official testimony');
        if (r.role === 'latStrelok' && S.origin.ethnicity !== 'latvian') bad.push(`${seed}: ${S.origin.ethnicity} latStrelok`);
        if (['whiteVolunteer', 'crimeaEvac'].includes(r.role) && S.origin.confession === 'judaism') bad.push(`${seed}: Jew ${r.role}`);
        if (r.ev === 'shtetl.pogrom.1919' && r.role === 'grave' && S.origin.confession === 'judaism') bad.push(`${seed}: Jew grave`);
      }
    }
  }
  assert.deepEqual(bad, []);
});
