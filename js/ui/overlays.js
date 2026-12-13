// 弹窗、提示、牌组浏览、卡牌选择、属性选择、法宝/丹药说明
import { h, clear } from './dom.js';
import { cardEl, inspectCard } from './cardview.js';
import { CARDS, canUpgrade } from '../data/cards.js';
import { RELICS } from '../data/relics.js';
import { POTIONS } from '../data/potions.js';
import { EL, ELS } from '../core/elements.js';
import { sfx } from './audio.js';
import { stage } from './stage.js';

const root = () => document.getElementById('stage');

export function modal({ title, body, buttons = [], cls = '', closable = true, onClose } = {}) {
  const back = h('div.modal-back' + (cls ? '.' + cls : ''));
  const box = h('div.modal');
  if (title) box.append(h('div.modal-title', { html: title }));
  if (body) box.append(body instanceof Node ? body : h('div.modal-body', { html: body }));
  if (buttons.length) {
    const row = h('div.modal-btns');
    for (const b of buttons) {
      row.append(
        h('button.btn' + (b.primary ? '.primary' : '') + (b.danger ? '.danger' : ''), {
          text: b.label,
          disabled: b.disabled,
          onclick: (e) => {
            e.stopPropagation();
            sfx.click();
            const r = b.onClick?.();
            if (r !== false) close();
          },
        }),
      );
    }
    box.append(row);
  }
  back.append(box);
  if (closable) back.addEventListener('click', (e) => e.target === back && close());
  root().append(back);
  back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
  box.animate([{ transform: 'translateY(16px) scale(.97)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1.1)' });
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    back.remove();
    onClose?.();
  }
  return { el: back, box, close };
}

export function toast(text, ms = 1600) {
  const el = h('div.toast', { html: text });
  root().append(el);
  el.animate(
    [
      { opacity: 0, transform: 'translate(-50%, 10px)' },
      { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.12 },
      { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.85 },
      { opacity: 0, transform: 'translate(-50%, -8px)' },
    ],
    { duration: ms },
  ).finished.then(() => el.remove(), () => el.remove());
}

export function confirmBox(text, ok = '确定', cancel = '取消') {
  return new Promise((res) => {
    modal({ body: h('div.modal-body.center', { html: text }), buttons: [{ label: cancel, onClick: () => res(false) }, { label: ok, primary: true, onClick: () => res(true) }], onClose: () => res(false) });
  });
}

// 牌组浏览 / 选择
// o: { title, cards, pick: { count, filter, prompt, upPreview, confirmText }, sortable }
export function deckView(o) {
  return new Promise((res) => {
    const picking = !!o.pick;
    const count = o.pick?.count || 1;
    let sel = o.pick?.sel ? o.cards.filter((c) => o.pick.sel.includes(c)) : [];
    let sort = o.sort || 'deck';
    const back = h('div.deckview' + (picking ? '.picking' : ''));
    const head = h('div.dv-head');
    const titleEl = h('div.dv-title', { html: o.title || '牌组' });
    const sub = h('div.dv-sub');
    const grid = h('div.dv-grid');
    const foot = h('div.dv-foot');
    const btnOk = h('button.btn.primary', { text: o.pick?.confirmText || '确定', disabled: true, onclick: () => done(sel) });
    const btnCancel = h('button.btn', { text: picking ? (o.pick.cancelText || '取消') : '关闭', onclick: () => done(picking ? null : []) });
    const sorts = h(
      'div.dv-sorts',
      ...[['deck', '获得顺序'], ['type', '类型'], ['el', '五行'], ['cost', '费用']].map(([k, n]) =>
        h('button.chip' + (k === sort ? '.on' : ''), {
          text: n,
          onclick: (e) => {
            sort = k;
            [...e.target.parentNode.children].forEach((b) => b.classList.toggle('on', b === e.target));
            render();
          },
        }),
      ),
    );
    head.append(titleEl, sub, sorts);
    if (picking && count > 1) foot.append(h('span.dv-count'));
    if (!picking || o.pick.cancelable !== false) foot.append(btnCancel);
    if (picking) foot.append(btnOk);
    back.append(head, grid, foot);
    const cards = o.cards.slice();
    const elOrder = { wood: 0, fire: 1, earth: 2, metal: 3, water: 4, none: 5 };
    const tOrder = { atk: 0, skl: 1, pow: 2, sts: 3, cur: 4 };
    function sorted() {
      const arr = cards.slice();
      if (sort === 'type') arr.sort((a, b) => tOrder[CARDS[a.id].type] - tOrder[CARDS[b.id].type] || CARDS[a.id].name.localeCompare(CARDS[b.id].name));
      if (sort === 'el') arr.sort((a, b) => elOrder[a.el || CARDS[a.id].el] - elOrder[b.el || CARDS[b.id].el]);
      if (sort === 'cost') arr.sort((a, b) => (+CARDS[a.id].cost || 0) - (+CARDS[b.id].cost || 0));
      return arr;
    }
    function render() {
      clear(grid);
      const f = o.pick?.filter;
      sub.textContent = picking ? o.pick.prompt || `选择 ${count} 张牌` : `共 ${cards.length} 张`;
      if (!cards.length) grid.append(h('div.dv-empty', { text: '空空如也' }));
      for (const card of sorted()) {
        const ok = !f || f(card);
        const shown = picking && o.pick.upPreview && sel.includes(card) ? { ...card, up: true } : card;
        const el = cardEl(shown, { upPreview: picking && o.pick.upPreview && sel.includes(card), cls: (ok ? '' : 'disabled') + (sel.includes(card) ? ' selected' : '') });
        const cell = h('div.dv-cell', el);
        let pressT = null,
          longFired = false;
        cell.addEventListener('pointerdown', () => {
          longFired = false;
          pressT = setTimeout(() => {
            longFired = true;
            inspectCard(card, { parent: back });
          }, 450);
        });
        const cancelPress = () => clearTimeout(pressT);
        cell.addEventListener('pointerup', cancelPress);
        cell.addEventListener('pointerleave', cancelPress);
        cell.addEventListener('click', (e) => {
          e.stopPropagation();
          if (longFired) return;
          if (!picking) {
            inspectCard(card, { parent: back });
            return;
          }
          if (!ok) {
            sfx.error();
            return;
          }
          sfx.click();
          if (sel.includes(card)) sel = sel.filter((x) => x !== card);
          else {
            if (count === 1) sel = [card];
            else if (sel.length < count) sel.push(card);
          }
          btnOk.disabled = !okCount();
          const cnt = foot.querySelector('.dv-count');
          if (cnt) cnt.textContent = `${sel.length} / ${count}`;
          render();
        });
        grid.append(cell);
      }
    }
    function okCount() {
      const elig = cards.filter((c) => !o.pick.filter || o.pick.filter(c)).length;
      const min = o.pick.min ?? Math.min(count, elig);
      return sel.length >= min && sel.length <= count;
    }
    function done(v) {
      back.remove();
      res(v);
    }
    if (picking) btnOk.disabled = !okCount();
    const cnt0 = foot.querySelector('.dv-count');
    if (cnt0) cnt0.textContent = `${sel.length} / ${count}`;
    render();
    root().append(back);
    back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
  });
}

// 从若干张卡牌中选一张（奖励 / 战斗中的发现）
export function cardChoice({ title = '选择一张卡牌', options, skippable = true, skipText = '跳过', sub = '', multi = 0, optional = false }) {
  return new Promise((res) => {
    const back = h('div.choice-back');
    const row = h('div.choice-row');
    let sel = [];
    const okBtn = multi ? h('button.btn.primary', { text: '确定', onclick: () => finish(sel) }) : null;
    options.forEach((card, i) => {
      const el = cardEl(card, {});
      const cell = h('div.choice-cell', el);
      let pressT,
        longFired = false;
      cell.addEventListener('pointerdown', () => {
        longFired = false;
        pressT = setTimeout(() => {
          longFired = true;
          inspectCard(card, { parent: back });
        }, 450);
      });
      cell.addEventListener('pointerup', () => clearTimeout(pressT));
      cell.addEventListener('pointerleave', () => clearTimeout(pressT));
      cell.addEventListener('click', (e) => {
        e.stopPropagation();
        if (longFired) return;
        sfx.card(card.el || CARDS[card.id].el);
        if (multi) {
          if (sel.includes(i)) sel = sel.filter((x) => x !== i);
          else if (sel.length < multi) sel.push(i);
          [...row.children].forEach((c, j) => c.classList.toggle('selected', sel.includes(j)));
          return;
        }
        cell.classList.add('picked');
        setTimeout(() => finish(i), 160);
      });
      row.append(cell);
      cell.animate([{ opacity: 0, transform: 'translateY(40px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: i * 70, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards' });
    });
    const foot = h('div.choice-foot');
    if (multi) foot.append(okBtn);
    if (skippable || optional) foot.append(h('button.btn.ghost', { text: skipText, onclick: () => finish(multi ? [] : null) }));
    back.append(...[h('div.choice-title', { html: title }), sub && h('div.choice-sub', { html: sub }), row].filter(Boolean), h('div.choice-hint', { text: '长按卡牌查看详情' }), foot);
    root().append(back);
    back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    function finish(v) {
      back.remove();
      res(v);
    }
  });
}

export function elementChoice(prompt = '选择一种属性', options = ELS) {
  return new Promise((res) => {
    const body = h('div.el-choice');
    for (const el of options) {
      body.append(
        h('button.el-pick.el-' + el, {
          html: `<b>${EL[el].name}</b><small>${EL[el].desc}</small>`,
          onclick: (e) => {
            e.stopPropagation();
            sfx.click();
            res(el);
            m.close();
          },
        }),
      );
    }
    const m = modal({ title: prompt, body, closable: false });
  });
}

// 悬浮说明（法宝 / 丹药 / 状态）
let tipEl = null;
export function tip(anchor, html, o = {}) {
  hideTip();
  tipEl = h('div.tip', { html });
  root().append(tipEl);
  const r = anchor.getBoundingClientRect();
  const s = stage.scale;
  const sx = (r.left - stage.ox) / s,
    sy = (r.top - stage.oy) / s,
    sw = r.width / s,
    sh = r.height / s;
  const tw = tipEl.offsetWidth,
    th = tipEl.offsetHeight;
  let x = sx + sw / 2 - tw / 2;
  let y = o.above ? sy - th - 10 : sy + sh + 10;
  if (y + th > stage.H - 6) y = sy - th - 10;
  if (y < 6) y = sy + sh + 10;
  x = Math.max(8, Math.min(stage.W - tw - 8, x));
  tipEl.style.left = x + 'px';
  tipEl.style.top = y + 'px';
  setTimeout(() => document.addEventListener('pointerdown', hideTip, { once: true }), 0);
}
export function hideTip() {
  tipEl?.remove();
  tipEl = null;
}
export function relicHtml(id, r) {
  const d = RELICS[id];
  const rarName = { S: '起始', C: '凡品', U: '灵品', R: '仙品', B: '至宝', P: '坊市', E: '奇遇' }[d.rar];
  return `<div class="tip-title"><b>${d.name}</b><small>${rarName}法宝</small></div><div>${d.desc}</div>${r?.used ? '<div class="tip-note">（已使用）</div>' : ''}`;
}
export function potionHtml(id) {
  const d = POTIONS[id];
  return `<div class="tip-title"><b>${d.name}</b><small>丹药</small></div><div>${d.desc}</div>`;
}
export { canUpgrade };
