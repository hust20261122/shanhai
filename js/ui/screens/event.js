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
import { inkScene } from '../cardink.js';

const PICK_TITLE = { remove: '删去', upgrade: '升级', transform: '化形', duplicate: '复制', element: '转换属性' };

// 奇遇插图：和卡牌插画同一套笔墨小景
const EVENT_SCENES = {
  gufu: 'mount|peak x=70 y=100 s=1|tree x=26 y=98 s=.75 k=tall|halo x=70 y=96',
  chatan: 'mist|tree x=116 y=98 s=.8|cloud x=34 y=28 s=.6|ding x=56 y=92 s=.6 fire=1 smoke=1|sage x=88 y=98 s=.62 aura=0',
  lingquan: 'water|stream|rock x=34 y=98 s=.6|lotus x=98 y=66 s=.7',
  xinmojie: 'dark|swirl x=70 y=50 r=38|sage x=70 y=94 s=.8 aura=1',
  jitan: 'mount|ding x=70 y=88 s=1.1 fire=1 smoke=1|stars n=8 lines=0',
  jianzhong: 'mist|mounds|sword x=46 y=58 a=-82 l=58|sword x=74 y=52 a=-96 l=72|sword x=100 y=60 a=-74 l=52',
  huxian: 'night|moon x=104 y=28 r=11|tree x=30 y=98 s=.8|blossom x=48 y=26 s=.8',
  dushi: 'mount|rock x=48 y=94 s=.85|rock x=96 y=96 s=.6|pill x=70 y=52 r=8 c=8fd0a8 dish=0',
  canbei: 'mist|rock x=70 y=96 s=1.2|tree x=120 y=98 s=.6 k=birch',
  yundao: 'mist|cloud x=104 y=34 s=.7|sage x=62 y=96 s=.95 aura=0',
  jinghu: 'water|moon x=70 y=30 r=12 ref=1|boat x=104 y=72 s=.55',
  dujie: 'dark|bolt x=70 n=3|sage x=70 y=98 s=.8 aura=1',
  liandan: 'dark|ding x=70 y=88 s=1.2 fire=1 smoke=2',
  baize: 'sky|halo x=70 y=92|stars n=12|cloud x=40 y=40 s=.6',
  shanshen: 'mount|peak x=70 y=98 s=.9|halo x=70 y=96|tree x=118 y=98 s=.7 k=tall|tree x=22 y=98 s=.6 k=tall',
};
const EVENT_EL = { lingquan: 'water', jinghu: 'water', liandan: 'fire', jitan: 'earth', dujie: 'metal', xinmojie: 'fire', jianzhong: 'metal', huxian: 'wood', chatan: 'wood', gufu: 'earth', shanshen: 'earth', baize: 'metal' };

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
  const sc = EVENT_SCENES[ev0.id];
  const fig = sc ? h('div.ev-fig.art', h('img', { src: inkScene('ev_' + ev0.id, sc, EVENT_EL[ev0.id] || 'none', 420, 296), alt: '' })) : h('div.ev-fig', h('img', { src: enso(200, '#1c1a17', 31 + ev0.id.length), alt: '' }), h('span', { text: ev.glyph || '奇' }));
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
