// 奇遇
import { h, anim, wait } from '../dom.js';
import { stage } from '../stage.js';
import { app, persistRun } from '../state.js';
import { eventChoices, chooseEvent, finishEventPick, finishEventCards, eventFight, leaveEvent, pickable, usePotionOutside } from '../../engine/run.js';
import { EVENTS, eventText } from '../../data/events.js';
import { ACTS } from '../../data/enemies.js';
import { topbar } from '../topbar.js';
import { deckView, cardChoice, elementChoice } from '../overlays.js';
import { sfx } from '../audio.js';
import { landscape, enso } from '../art.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';

const PICK_TITLE = { remove: '删去', upgrade: '升级', transform: '化形', duplicate: '复制', element: '转换属性' };

export function mount(root) {
  const run = app.run;
  const ev0 = run.event;
  if (!ev0) {
    run.screen = 'map';
    return toRun({ instant: true });
  }
  const ev = EVENTS[ev0.id];
  const theme = ACTS[run.act].theme;
  music(theme === 'guixu' ? 'night' : 'calm');
  const tb = topbar({
    onDeck: () => deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu(),
    onUseOutside: (slot) => usePotionOutside(run, slot) && (sfx.heal(), persistRun(), tb.update()),
    onChange: () => (persistRun(), tb.update()),
  });
  const bg = h('div.scr-bg.mist' + (theme === 'guixu' ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(theme, stage.W, stage.H, 300 + (run.floor % 3))})` } });
  const scroll = h('div.ev-scroll');
  const fig = h('div.ev-fig', h('img', { src: enso(200, '#1c1a17', 31 + ev0.id.length), alt: '' }), h('span', { text: ev.glyph || '奇' }));
  const title = h('div.ev-title', { text: ev.title });
  const text = h('div.ev-text');
  const choices = h('div.ev-choices');
  scroll.append(fig, title, text, choices);
  root.append(bg, h('div.rw-veil'), scroll, tb.el);
  root.classList.add(stage.portrait ? 'tp' : 'tl');

  const para = (t) => t.split('\n').filter(Boolean).map((p) => `<p>${p}</p>`).join('');

  function renderChoose() {
    text.innerHTML = para(eventText(run));
    choices.innerHTML = '';
    eventChoices(run).forEach((c, i) => {
      const b = h('button.ev-choice' + (c.disabled ? '.off' : ''), { html: `<b>${c.label}</b>${c.desc ? `<small>${c.desc}</small>` : ''}` });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (c.disabled) return sfx.error();
        sfx.page();
        chooseEvent(run, i);
        tb.update();
        persistRun();
        step();
      });
      choices.append(b);
    });
  }
  async function step() {
    const ev1 = run.event;
    if (!ev1) return;
    const out = ev1.outcome || {};
    if (ev1.stage === 'choose') return renderChoose();
    text.innerHTML = para(out.text || '');
    text.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    choices.innerHTML = '';
    if (ev1.stage === 'pick') {
      const p = out.pick;
      const cands = pickable(run, p.mode);
      const btn = h('button.ev-choice', { html: `<b>${p.prompt}</b>` });
      choices.append(btn);
      let opening = false;
      const open = async () => {
        if (opening) return;
        opening = true;
        let extra;
        if (!cands.length) {
          finishEventPick(run, []);
          persistRun();
          return step();
        }
        const picked = await deckView({ title: PICK_TITLE[p.mode] || '选择', cards: cands, pick: { count: p.count || 1, prompt: p.prompt, upPreview: p.mode === 'upgrade', cancelable: false } });
        if (!picked) return (opening = false);
        if (p.mode === 'element') extra = await elementChoice('化为何种属性？');
        finishEventPick(run, picked.map((c) => c.uid), extra);
        sfx.bloom();
        persistRun();
        tb.update();
        step();
      };
      btn.addEventListener('click', (e) => (e.stopPropagation(), open()));
      setTimeout(open, 500);
      return;
    }
    if (ev1.stage === 'cards') {
      const btn = h('button.ev-choice', { html: '<b>查看机缘</b>' });
      choices.append(btn);
      let opening = false;
      const open = async () => {
        if (opening) return;
        opening = true;
        const ch = await cardChoice({ title: '择一卷符箓', options: out.cardChoice, skipText: '放弃' });
        finishEventCards(run, ch);
        if (ch != null) sfx.page();
        persistRun();
        tb.update();
        step();
      };
      btn.addEventListener('click', (e) => (e.stopPropagation(), open()));
      setTimeout(open, 500);
      return;
    }
    if (ev1.stage === 'fight') {
      const btn = h('button.ev-choice.danger', { html: '<b>迎战</b>' });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sfx.gong();
        eventFight(run);
        persistRun();
        toRun({ slow: true });
      });
      choices.append(btn);
      return;
    }
    const btn = h('button.ev-choice', { html: '<b>离开</b>' });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.page();
      leaveEvent(run);
      persistRun();
      toRun();
    });
    choices.append(btn);
  }
  step();
  scroll.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 420 });
  return {};
}
