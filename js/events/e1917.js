// 1917 onward. Placeholder-level content kept from the engine stage; the revolution and
// civil war are the next content block.

import { EV } from '../engine/events.js';
import { setFlag, people, fillAnketa, TRUTH, learns } from '../engine/state.js';
import { imperial, soviet, literate } from './helpers.js';

EV('draft.1917', {
  kind: 'key', when: { from: 1917.08, to: 1917.17 }, sex: 'm',
  who: S => imperial(S) && S.service.length === 0 && S.place !== 'front.ww1',
  title: 'Призыв',
  reads: ['people.*', 'edu'], writes: ['service', 'record', 'flags.*', 'people.*'],
  text: S => `Третьего февраля объявлен призыв новобранцев срока 1919 года. Вам восемнадцать. Новобранцев отправляют в запасные полки — в Петроград, в Москву, в губернские города; казармы переполнены, спят на нарах в три яруса.${people(S, 'sibling').some(p => p.flags.atWar) ? ' Старший брат на фронте с четырнадцатого года.' : ''}`,
  choices: [
    { id: 'go', text: 'Явиться в присутствие',
      fx: S => { S.service.push({ army: 'RIA', from: S.t, to: null }); setFlag(S, 'ww1soldier'); },
      log: 'Призван в армию 3 февраля 1917' },
    { id: 'lgota', text: 'Просить льготу как единственный сын',
      req: S => !people(S, 'sibling').some(p => p.sex === 'm') || 'у вас есть брат: льгота первого разряда не положена',
      fx: S => setFlag(S, 'draftExempt'), log: 'Получил льготу I разряда' },
    { id: 'hide', text: 'Не являться. Пересидеть у родни',
      fx: S => { for (const p of people(S, 'mother')) learns(S, p.id, 'draftEvasion'); },
      roll: { p: 0.35,
        good: { fx: S => setFlag(S, 'draftEvader'), text: 'Через три недели в Петрограде рухнула власть, и про вас забыли.' },
        bad: { fx: S => { S.record.push({ t: S.t, article: 'уклонение от воинской повинности', term: 0 });
          S.service.push({ army: 'RIA', from: S.t + 0.05, to: null }); setFlag(S, 'ww1soldier'); },
          text: 'Урядник нашёл вас на сеновале. Под конвоем — в запасной полк.' } } },
  ],
});

EV('anketa.1924', {
  kind: 'key', when: { from: 1924.0, to: 1925.0 }, who: S => soviet(S) && literate(S),
  title: 'Анкета',
  reads: ['origin', 'service'], writes: ['anketa.*', 'people.*', 'flags.*'],
  text: 'На службу без анкеты не берут. Пункт третий: «Социальное происхождение». Пункт седьмой: «Служили ли в белых армиях». В отделе кадров сидит бывший матрос с орденом Красного Знамени.',
  choices: [
    { id: 'truth', text: 'Писать как есть',
      fx: S => { fillAnketa(S, 'socialOrigin'); fillAnketa(S, 'whiteService'); }, log: 'Анкета 1924: всё как есть' },
    { id: 'lie', text: 'Написать «из крестьян»',
      when: S => TRUTH.socialOrigin(S) !== 'peasant',
      fx: S => { fillAnketa(S, 'socialOrigin', 'peasant'); fillAnketa(S, 'whiteService');
        for (const p of Object.values(S.people)) if (p.alive && ['father', 'mother', 'sibling'].includes(p.rel)) learns(S, p.id, 'falseOrigin');
        setFlag(S, 'hidOrigin'); },
      log: 'В анкете 1924 скрыл происхождение' },
  ],
});


