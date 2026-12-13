// 卷轴地图：每卷的形制（层数、列数）各不相同 + 首领，竖向滚动
import { h, anim, wait } from '../dom.js';
import { stage } from '../stage.js';
import { app, persistRun } from '../state.js';
import { reachable, enterNode, usePotionOutside } from '../../engine/run.js';
import { ENEMIES, ACTS } from '../../data/enemies.js';
import { topbar } from '../topbar.js';
import { deckView, tip, toast } from '../overlays.js';
import { sfx } from '../audio.js';
import { landscape, enso } from '../art.js';
import { ICON } from '../icons.js';
import { beastArt, hasBeast } from '../beasts.js';
import { warmCardArt } from '../cardview.js';
import { toRun, music } from '../nav.js';
import { openMenu } from './menu.js';
import * as FX from '../fx.js';
import { LAYOUTS } from '../../engine/mapgen.js';
import { omenInfo, variantName, variantNote } from '../../data/omens.js';
import { EL } from '../../core/elements.js';

const NODE_IC = { fight: 'claw', elite: 'demon', event: 'cloud', shop: 'cash', rest: 'camp', treasure: 'chest', mystery: 'question' };
export const NODE = {
  fight: { g: '妖', name: '妖兽', desc: '与山间妖兽交手，胜后可获得卡牌与金币。' },
  elite: { g: '凶', name: '大妖', desc: '凶悍的大妖，危险，但必定掉落一件法宝。' },
  event: { g: '奇', name: '奇遇', desc: '未知的际遇，可能是机缘，也可能是陷阱。' },
  shop: { g: '市', name: '坊市', desc: '购买卡牌、法宝与丹药，或花钱「洗髓」删去一张牌。' },
  rest: { g: '憩', name: '洞府', desc: '打坐回复生命，或悟道升级一张卡牌。' },
  treasure: { g: '宝', name: '秘藏', desc: '一处秘藏，必定获得一件法宝。' },
  mystery: { g: '？', name: '迷雾', desc: '云遮雾绕，踏入方知是何际遇：多为奇遇，也可能是妖兽、坊市或秘藏。' },
  boss: { g: '首', name: '首领', desc: '本卷的镇山之主。' },
};

export function mount(root) {
  const run = app.run;
  const map = run.map;
  const theme = ACTS[run.act].theme;
  music(theme === 'guixu' ? 'night' : 'calm');
  const dark = theme === 'guixu';
  root.classList.add('map', dark ? 'dark' : 'light');
  warmCardArt(run.deck);
  const tb = topbar({
    onDeck: () => deckView({ title: '牌组', cards: run.deck }),
    onMenu: () => openMenu(),
    onUseOutside: (slot) => {
      if (usePotionOutside(run, slot)) {
        sfx.heal();
        persistRun();
        tb.update();
      }
    },
    onChange: () => {
      persistRun();
      tb.update();
    },
  });
  const bg = h('div.scr-bg.mist' + (dark ? '.dark' : ''), { style: { backgroundImage: `url(${landscape(theme, stage.W, stage.H, run.seed % 37 + 7)})` } });
  const veil = h('div.map-veil' + (dark ? '.dark' : ''));
  const scroll = h('div.map-scroll');
  const inner = h('div.map-inner');
  scroll.append(inner);
  root.append(bg, veil, scroll, tb.el);

  const P = stage.portrait;
  const mapW = Math.min(stage.W - (P ? 40 : 420), P ? 680 : 780);
  const rowH = P ? 100 : 86;
  const bossH = 250;
  const padTop = map.layout || map.omen ? 246 : 150; // 有形制、异象题签时卷首留高一些
  const padBot = 120;
  const totalH = padTop + bossH + rowH * (map.rows - 1) + padBot;
  inner.style.height = totalH + 'px';
  inner.style.width = mapW + 'px';
  const X = (n) => n.x * mapW;
  const Y = (n) => padTop + bossH + (map.rows - 1 - n.r) * rowH;
  const bossPos = { x: mapW / 2, y: padTop + bossH * 0.42 };

  // 卷首标题
  const bossIds = map.boss;
  const bd = ENEMIES[bossIds[0]];
  const bv = map.bossVar || null;
  const bossName = variantName(bossIds[0], bv);
  const lay = LAYOUTS[map.layout];
  const om = omenInfo(map);
  inner.append(
    h(
      'div.map-head',
      { style: { top: '30px' } },
      h('b', { text: ACTS[run.act].title }),
      h('small', { text: ACTS[run.act].sub }),
      lay || om
        ? h('div.map-omen', {
            html: `${lay ? `<div class="mo-row"><span class="mo-k">形制</span><b>${lay.name}</b><i>${lay.desc}</i></div>` : ''}${om ? `<div class="mo-row"><span class="mo-k red">异象</span><b>${om.name}</b><i>${om.desc}</i></div>` : ''}`,
          })
        : null,
    ),
  );

  // 连线
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'map-lines');
  svg.setAttribute('width', mapW);
  svg.setAttribute('height', totalH);
  svg.setAttribute('viewBox', `0 0 ${mapW} ${totalH}`);
  inner.append(svg);
  const pathSet = new Set();
  for (let i = 0; i < run.path.length - 1; i++) pathSet.add(run.path[i] + '>' + run.path[i + 1]);
  const reach = new Set(reachable(run));
  const line = (x1, y1, x2, y2, taken, seed) => {
    const p = document.createElementNS(NS, 'path');
    const mx = (x1 + x2) / 2 + ((seed % 7) - 3) * 3,
      my = (y1 + y2) / 2;
    const d = `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    // 路底一道淡墨晕，上面是点出来的小路（走过的是一笔朱砂）
    const w = document.createElementNS(NS, 'path');
    w.setAttribute('d', d);
    w.setAttribute('class', taken ? 'wash taken' : 'wash');
    svg.append(w);
    p.setAttribute('d', d);
    p.setAttribute('class', taken ? 'taken' : 'road');
    svg.append(p);
  };
  let k = 0;
  for (const n of Object.values(map.nodes)) {
    for (const nid of n.next) {
      const m = map.nodes[nid];
      line(X(n), Y(n) - 24, X(m), Y(m) + 24, pathSet.has(n.id + '>' + nid), k++);
    }
    if (n.r === map.rows - 1) line(X(n), Y(n) - 24, bossPos.x, bossPos.y + 86, pathSet.has(n.id + '>boss'), k++);
  }

  // 节点
  const visited = new Set(run.path);
  const curId = run.pos;
  const onPath = (id) => visited.has(id);
  for (const n of Object.values(map.nodes)) {
    const t = NODE[n.type];
    const isReach = reach.has(n.id);
    const cls = ['mnode', 't-' + n.type];
    if (onPath(n.id)) cls.push('visited');
    if (n.id === curId) cls.push('current');
    if (isReach) cls.push('reach');
    if (!isReach && !onPath(n.id) && (run.pos ? n.r <= (map.nodes[run.pos]?.r ?? -1) : false)) cls.push('past');
    if (n.type === 'mystery') cls.push(n.real ? 'revealed' : 'veiled');
    const b = h('button.' + cls.join('.'), { html: ICON[NODE_IC[n.real || n.type]], style: { left: X(n) + 'px', top: Y(n) + 'px', '--enso': `var(--enso-${(n.r * 7 + Math.round(n.x * 10)) % 3 + 1})` } });
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isReach) choose(n.id, b);
      else {
        sfx.click();
        const rt = n.real ? NODE[n.real] : null;
        tip(b, `<div class="tip-title"><b>${rt ? `迷雾 · ${rt.name}` : t.name}</b><small>第${n.r + 1}层</small></div><div>${rt ? `雾散之后，原来是${rt.name}。` : t.desc}</div>`);
      }
    });
    inner.append(b);
  }
  // 首领
  const bossReach = reach.has('boss');
  const bossEl = h(
    'button.mboss' + (bossReach ? '.reach' : '') + (run.pos === 'boss' ? '.current' : ''),
    { style: { left: bossPos.x + 'px', top: bossPos.y + 'px' } },
    h('img', { src: enso(190, '#7d1d10', 11), alt: '' }),
    hasBeast(bossIds[0]) ? h('img.mb-art', { src: beastArt(bossIds[0], bv?.el || bd.el, 320), alt: '' }) : h('span.mb-g', { text: bd.glyph }),
    h('span.mb-n', { text: bossName }),
  );
  bossEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (bossReach) choose('boss', bossEl);
    else tip(bossEl, `<div class="tip-title"><b>${bossName}</b><small>本卷首领 · ${EL[bv?.el || bd.el]?.name || '无'}属</small></div>${bv ? `<div class="tip-note">${variantNote(bossIds[0], bv)}</div>` : ''}<div class="tip-lore">${bd.lore}</div>`);
  });
  inner.append(bossEl);

  // 图例
  const legend = h(
    'div.map-legend',
    ...['fight', 'elite', 'event', 'shop', 'rest', 'treasure', 'mystery'].filter((t) => t !== 'mystery' || Object.values(map.nodes).some((n) => n.type === 'mystery')).map((t) => h('div.lg-row', h('span.lg-g.t-' + t, { html: ICON[NODE_IC[t]] }), h('span', { text: NODE[t].name }))),
  );
  root.append(legend);
  if (P) {
    legend.classList.add('collapsed');
    legend.addEventListener('click', (e) => {
      e.stopPropagation();
      legend.classList.toggle('collapsed');
    });
  }

  // 初次进入时提示
  if (!run.pos && run.act === 1 && run.floor === 0) {
    setTimeout(() => toast('选择一条路线，从最下方出发', 2200), 500);
  }

  // 滚动到当前位置
  requestAnimationFrame(() => {
    const focusY = run.pos === 'boss' ? bossPos.y : run.pos ? Y(map.nodes[run.pos]) - rowH : padTop + bossH + (map.rows - 1) * rowH;
    const target = Math.max(0, focusY - scroll.clientHeight * 0.55);
    const startY = run.pos ? target + rowH * 1.2 : totalH;
    scroll.scrollTop = startY;
    scroll.scrollTo({ top: target, behavior: 'smooth' });
  });

  let going = false;
  async function choose(id, el) {
    if (going) return;
    going = true;
    sfx.stamp();
    const r = el.getBoundingClientRect();
    el.classList.add('chosen');
    const sr = { x: (r.left + r.width / 2 - stage.ox) / stage.scale, y: (r.top + r.height / 2 - stage.oy) / stage.scale };
    FX.inkSplash(sr.x, sr.y, 'rgba(181,48,31,.6)', 16);
    await wait(380);
    enterNode(run, id);
    persistRun();
    toRun();
  }
  return {};
}
