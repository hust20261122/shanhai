// 卡牌的 DOM 渲染与放大查看
import { h } from './dom.js';
import { CARDS, cardDesc, cardFace, cardTail, canUpgrade, SEEDS } from '../data/cards.js';
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';
import { cardArt } from './art.js';
import { cardInk, cardArtCached } from './cardink.js';
import { TYPE_SHORT, TYPE_NAME, RARITY_NAME, KEYWORDS } from '../engine/effects.js';
import { CHARACTERS } from '../data/characters.js';
import { STATUS } from '../engine/statuses.js';

export function costText(card, c) {
  const def = CARDS[card.id];
  if (def.cost == null) return '';
  if (def.cost === 'X') return 'X';
  if (c) return String(c.costOf(card));
  return String(card.up && def.costU != null ? def.costU : def.cost);
}

const TAIL_CLS = { 保留: 'rt', 虚无: 'et', 消耗: 'ex' };
const tailHtml = (card) => {
  const t = cardTail(card);
  return t.length ? `<div class="ctail">${t.map((n) => `<span class="${TAIL_CLS[n]}">${n}</span>`).join('')}</div>` : '';
};
// 品阶印：灵品、仙品在牌顶正中压一枚小印（凡品、起始牌不压）
const RAR_SEAL = { U: '灵', R: '仙' };

export function cardEl(card, o = {}) {
  const def = CARDS[card.id];
  const el = card.el || def.el;
  const variant = hashStr(card.id) % 3;
  const root = h('div.card', { class: `el-${el} r-${def.rar} t-${def.type}${card.up ? ' up' : ''}${o.cls ? ' ' + o.cls : ''}` });
  root.dataset.uid = card.uid || '';
  const cost = costText(card, o.c);
  const baseCost = def.cost === 'X' ? 'X' : def.cost == null ? '' : String(card.up && def.costU != null ? def.costU : def.cost);
  const ch = def.char ? CHARACTERS[def.char] : null;
  root.innerHTML = `
    <div class="cbg"></div>
    <div class="cart" style="background-image:url(${cardArt(el, variant)})"><img class="cill" alt="" draggable="false"></div>
    <div class="cname"><span>${def.name}${card.up ? '<b class="cup">+</b>' : ''}</span></div>
    ${RAR_SEAL[def.rar] ? `<div class="crar" title="${RARITY_NAME[def.rar]}">${RAR_SEAL[def.rar]}</div>` : ''}
    ${cost !== '' ? `<div class="ccost${o.c && +cost < +baseCost ? ' cheap' : ''}${o.c && +cost > +baseCost ? ' dear' : ''}">${cost}</div>` : ''}
    <div class="ctype">${TYPE_SHORT[def.type]}</div>
    <div class="cel">${EL[el].name}</div>
    ${ch ? `<div class="cchar" title="${ch.title}专属">${ch.glyph}</div>` : ''}
    <div class="cdesc"><div class="cd">${cardFace(card, o.c || null, { target: o.target, upPreview: o.upPreview })}</div></div>
    ${tailHtml(card)}
    ${def.rar === 'R' ? '<div class="cfoil"><i></i></div>' : def.rar === 'U' ? '<div class="cfoil"></div>' : ''}
  `;
  if (o.price != null) root.append(h('div.cprice', { html: `<i class="coin-dot"></i>${o.price}` }));
  densify(root.querySelector('.cdesc'));
  const img = root.querySelector('.cill');
  const url = cardArtCached(card.id, el);
  if (url) {
    img.src = url;
    img.classList.add('on');
  } else queueInk(img, card.id, def, el);
  return root;
}

// 空闲时把整副牌的插画先画进缓存（在地图上调用），进战斗抽牌时就不必现画
export function warmCardArt(cards) {
  const idle = globalThis.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  const todo = [...new Map(cards.map((c) => [c.id + '_' + (c.el || CARDS[c.id].el), c])).values()].filter((c) => !cardArtCached(c.id, c.el || CARDS[c.id].el));
  const step = (dl) => {
    while (todo.length && dl.timeRemaining() > 4) {
      const c = todo.shift();
      cardInk(c.id, CARDS[c.id], c.el || CARDS[c.id].el);
    }
    if (todo.length) idle(step, { timeout: 2000 });
  };
  if (todo.length) idle(step, { timeout: 2000 });
}

// 插画是现画的：排队，每帧只画约 8ms，画好淡入；同一张牌之后都走缓存
const inkQ = [];
let inkOn = false;
function queueInk(img, id, def, el) {
  inkQ.push({ img, id, def, el, tries: 0 });
  if (!inkOn) {
    inkOn = true;
    requestAnimationFrame(pumpInk);
  }
}
function pumpInk() {
  const t0 = performance.now();
  // 先画看得见的（图录一屏之外的牌往后排）
  if (inkQ.length > 6) {
    const vh = innerHeight;
    const vis = (j) => {
      const r = j.img.getBoundingClientRect();
      return r.bottom > 0 && r.top < vh && r.width > 0 ? 0 : 1;
    };
    for (const j of inkQ) j.v = vis(j);
    inkQ.sort((a, b) => a.v - b.v);
  }
  while (inkQ.length && performance.now() - t0 < 8) {
    const j = inkQ.shift();
    // 还没挂到页面上：再等一轮；仍不在就作罢（飞走的幻影牌、已关闭的界面）
    if (!j.img.isConnected) {
      if (j.tries++ < 1) inkQ.push(j);
      continue;
    }
    j.img.src = cardInk(j.id, j.def, j.el);
    j.img.decode?.().catch(() => {});
    j.img.classList.add('on');
  }
  if (inkQ.length) requestAnimationFrame(pumpInk);
  else inkOn = false;
}

// 描述过长时缩小字号：先按字数估一档，挂到页面后再实际量一次，放不下就继续收小
const LV = ['', 'dense', 'denser', 'densest'];
function densify(desc) {
  if (!desc) return;
  let len = 0;
  for (const t of desc.querySelectorAll('.ctx')) len += t.textContent.length;
  len += desc.querySelectorAll('.chip').length * 4;
  for (const c of LV) if (c) desc.classList.remove(c);
  const lv = len > 52 ? 2 : len > 36 ? 1 : 0;
  if (lv) desc.classList.add(LV[lv]);
  queueFit(desc);
}
const fitQ = new Map();
let fitOn = false;
function queueFit(desc) {
  fitQ.set(desc, 0);
  if (!fitOn) {
    fitOn = true;
    requestAnimationFrame(runFit);
  }
}
function runFit() {
  fitOn = false;
  // 每轮先统一量、再统一改，一帧最多三轮排版
  for (let round = 0; round < 3; round++) {
    const over = [];
    for (const [d, tries] of fitQ) {
      if (!d.isConnected || !d.clientHeight) {
        // 还没上屏（或在隐藏层里）：之后几帧再试，仍不行就作罢
        if (round === 0) tries < 4 ? fitQ.set(d, tries + 1) : fitQ.delete(d);
        continue;
      }
      if (d.firstElementChild.scrollHeight > d.clientHeight + 1) over.push(d);
      else fitQ.delete(d);
    }
    if (!over.length) break;
    for (const d of over) {
      const i = LV.findIndex((c) => c && d.classList.contains(c));
      const next = LV[Math.max(0, i) + 1];
      if (!next) {
        fitQ.delete(d);
        continue;
      }
      if (i > 0) d.classList.remove(LV[i]);
      d.classList.add(next);
    }
  }
  if (fitQ.size) {
    fitOn = true;
    requestAnimationFrame(runFit);
  }
}

// 更新卡牌上的动态数值（战斗中）
export function refreshCard(root, card, c, target) {
  const desc = root.querySelector('.cdesc');
  if (desc) {
    const html = cardFace(card, c, { target });
    const inner = desc.firstElementChild;
    if (inner && inner._html !== html) {
      inner.innerHTML = html;
      inner._html = html;
      densify(desc);
    }
  }
  const cost = root.querySelector('.ccost');
  if (cost) {
    const def = CARDS[card.id];
    const base = def.cost === 'X' ? 'X' : String(card.up && def.costU != null ? def.costU : def.cost);
    const now = costText(card, c);
    cost.textContent = now;
    cost.classList.toggle('cheap', now !== 'X' && +now < +base);
    cost.classList.toggle('dear', now !== 'X' && +now > +base);
  }
  const tail = tailHtml(card);
  const oldTail = root.querySelector('.ctail');
  if ((oldTail?.outerHTML || '') !== tail) {
    oldTail?.remove();
    if (tail) root.querySelector('.cdesc').insertAdjacentHTML('afterend', tail);
  }
  const name = root.querySelector('.cname span');
  const def = CARDS[card.id];
  if (name) name.innerHTML = def.name + (card.up ? '<b class="cup">+</b>' : '');
  root.classList.toggle('up', !!card.up);
  const el = card.el || def.el;
  for (const k of Object.keys(EL)) root.classList.toggle('el-' + k, k === el);
  const elTag = root.querySelector('.cel');
  if (elTag) elTag.textContent = EL[el].name;
}

// 从描述中提取关键词释义
export function keywordsOf(card) {
  const def = CARDS[card.id];
  const html = cardDesc(card, null, {});
  const names = [];
  const re = /<em class="kw">(.*?)<\/em>/g;
  let m;
  while ((m = re.exec(html))) if (!names.includes(m[1])) names.push(m[1]);
  if (def.sheng?.length && !names.includes('相生')) names.unshift('相生');
  if (def.type === 'atk' && (card.el || def.el) !== 'none' && !names.includes('克制')) names.push('克制');
  return names.filter((n) => KEYWORDS[n]).map((n) => ({ name: n, desc: KEYWORDS[n] }));
}

// 放大查看
export function inspectCard(card, o = {}) {
  const def = CARDS[card.id];
  let showUp = false;
  const wrap = h('div.inspect', { onclick: () => close() });
  const holder = h('div.inspect-card');
  const side = h('div.inspect-side');
  const render = () => {
    holder.innerHTML = '';
    const shown = showUp ? { ...card, up: true } : card;
    holder.append(cardEl(shown, { c: o.c, upPreview: showUp, target: o.target }));
    side.innerHTML = '';
    const el = card.el || def.el;
    side.append(
      h('div.kw-head', { html: `<b class="el-txt el-${el}">${EL[el].name}</b> · ${TYPE_NAME[def.type]} · ${RARITY_NAME[def.rar]}${def.char ? ` · ${CHARACTERS[def.char].title}专属` : ''}` }),
    );
    side.append(h('div.kw-full', { html: cardDesc(shown, o.c || null, { target: o.target, upPreview: showUp }) }));
    for (const k of keywordsOf(shown)) side.append(h('div.kw-item', h('b', { text: k.name }), h('span', { text: k.desc })));
    if (def.flavor) side.append(h('div.kw-flavor', { text: def.flavor }));
    if (o.allowUpgradePreview !== false && canUpgrade(card)) {
      side.append(
        h('button.btn.small.ghost', {
          text: showUp ? '查看原版' : '查看升级',
          onclick: (e) => {
            e.stopPropagation();
            showUp = !showUp;
            render();
          },
        }),
      );
    }
  };
  render();
  wrap.append(h('div.inspect-body', holder, side));
  (o.parent || document.getElementById('stage')).append(wrap);
  wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  holder.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1)' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  function close() {
    wrap.remove();
    o.onClose?.();
  }
  return { close };
}

export function seedDesc(id) {
  const s = SEEDS[id];
  return s ? `${s.name}：成长${s.grow}后开花，${s.desc}。` : '';
}
export function statusInfo(k, n) {
  const d = STATUS[k];
  return d ? `${d.name}${d.kind === 'flag' && n <= 1 ? '' : ' ' + n}：${d.desc(n)}` : k;
}
