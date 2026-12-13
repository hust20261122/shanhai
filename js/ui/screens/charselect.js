// 择一道统：选择角色与天劫难度
import { h } from '../dom.js';
import { stage } from '../stage.js';
import { app, meta, persistRun, scanSeen } from '../state.js';
import { CHARACTERS, CHAR_ORDER } from '../../data/characters.js';
import { RELICS } from '../../data/relics.js';
import { EL } from '../../core/elements.js';
import { ASC_DESC, MAX_ASC } from '../../engine/asc.js';
import { newRun } from '../../engine/run.js';
import { enso, landscape, cardArt } from '../art.js';
import { sfx } from '../audio.js';
import { go, toRun } from '../nav.js';

export function mount(root) {
  let pick = app.lastChar && CHARACTERS[app.lastChar] ? app.lastChar : 'sword';
  const ascOf = (id) => Math.min(MAX_ASC, meta.chars[id]?.maxAsc ?? 0);
  let asc = Math.min(app.lastAsc ?? 0, ascOf(pick));
  const bg = h('div.scr-bg.mist', { style: { backgroundImage: `url(${landscape('qingqiu', stage.W, stage.H, 21)})` } });
  const head = h('div.cs-head', h('b', { text: '择一道统' }), h('small', { text: '三条修行之路，共用五行卡池，各有亲和与绝技' }));
  const list = h('div.cs-list');
  const cardsEl = {};
  for (const id of CHAR_ORDER) {
    const ch = CHARACTERS[id];
    const rec = meta.chars[id] || {};
    const rel = RELICS[ch.relic];
    const el = h(
      'button.cs-card',
      { style: { '--c': ch.color } },
      h('div.cs-fig', h('div.cs-disc', { style: { backgroundImage: `url(${cardArt(ch.els[0], 1)})` } }), h('img', { src: enso(170, '#1c1a17', 5 + id.length), alt: '' }), h('span', { text: ch.glyph })),
      h(
        'div.cs-info',
        h('div.cs-name', h('b', { text: ch.name }), h('small', { text: `${ch.title} · ${ch.sect}` })),
        h('div.cs-els', { html: ch.els.map((e) => `<i class="el-txt el-${e}">${EL[e].name}</i>`).join('') + `<span>生命 ${ch.hp}</span><span>${ch.style}</span>` }),
        h('div.cs-blurb', { text: ch.blurb }),
        h('div.cs-mech', { html: ch.mech.replace(/^([^：]+)：/, '<b>$1</b>：') }),
        h('div.cs-relic', { html: `<i class="relic-dot">${rel.glyph}</i><b>${rel.name}</b>　${rel.desc}` }),
        h('div.cs-rec', { text: rec.runs ? `战绩：${rec.wins || 0} 胜 / ${rec.runs} 局${rec.maxAsc ? ` · 天劫解锁至 ${ascOf(id)}` : ''}` : '尚未踏上此道' }),
      ),
    );
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pick !== id) {
        pick = id;
        asc = Math.min(asc, ascOf(id));
        sfx.card(ch.els[0]);
        render();
      }
    });
    cardsEl[id] = el;
    list.append(el);
  }
  const ascBox = h('div.cs-asc');
  const back = h('button.btn.ghost', { text: '返回', onclick: () => (sfx.click(), go('title')) });
  const start = h('button.btn.primary', { text: '启程', onclick: () => begin() });
  root.append(bg, h('div.tt-veil'), head, list, ascBox, h('div.cs-foot', back, start));
  root.classList.add(stage.portrait ? 'tp' : 'tl');

  function render() {
    for (const id of CHAR_ORDER) cardsEl[id].classList.toggle('on', id === pick);
    const max = ascOf(pick);
    ascBox.innerHTML = '';
    const dec = h('button.asc-btn', { text: '‹', disabled: asc <= 0 });
    const inc = h('button.asc-btn', { text: '›', disabled: asc >= max });
    dec.onclick = (e) => (e.stopPropagation(), asc > 0 && (asc--, sfx.click(), render()));
    inc.onclick = (e) => (e.stopPropagation(), asc < max && (asc++, sfx.click(), render()));
    ascBox.append(
      h('span.asc-l', { text: '天劫' }),
      dec,
      h('b.asc-n' + (asc ? '.hot' : ''), { text: asc }),
      inc,
      h('span.asc-d', { html: (asc ? ASC_DESC.slice(1, asc + 1).map((d) => d.replace(/^.+?：/, '')).join('；') : ASC_DESC[0]) + (max < MAX_ASC ? `<small>　以当前最高天劫通关可解锁下一重</small>` : '') }),
    );
  }
  function begin() {
    sfx.gong();
    app.lastChar = pick;
    app.lastAsc = asc;
    const run = newRun(pick, asc);
    run.screen = 'actIntro';
    app.run = run;
    scanSeen();
    persistRun();
    toRun({ slow: true });
  }
  render();
  return {};
}
