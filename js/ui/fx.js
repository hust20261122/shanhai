// 粒子与飘字：舞台顶层 canvas + DOM 飘字层
// 性能要点：无粒子时 rAF 循环自动停止；按真实帧间隔步进（60/90/120Hz 屏幕表现一致）；
// 柔光 / 墨点用预渲染精灵贴图，避免每帧每粒子新建渐变；省电模式粒子减半、画布降分辨率。
import { stage } from './stage.js';
import { EL } from '../core/elements.js';
import { h, spd } from './dom.js';
import { lowPower } from './idle.js';
import { settings } from './state.js';

let cv, g, layer, parts = [], running = false, dpr = 1, lastT = 0, comp = 'source-over';
const MAX_PARTS = 520;
export function initFx() {
  cv = document.createElement('canvas');
  cv.className = 'fx-canvas';
  layer = h('div.float-layer');
  stage.el.append(cv, layer);
  resizeFx();
}
export function resizeFx() {
  if (!cv) return;
  // 画布分辨率 ≈ 实际物理像素，上限 2 倍；粒子本身是柔边的，无需更高
  const phys = (window.devicePixelRatio || 1) * stage.scale;
  dpr = Math.max(0.75, Math.min(stage.scale < 0.75 ? 1.25 : 2, phys)) * (lowPower() ? 0.7 : 1);
  cv.width = Math.round(stage.W * dpr);
  cv.height = Math.round(stage.H * dpr);
  cv.style.width = stage.W + 'px';
  cv.style.height = stage.H + 'px';
  g = cv.getContext('2d');
  comp = 'source-over';
}
export function fxToTop() {
  stage.el.append(cv, layer);
}

// 柔边圆点精灵（按颜色缓存）
const sprites = new Map();
function softDot(color) {
  let c = sprites.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  if (sprites.size > 64) sprites.clear();
  sprites.set(color, c);
  return c;
}

function loop(t) {
  if (!parts.length) {
    running = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, cv.width, cv.height);
    return;
  }
  running = true;
  // 以 60fps 为 1 个单位的真实帧间隔，限幅防止切后台回来时跳变
  const f = Math.min(3, Math.max(0.25, lastT ? (t - lastT) / (1000 / 60) : 1));
  lastT = t;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, stage.W, stage.H);
  const sp = spd() * f;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= (1 / 60) * sp;
    if (p.life <= 0) {
      parts[i] = parts[parts.length - 1];
      parts.pop();
      continue;
    }
    const dr = sp === 1 ? p.drag : Math.pow(p.drag, sp);
    p.vx *= dr;
    p.vy = p.vy * dr + p.grav * sp;
    p.x += p.vx * sp;
    p.y += p.vy * sp;
    p.rot += p.vr * sp;
    const k = p.life / p.max;
    g.globalAlpha = Math.max(0, Math.min(1, p.alpha * (p.fadeIn ? Math.min(1, (1 - k) * 6) * k * 1.6 : k)));
    const want = p.add ? 'lighter' : 'source-over';
    if (want !== comp) g.globalCompositeOperation = comp = want;
    draw(p, k);
  }
  g.globalAlpha = 1;
  if (comp !== 'source-over') g.globalCompositeOperation = comp = 'source-over';
  requestAnimationFrame(loop);
}
function draw(p, t) {
  const s = p.size * (p.grow ? 1 + (1 - t) * p.grow : p.shrink ? t : 1);
  g.fillStyle = p.color;
  g.strokeStyle = p.color;
  switch (p.shape) {
    case 'spark': {
      g.lineWidth = s * 0.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
      g.stroke();
      break;
    }
    case 'leaf': {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.beginPath();
      g.moveTo(0, -s);
      g.quadraticCurveTo(s * 0.7, 0, 0, s);
      g.quadraticCurveTo(-s * 0.7, 0, 0, -s);
      g.fill();
      g.restore();
      break;
    }
    case 'shard': {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.beginPath();
      g.moveTo(-s, -s * 0.4);
      g.lineTo(s * 0.8, -s * 0.6);
      g.lineTo(s * 0.4, s * 0.7);
      g.closePath();
      g.fill();
      g.restore();
      break;
    }
    case 'ring': {
      g.lineWidth = Math.max(0.5, p.lw * t);
      g.beginPath();
      g.arc(p.x, p.y, s, 0, 7);
      g.stroke();
      break;
    }
    case 'slash': {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      const len = p.size * (1.2 - t * 0.2);
      const grd = g.createLinearGradient(-len, 0, len, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, p.color);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(-len, 0);
      g.quadraticCurveTo(0, -p.lw * t, len, 0);
      g.quadraticCurveTo(0, p.lw * 0.3 * t, -len, 0);
      g.fill();
      g.restore();
      break;
    }
    case 'ink':
    case 'glow': {
      if (s > 0.5) g.drawImage(p.spr || (p.spr = softDot(p.color)), p.x - s, p.y - s, s * 2, s * 2);
      break;
    }
    default: {
      g.beginPath();
      g.arc(p.x, p.y, Math.max(0.3, s), 0, 7);
      g.fill();
    }
  }
}
function add(p) {
  if (parts.length >= MAX_PARTS || document.hidden) return;
  parts.push({ vx: 0, vy: 0, grav: 0, drag: 0.98, size: 3, life: 0.8, alpha: 1, rot: 0, vr: 0, shape: 'dot', color: '#000', lw: 4, ...p, max: p.life || 0.8 });
  if (!running) {
    running = true;
    lastT = 0;
    requestAnimationFrame(loop);
  }
}
const R = (a, b) => a + Math.random() * (b - a);

export function burst(x, y, o = {}) {
  const n = Math.round((o.count ?? 18) * (lowPower() ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const a = o.angle != null ? o.angle + R(-(o.spread ?? 3.2) / 2, (o.spread ?? 3.2) / 2) : R(0, Math.PI * 2);
    const sp = R(o.speed?.[0] ?? 1, o.speed?.[1] ?? 6);
    add({
      x: x + R(-(o.jitter || 0), o.jitter || 0),
      y: y + R(-(o.jitter || 0), o.jitter || 0),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      grav: o.grav ?? 0.12,
      drag: o.drag ?? 0.95,
      size: R(o.size?.[0] ?? 2, o.size?.[1] ?? 5),
      life: R(o.life?.[0] ?? 0.4, o.life?.[1] ?? 0.9),
      color: Array.isArray(o.color) ? o.color[Math.floor(Math.random() * o.color.length)] : o.color || '#1c1a17',
      shape: o.shape || 'dot',
      add: !!o.add,
      shrink: o.shrink ?? true,
      vr: R(-0.2, 0.2),
      rot: R(0, 6),
      alpha: o.alpha ?? 1,
    });
  }
}
export function ring(x, y, color, size = 60, lw = 6, life = 0.5) {
  add({ x, y, shape: 'ring', color, size: size * 0.3, grow: 2.5, lw, life, shrink: false });
}
export function glow(x, y, color, size = 120, life = 0.5) {
  add({ x, y, shape: 'glow', color, size, life, add: true, shrink: false, grow: 0.4 });
}
export function slash(x, y, color = 'rgba(255,250,235,0.95)', size = 90, rot = -0.6) {
  add({ x, y, shape: 'slash', color, size, lw: 26, life: 0.32, rot, shrink: false, add: false });
}

// 按属性的打击特效
export function elementHit(x, y, el = 'none', power = 1) {
  const E = EL[el] || EL.none;
  const k = Math.min(2.2, 0.7 + power * 0.06);
  switch (el) {
    case 'metal':
      slash(x, y, 'rgba(255,248,220,0.95)', 80 * k, -0.7 + R(-0.3, 0.3));
      burst(x, y, { count: 14 * k, color: ['#fff6d0', '#ffd75a', '#e0c06a'], shape: 'spark', speed: [4, 10], grav: 0.05, life: [0.2, 0.45], size: [2, 4], add: true });
      break;
    case 'fire':
      glow(x, y, 'rgba(255,120,40,0.55)', 90 * k, 0.45);
      burst(x, y, { count: 26 * k, color: ['#ffb347', '#ff6a2b', '#ffd27a', '#c23c24'], speed: [1, 6], grav: -0.08, life: [0.4, 1], size: [2, 6], add: true });
      break;
    case 'water':
      ring(x, y, 'rgba(120,180,240,0.8)', 60 * k, 5);
      ring(x, y, 'rgba(200,230,255,0.6)', 36 * k, 3, 0.6);
      burst(x, y, { count: 18 * k, color: ['#9fd0ff', '#5fb0ff', '#e8f4ff'], speed: [2, 7], grav: 0.25, life: [0.4, 0.8], size: [2, 4] });
      break;
    case 'wood':
      burst(x, y, { count: 16 * k, color: ['#5fae75', '#3b7d55', '#a8d08d'], shape: 'leaf', speed: [2, 6], grav: 0.05, drag: 0.94, life: [0.6, 1.1], size: [4, 8], shrink: false });
      break;
    case 'earth':
      burst(x, y, { count: 16 * k, color: ['#a66b2a', '#6b4114', '#c99a5b'], shape: 'shard', speed: [3, 8], grav: 0.35, life: [0.5, 0.9], size: [3, 7], shrink: false });
      burst(x, y + 10, { count: 10, color: 'rgba(160,130,90,0.35)', shape: 'ink', speed: [0.5, 2], grav: -0.02, life: [0.6, 1], size: [14, 26] });
      break;
    default:
      burst(x, y, { count: 18 * k, color: ['rgba(28,26,23,0.85)', 'rgba(28,26,23,0.5)'], shape: 'ink', speed: [1, 6], grav: 0.04, life: [0.4, 0.8], size: [4, 12] });
  }
  if (power > 14) burst(x, y, { count: 10, color: E.glow, shape: 'spark', speed: [6, 12], life: [0.2, 0.4], add: true });
}

export function inkSplash(x, y, color = 'rgba(28,26,23,0.8)', n = 22) {
  burst(x, y, { count: n, color, shape: 'ink', speed: [1, 7], grav: 0.02, life: [0.5, 1.1], size: [6, 18] });
}
export function sparkleUp(x, y, color, n = 16) {
  burst(x, y, { count: n, color, speed: [0.5, 2.5], angle: -Math.PI / 2, spread: 1.6, grav: -0.04, life: [0.6, 1.2], size: [2, 4], add: true, jitter: 30 });
}

// 飘字（DOM，清晰）
export function floatText(x, y, text, cls = '', o = {}) {
  const el = h('div.float-text' + (cls ? '.' + cls.split(' ').join('.') : ''), { text });
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  if (o.size) el.style.fontSize = o.size + 'px';
  layer.append(el);
  const dur = (o.dur || 1000) / spd();
  const dx = o.dx ?? (Math.random() - 0.5) * 40;
  el.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
      { transform: 'translate(-50%,-80%) scale(1.25)', opacity: 1, offset: 0.15 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px),-110%) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(calc(-50% + ${dx}px),-160%) scale(0.9)`, opacity: 0 },
    ],
    { duration: dur, easing: 'cubic-bezier(.2,.8,.3,1)' },
  ).finished.then(() => el.remove(), () => el.remove());
}

// 屏幕震动
export function shake(power = 6, dur = 280) {
  if (!settings.shake) return;
  if (lowPower()) power *= 0.6;
  const el = stage.el.querySelector('.scr') || stage.el;
  const n = 6;
  const frames = [];
  for (let i = 0; i < n; i++) {
    const k = power * (1 - i / n);
    frames.push({ transform: `translate(${(Math.random() - 0.5) * 2 * k}px, ${(Math.random() - 0.5) * 2 * k}px)` });
  }
  frames.push({ transform: 'translate(0,0)' });
  el.animate(frames, { duration: dur / spd() });
}
// 全屏闪光
export function flash(color = 'rgba(184,48,31,0.35)', dur = 360) {
  const el = h('div.flash');
  el.style.background = color;
  stage.el.append(el);
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur / spd(), easing: 'ease-out' }).finished.then(() => el.remove(), () => el.remove());
}
