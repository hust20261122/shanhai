// DOM 小工具
import { settings } from './state.js';
import { poke } from './idle.js';

export function h(tag, attrs, ...kids) {
  const [t, ...cls] = tag.split('.');
  const el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  // 第二个参数也可以直接是子节点
  if (attrs != null && (attrs instanceof Node || typeof attrs !== 'object' || Array.isArray(attrs))) {
    kids.unshift(attrs);
    attrs = null;
  }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv);
          else el.style[sk] = sv;
        }
      }
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}
// 动画速度 = 设置倍率 × 临时加速（妖兽回合点按屏幕可快进）
let boost = 1;
export const setBoost = (b) => (boost = b);
export const getBoost = () => boost;
export const spd = () => (settings.speed || 1) * boost;
// 受动画速度设置影响的等待（同时告诉闲置管理器「画面在动」）
export const wait = (ms) => (poke(), new Promise((r) => setTimeout(r, ms / spd())));
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// Web Animations 封装：返回 Promise，结束后保持终态
export function anim(el, frames, opts = {}) {
  if (!el || !el.animate) return Promise.resolve();
  poke();
  const o = { duration: 300, easing: 'ease', fill: 'forwards', ...opts };
  o.duration = o.duration / spd();
  if (o.delay) o.delay = o.delay / spd();
  const a = el.animate(frames, o);
  return a.finished.catch(() => {}).then(() => a);
}

// 点击（兼容触摸）并带按键音
export function tap(el, fn) {
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    fn(e);
  });
  return el;
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
