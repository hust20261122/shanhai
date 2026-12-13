// 卡牌的 DOM 渲染与放大查看
import { h } from './dom.js';
import { CARDS, cardDesc, cardFace, canUpgrade, SEEDS } from '../data/cards.js';
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';
import { cardArt } from './art.js';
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
    <div class="cart" style="background-image:url(${cardArt(el, variant)})"><span class="glyph">${def.glyph}</span></div>
    <div class="cname"><span>${def.name}${card.up ? '+' : ''}</span></div>
    ${cost !== '' ? `<div class="ccost${o.c && +cost < +baseCost ? ' cheap' : ''}${o.c && +cost > +baseCost ? ' dear' : ''}">${cost}</div>` : ''}
    <div class="ctype">${TYPE_SHORT[def.type]}</div>
    <div class="cel">${EL[el].name}</div>
    ${ch ? `<div class="cchar" title="${ch.title}专属">${ch.glyph}</div>` : ''}
    <div class="cdesc"><div class="cd">${cardFace(card, o.c || null, { target: o.target, upPreview: o.upPreview })}</div></div>
  `;
  if (o.price != null) root.append(h('div.cprice', { html: `<i class="coin-dot"></i>${o.price}` }));
  densify(root.querySelector('.cdesc'));
  return root;
}

// 描述过长时缩小字号（只数文字部分，图标签不算）
function densify(desc) {
  if (!desc) return;
  let len = 0;
  for (const t of desc.querySelectorAll('.ctx')) len += t.textContent.length;
  len += desc.querySelectorAll('.chip').length * 4;
  desc.classList.toggle('dense', len > 30 && len <= 42);
  desc.classList.toggle('denser', len > 42);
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
  const name = root.querySelector('.cname span');
  const def = CARDS[card.id];
  if (name) name.textContent = def.name + (card.up ? '+' : '');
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
