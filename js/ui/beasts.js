// 水墨异兽：按《山海经》原文把每只妖兽「拼」出来——写意画法，大笔铺身、淡彩打底、细笔勾足、飞白扫尾。
// 全部是程序生成的笔触（无外部图片），按 id + 尺寸缓存为透明 PNG。
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';
import { ENEMIES } from '../data/enemies.js';

let g, K, R; // 画布上下文、每单位像素数、随机数
const G = 94; // 地平线（单位坐标 0–100，妖兽面朝左）

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rr = (a, b) => a + R() * (b - a);
const hexRgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};
const INK = '28,26,23';
const PAPER = '239,229,207';
const rad = (d) => (d * Math.PI) / 180;
const pol = (p, ang, d) => [p[0] + Math.cos(rad(ang)) * d, p[1] + Math.sin(rad(ang)) * d];

// Catmull-Rom 采样
function spline(pts, per) {
  if (pts.length < 2) return pts.slice();
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)],
      p1 = pts[i],
      p2 = pts[i + 1],
      p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per,
        t2 = t * t,
        t3 = t2 * t;
      const f = (k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function wAt(ws, t) {
  if (typeof ws === 'number') return ws;
  const n = ws.length - 1;
  const f = Math.min(n - 1e-6, t * n);
  const i = Math.floor(f);
  return ws[i] + (ws[i + 1] - ws[i]) * (f - i);
}
let OFF = 4000;
// 投影法晕染：形画在画外 OFF 像素处，只让它的「影子」落回原位。
// 影子的偏移按设备像素算，不受变换影响，所以要把 (-OFF, 0) 换算回当前（可能缩放/翻转/旋转的）坐标系
function softShift(blur) {
  const m = g.getTransform();
  const det = m.a * m.d - m.b * m.c || 1;
  g.shadowBlur = blur * K * Math.sqrt(Math.abs(det));
  g.shadowOffsetX = OFF;
  g.translate((-OFF * m.d) / det, (OFF * m.b) / det);
}
// blur>0：用「投影」画出边缘发虚的形（晕染）。shadowBlur 全平台可用，ctx.filter 在旧 Safari 上没有
function fillPoly(L, Rt, style, blur) {
  if (blur) {
    g.save();
    g.shadowColor = style;
    softShift(blur);
    style = '#000';
  }
  g.fillStyle = style;
  g.beginPath();
  g.moveTo(L[0][0] * K, L[0][1] * K);
  for (let i = 1; i < L.length; i++) g.lineTo(L[i][0] * K, L[i][1] * K);
  for (let i = Rt.length - 1; i >= 0; i--) g.lineTo(Rt[i][0] * K, Rt[i][1] * K);
  g.closePath();
  g.fill();
  if (blur) g.restore();
}

// 笔触：沿路径的变宽墨迹。
//   dry>0：侧锋——拆成相互重叠的笔毛，一侧浓一侧淡（dark: -1 上/左侧浓，1 另一侧），末端笔毛逐股断开成飞白
//   soft>0：整笔边缘晕开（用于淡彩）
function brush(pts, ws, o = {}) {
  const P = spline(pts, o.per || 10);
  const n = P.length;
  const len = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = len[n - 1] || 1;
  const tp = o.taper || [0.15, 0.3];
  const minW = o.min ?? 0;
  const rough = o.rough ?? 0.1;
  const col = o.color || INK;
  const a = o.a ?? 0.88;
  const T = [],
    N = [],
    W = [];
  for (let i = 0; i < n; i++) {
    const t = len[i] / total;
    const p = P[Math.max(0, i - 1)],
      q = P[Math.min(n - 1, i + 1)];
    let dx = q[0] - p[0],
      dy = q[1] - p[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    let k = 1;
    if (tp[0] > 0 && t < tp[0]) k = Math.sin(((t / tp[0]) * Math.PI) / 2);
    if (tp[1] > 0 && t > 1 - tp[1]) k = Math.min(k, Math.sin((((1 - t) / tp[1]) * Math.PI) / 2));
    T.push(t);
    N.push([-dy, dx]);
    W.push(wAt(ws, t) * (minW + (1 - minW) * Math.max(0, k)));
  }
  // 低频噪声做毛边：比逐点随机自然得多
  const f1 = rr(5, 9),
    f2 = rr(13, 23),
    ph = [rr(0, 6), rr(0, 6), rr(0, 6), rr(0, 6)];
  const jit = (t, s) => 1 + rough * (Math.sin(t * f1 + ph[s]) * 0.65 + Math.sin(t * f2 + ph[s + 1]) * 0.35);
  const dry = o.dry || 0;
  if (!dry) {
    const L = [],
      Rt = [];
    for (let i = 0; i < n; i++) {
      const hw = W[i] / 2;
      const j1 = jit(T[i], 0),
        j2 = jit(T[i], 2);
      L.push([P[i][0] + N[i][0] * hw * j1, P[i][1] + N[i][1] * hw * j1]);
      Rt.push([P[i][0] - N[i][0] * hw * j2, P[i][1] - N[i][1] * hw * j2]);
    }
    fillPoly(L, Rt, `rgba(${col},${a})`, o.soft);
    return P;
  }
  // 侧锋：整笔先在离屏层上以「一侧浓一侧淡」的渐变铺满，再按笔毛方向擦出飞白
  const main = g;
  g = layer();
  const dark = o.dark ?? -1;
  const L = [],
    Rt = [];
  let cx = 0,
    cy = 0,
    mw = 0;
  for (let i = 0; i < n; i++) {
    const hw = W[i] / 2;
    const j1 = jit(T[i], 0),
      j2 = jit(T[i], 2);
    L.push([P[i][0] + N[i][0] * hw * j1, P[i][1] + N[i][1] * hw * j1]);
    Rt.push([P[i][0] - N[i][0] * hw * j2, P[i][1] - N[i][1] * hw * j2]);
    cx += P[i][0] / n;
    cy += P[i][1] / n;
    mw = Math.max(mw, W[i]);
  }
  let ddx = P[n - 1][0] - P[0][0],
    ddy = P[n - 1][1] - P[0][1];
  const dd = Math.hypot(ddx, ddy) || 1;
  const nx = -ddy / dd,
    ny = ddx / dd;
  const e = (dark * mw) / 2;
  const gr = g.createLinearGradient((cx + nx * e) * K, (cy + ny * e) * K, (cx - nx * e) * K, (cy - ny * e) * K);
  const grad = o.grad ?? 0.6;
  gr.addColorStop(0, `rgba(${col},${a})`);
  gr.addColorStop(0.5, `rgba(${col},${a * (1 - grad * 0.45)})`);
  gr.addColorStop(1, `rgba(${col},${a * (1 - grad)})`);
  fillPoly(L, Rt, gr);
  // 飞白：沿笔向的细白痕，淡侧多、越近笔尾越密越宽
  g.globalCompositeOperation = 'destination-out';
  const start = 1 - dry;
  const S = o.streaks ?? Math.round(5 + mw * 0.9);
  for (let k = 0; k < S; k++) {
    const side = Math.pow(R(), 0.65); // 0 浓侧 1 淡侧
    const u = (side - 0.5) * -dark;
    const ts = Math.max(0.02, start + (1 - start) * R() * 0.75 - side * 0.12);
    const te = Math.min(1, ts + rr(0.25, 1));
    const sw = (mw / S) * rr(0.35, 1.1);
    const SL = [],
      SR = [];
    for (let i = 0; i < n; i++) {
      const t = T[i];
      if (t < ts || t > te) continue;
      const f = (t - ts) / (te - ts + 1e-6);
      const grow = 0.45 + 0.55 * Math.min(1, (t - start) / (1 - start + 1e-6) + 0.3);
      const hw = sw * Math.sin(Math.min(1, f * 4) * Math.PI * 0.5) * (te >= 1 ? 1 : Math.sin(Math.min(1, (1 - f) * 4) * Math.PI * 0.5)) * grow;
      const c = [P[i][0] + N[i][0] * u * W[i], P[i][1] + N[i][1] * u * W[i]];
      SL.push([c[0] + N[i][0] * hw, c[1] + N[i][1] * hw]);
      SR.push([c[0] - N[i][0] * hw, c[1] - N[i][1] * hw]);
    }
    if (SL.length > 1) fillPoly(SL, SR, `rgba(0,0,0,${rr(0.55, 1)})`);
  }
  g.globalCompositeOperation = 'source-over';
  g = main;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(tmpC, 0, 0);
  g.restore();
  return P;
}
let tmpC, tmpG;
function layer() {
  const w = g.canvas.width,
    h = g.canvas.height;
  if (!tmpC || tmpC.width !== w || tmpC.height !== h) {
    tmpC = document.createElement('canvas');
    tmpC.width = w;
    tmpC.height = h;
    tmpG = tmpC.getContext('2d');
  }
  tmpG.setTransform(1, 0, 0, 1, 0, 0);
  tmpG.clearRect(0, 0, w, h);
  tmpG.setTransform(g.getTransform());
  return tmpG;
}
// 淡彩：一笔边缘晕开的色块 + 一层更淡更大的水渍
function wash(pts, ws, color, a = 0.4, o = {}) {
  const mw = typeof ws === 'number' ? ws : Math.max(...ws);
  const opt = { taper: o.taper || [0.3, 0.3], min: o.min ?? 0.45, color, rough: 0.18 };
  brush(pts, typeof ws === 'number' ? ws * 1.15 : ws.map((w) => w * 1.15), { ...opt, a: a * 0.2, soft: mw * 0.16 });
  brush(pts, ws, { ...opt, a, soft: mw * 0.07 });
}
function blob(cx, cy, rx, ry, color, a, o = {}) {
  const pts = [
    [cx - rx, cy],
    [cx, cy],
    [cx + rx, cy],
  ];
  if (o.wash) wash(pts, [ry * 1.1, ry * 2, ry * 1.1], color, a, { taper: [0.4, 0.4], min: 0.25 });
  else brush(pts, [ry * 1.15, ry * 2, ry * 1.15], { color, a, taper: [0.4, 0.4], min: 0.25, rough: o.rough ?? 0.1 });
}
function dot(x, y, r, style) {
  g.fillStyle = style;
  g.beginPath();
  g.arc(x * K, y * K, Math.max(0.5, r * K), 0, 7);
  g.fill();
}
// 眼睛：墨色眼眶 + 发光的瞳（五行色）+ 高光——让水墨活起来
function eye(x, y, r, E, o = {}) {
  brush(
    [
      [x - r * 1.5, y + r * 0.1],
      [x, y - r * 0.55],
      [x + r * 1.4, y + r * 0.05],
    ],
    [r * 0.35, r * 0.7, r * 0.3],
    { a: 0.9, taper: [0.3, 0.3] },
  );
  const gl = g.createRadialGradient(x * K, y * K, 0, x * K, y * K, r * 2.4 * K);
  gl.addColorStop(0, `rgba(${E.glowRgb},.55)`);
  gl.addColorStop(1, `rgba(${E.glowRgb},0)`);
  g.fillStyle = gl;
  g.beginPath();
  g.arc(x * K, y * K, r * 2.4 * K, 0, 7);
  g.fill();
  dot(x, y + r * 0.1, r * 0.82, `rgb(${o.iris || E.glowRgb})`);
  dot(x - r * 0.12, y + r * 0.12, r * 0.42, `rgba(${INK},.95)`);
  dot(x - r * 0.38, y - r * 0.2, r * 0.22, 'rgba(255,255,255,.95)');
}

// ---------- 部件 ----------
// 腿：大腿/肩一笔淡彩带过，小腿一笔浓墨；后腿的跗关节向后折
function leg(x, y0, y1, w, a, back, s, h) {
  const L = y1 - y0;
  const knee = [x + (back ? 1.6 : -0.6), y0 + L * 0.45];
  if (a > 0.6) {
    // 近侧：腿根的肌肉块面
    wash([[x + (back ? 1.5 : 0.5), y0 - h * 0.3], [x + (back ? 2.5 : 0), y0 + L * 0.1], knee], [w * (back ? 2.3 : 1.8), w * (back ? 2.1 : 1.5), w * 0.9], s.bodyRgb, 0.55, { taper: [0.3, 0.2], min: 0.4 });
    if (back) brush([[x + 0.5, y0 - h * 0.32], [x + 4.6, y0 - h * 0.05], [x + 3.4, y0 + L * 0.25], knee], [h * 0.05, h * 0.16, h * 0.12, h * 0.04], { a: 0.75, taper: [0.2, 0.3], dry: 0.4 });
    else brush([[x + 2.5, y0 - h * 0.3], [x - 1.5, y0 - h * 0.02], [x - 1.2, y0 + L * 0.3]], [h * 0.04, h * 0.13, h * 0.03], { a: 0.65, taper: [0.2, 0.4], dry: 0.4 });
  }
  const pts = back
    ? [[x + 0.5, y0 + L * 0.15], knee, [x + 2.6, y0 + L * 0.68], [x + 0.6, y1 - 1.1]]
    : [[x, y0 + L * 0.15], knee, [x - 0.2, y0 + L * 0.72], [x + 0.2, y1 - 1.1]];
  brush(pts, [w * 0.95, w * 0.7, w * 0.5, w * 0.48], { a, taper: [0.12, 0.04], min: 0.6, rough: 0.12, dry: a > 0.6 ? 0.3 : 0, grad: 0.35, dark: back ? 1 : -1, streaks: 4 });
  const fx = pts[3][0];
  // 足 / 蹄 / 爪
  if (s?.hoof) brush([[fx - 2.2, y1 - 0.9], [fx + 1.2, y1 - 0.9]], w * 0.66, { a: Math.min(1, a + 0.05), taper: [0.25, 0.2], min: 0.5 });
  else for (let i = 0; i < 3; i++) brush([[fx - 0.2, y1 - 1.5], [fx - 2.4 - i * 0.6, y1 - 0.25 + i * 0.12]], w * 0.24, { a, taper: [0, 0.7] });
  if (s?.spurs) brush([[x + (back ? 2 : 0), y0 + L * 0.55], [x + 4.5, y0 + L * 0.66]], w * 0.32, { a, taper: [0, 0.9] });
}
function tails(s, base, h, E) {
  const T = s.tail || { n: 1, type: 'thin' };
  const n = T.n || 1;
  for (let i = 0; i < n; i++) {
    const ang = n > 1 ? -150 + (i / (n - 1)) * 125 + rr(-5, 5) : (T.ang ?? -35);
    const L = (T.len ?? 26) * (n > 1 ? rr(0.82, 1.08) : 1);
    const curl = (T.curl ?? 18) * (i % 2 ? 1 : -1) * (n > 1 ? 0.6 : 1);
    const p1 = pol(base, ang + curl * 0.6, L * 0.45);
    const p2 = pol(base, ang - curl * 0.2, L * 0.85);
    const p3 = pol(base, ang - curl, L);
    const pts = [base, p1, p2, p3];
    if (T.type === 'bushy') {
      wash(pts, [h * 0.25, h * 0.5, h * 0.42, h * 0.15], E.washRgb, 0.55, { taper: [0.1, 0.35], min: 0.2 });
      brush(pts, [h * 0.22, h * 0.46, h * 0.36, 0], { dry: 0.75, a: 0.82, taper: [0.1, 0.45] });
      if (T.tip) wash([p2, p3], [h * 0.3, h * 0.12], hexRgb(T.tip), 0.75, { taper: [0.1, 0.6], min: 0.2 });
    } else if (T.type === 'snake') {
      const q = [base, pol(base, ang + 40, L * 0.35), pol(base, ang - 30, L * 0.7), pol(base, ang + 20, L), pol(base, ang - 10, L * 1.15)];
      wash(q, [h * 0.3, h * 0.24, h * 0.16, 0], E.washRgb, 0.6, { taper: [0, 0.4], min: 0.1 });
      brush(q, [h * 0.22, h * 0.18, h * 0.1, 0], { a: 0.85, taper: [0, 0.5], dry: 0.3 });
    } else if (T.type === 'tuft') {
      brush([base, p1, p2], [h * 0.1, h * 0.07], { a: 0.85, taper: [0, 0.1], min: 0.6 });
      brush([p2, pol(p2, ang + 60, 7)], [h * 0.35, 0], { a: 0.88, dry: 0.7, taper: [0.1, 0.5] });
    } else if (T.type === 'curly') {
      const c = [base, pol(base, -60, 4), pol(base, -10, 6.5), pol(base, 60, 5), pol(base, 10, 3)];
      brush(c, h * 0.08, { a: 0.85, taper: [0, 0.5] });
    } else {
      brush(pts, [h * (T.w ?? 0.14), h * (T.w ?? 0.14) * 0.7, 0], { a: 0.86, taper: [0, 0.5], dry: T.dry ?? 0.35 });
      if (T.tip) wash([p2, p3], [h * 0.22, h * 0.08], hexRgb(T.tip), 0.8, { taper: [0.1, 0.6], min: 0.2 });
    }
  }
}
// 羽翼：一根翼骨（肩→腕→翼尖）+ 挂在后缘的飞羽，越近翼尖越长；淡彩铺底
// o.ang 翼骨方向（0 向后/右，-90 向上），o.mirror 羽毛挂在另一侧（朝左展开的翅膀）
function wing(base, len, E, a, o = {}) {
  const ang = o.ang ?? -68;
  const sg = o.mirror ? -1 : 1;
  const col = o.color ? hexRgb(o.color) : E.washRgb;
  const elbow = pol(base, ang, len * 0.42);
  const tip = pol(elbow, ang + 28 * sg, len * 0.62);
  const arm = spline([base, elbow, tip], 8);
  const n = o.n || 7;
  const tips = [];
  const fe = [];
  for (let i = 0; i < n; i++) {
    const f = 0.12 + (0.88 * i) / (n - 1);
    const q = arm[Math.min(arm.length - 1, Math.round(f * (arm.length - 1)))];
    const fa = ang + sg * (100 - f * 78);
    const L = len * (0.22 + 0.42 * f);
    const t = pol(q, fa + rr(-4, 4), L);
    tips.push(t);
    fe.push([q, pol(q, fa + sg * 6, L * 0.55), t]);
  }
  // 翼面淡彩（翼骨 + 羽尖围成的面）
  const poly = [base, ...arm.slice(1), ...tips.slice().reverse()];
  g.save();
  g.shadowColor = `rgba(${col},${0.55 * a})`;
  softShift(len * 0.08);
  g.fillStyle = '#000';
  g.beginPath();
  poly.forEach((p, i) => (i ? g.lineTo(p[0] * K, p[1] * K) : g.moveTo(p[0] * K, p[1] * K)));
  g.closePath();
  g.fill();
  g.restore();
  // 飞羽：由内到外，外侧（初级飞羽）更浓
  fe.forEach((pts, i) => brush(pts, [len * 0.085, len * 0.075, 0], { a: (0.5 + 0.4 * (i / (n - 1))) * a, taper: [0.05, 0.5], dry: 0.55, dark: sg, streaks: 3 }));
  // 覆羽：靠近翼骨的一排短笔
  for (let i = 0; i < n - 2; i++) {
    const q = arm[Math.round(((i + 0.5) / (n - 1)) * (arm.length - 1) * 0.9)];
    brush([q, pol(q, ang + sg * 95, len * 0.16)], [len * 0.07, 0], { a: 0.75 * a, taper: [0.1, 0.6] });
  }
  brush([base, elbow, tip], [len * 0.11, len * 0.09, len * 0.02], { a: 0.92 * a, taper: [0.1, 0.4], dry: 0.4, dark: -sg });
}
function horns(p, r, H) {
  const type = H.horns;
  const n = H.hornN || (type === 'single' ? 1 : 2);
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * r * 0.55;
    const b = [p[0] + r * 0.15 + off, p[1] - r * 0.75];
    const a = i < n / 2 ? 0.55 : 0.9;
    if (type === 'curve' || type === 'single') {
      brush([b, [b[0] - r * 0.3, b[1] - r * 1.1], [b[0] + r * 0.4, b[1] - r * 1.9], [b[0] + r * 1.2, b[1] - r * 2.0]], [r * 0.42, r * 0.3, 0], { a, taper: [0, 0.6] });
    } else if (type === 'antler') {
      const t = [b[0] + r * 0.6, b[1] - r * 2.4];
      brush([b, [b[0] + r * 0.2, b[1] - r * 1.2], t], [r * 0.25, r * 0.15, 0], { a, taper: [0, 0.4] });
      brush([[b[0] + r * 0.15, b[1] - r * 1.1], [b[0] - r * 0.7, b[1] - r * 1.8]], r * 0.14, { a, taper: [0, 0.7] });
      brush([[b[0] + r * 0.4, b[1] - r * 1.8], [b[0] + r * 1.3, b[1] - r * 2.3]], r * 0.12, { a, taper: [0, 0.7] });
    } else if (type === 'ram') {
      const c = [b, [b[0] + r * 0.9, b[1] - r * 0.6], [b[0] + r * 1.3, b[1] + r * 0.4], [b[0] + r * 0.6, b[1] + r * 0.9]];
      brush(c, [r * 0.5, r * 0.4, r * 0.15], { a, taper: [0, 0.5], dry: 0.3 });
    }
  }
}
// 人面（山海经里最诡异的部分）：3/4 侧脸，苍白，细眉长目，朱唇
function face(p, r, E, H = {}) {
  const [x, y] = p;
  // 后发
  for (let i = 0; i < 5; i++) brush([[x + r * 0.2, y - r * 0.9], [x + r * 1.1 + i * 0.6, y - r * 0.2 + i * r * 0.25], [x + r * 1.6 + i * 1.2, y + r * 0.9 + i * r * 0.3]], [r * 0.5, r * 0.35, 0], { a: 0.8, taper: [0.1, 0.6], dry: 0.5 });
  blob(x, y, r * 0.86, r * 1.05, H.skin ? hexRgb(H.skin) : '236,224,200', 0.97);
  // 脸颊轮廓
  brush([[x - r * 0.55, y - r * 0.85], [x - r * 0.9, y - r * 0.1], [x - r * 0.6, y + r * 0.75], [x - r * 0.05, y + r * 1.05]], r * 0.12, { a: 0.75, taper: [0.2, 0.4] });
  // 眉眼
  for (const ex of [x - r * 0.48, x + r * 0.08]) {
    brush([[ex - r * 0.26, y - r * 0.42], [ex + r * 0.24, y - r * 0.5]], r * 0.1, { a: 0.85, taper: [0.2, 0.5] });
    brush([[ex - r * 0.24, y - r * 0.12], [ex, y - r * 0.2], [ex + r * 0.22, y - r * 0.1]], r * 0.12, { a: 0.92, taper: [0.2, 0.3] });
    dot(ex, y - r * 0.1, r * 0.075, `rgb(${E.glowRgb})`);
  }
  // 鼻与唇
  brush([[x - r * 0.22, y - r * 0.05], [x - r * 0.32, y + r * 0.28]], r * 0.07, { a: 0.6 });
  const lip = H.longLip ? r * 0.55 : r * 0.24;
  brush([[x - r * 0.28 - lip * 0.5, y + r * 0.55], [x - r * 0.28 + lip * 0.5, y + r * 0.52]], r * (H.longLip ? 0.2 : 0.13), { color: '181,48,31', a: 0.9, taper: [0.3, 0.3] });
  // 前发
  brush([[x + r * 0.7, y - r * 0.8], [x - r * 0.1, y - r * 1.1], [x - r * 0.8, y - r * 0.7]], [r * 0.45, r * 0.4, 0], { a: 0.88, taper: [0.1, 0.5], dry: 0.4 });
}
// 兽首：头骨 + 吻部一笔带出
function beastHead(p, H, E, s) {
  const r = H.r || 8;
  const [x, y] = p;
  const sn = H.snout ?? 6;
  const pts = [
    [x + r * 0.75, y - r * 0.2],
    [x - r * 0.1, y - r * 0.08],
    [x - r - sn, y + r * 0.28 + (H.drop ?? 0)],
  ];
  const ws = [r * 1.6, r * 1.55, r * (H.muzzle ?? 0.75)];
  // 耳朵（远）
  ears(p, r, H, 0.5);
  wash(pts, ws, H.wash ? hexRgb(H.wash) : s.bodyRgb, 0.75, { taper: [0.25, 0.15], min: 0.4 });
  brush(
    pts.map((q) => [q[0], q[1] - r * 0.25]),
    ws.map((w) => w * 0.55),
    { a: H.wash ? 0.4 : 0.85, taper: [0.25, 0.25], min: 0.3, dry: 0.45, dark: 1 },
  );
  // 下颌线与嘴
  brush([[x - r * 0.1, y + r * 0.62], [x - r - sn * 0.9, y + r * 0.55 + (H.drop ?? 0)]], r * 0.12, { a: 0.8, taper: [0.2, 0.5] });
  if (H.fangs) for (let i = 0; i < 2; i++) brush([[x - r * 0.4 - sn * (0.3 + i * 0.4), y + r * 0.55], [x - r * 0.4 - sn * (0.3 + i * 0.4), y + r * 1.0]], r * 0.16, { color: PAPER, a: 0.95, taper: [0, 0.8] });
  if (H.tusks) brush([[x - r * 0.5 - sn * 0.7, y + r * 0.6], [x - r * 0.7 - sn * 0.9, y + r * 0.1], [x - r * 0.4 - sn * 0.9, y - r * 0.4]], r * 0.26, { color: PAPER, a: 0.98, taper: [0, 0.6] });
  dot(x - r - sn + 0.6, y + r * 0.2 + (H.drop ?? 0), r * 0.13, `rgba(${INK},.9)`); // 鼻
  ears(p, r, H, 0.9);
  if (H.horns) horns(p, r, H);
  if (H.mane) for (let i = 0; i < 7; i++) brush([[x + r * 0.6, y - r * 0.6 + i * r * 0.32], [x + r * 1.9 + rr(0, 2), y - r * 0.1 + i * r * 0.42]], [r * 0.45, 0], { a: 0.8, dry: 0.6, taper: [0.1, 0.6] });
  if (H.oneEye) eye(x - r * 0.15, y - r * 0.35, r * 0.34, E, { iris: H.iris });
  else eye(x - r * 0.3, y - r * 0.22, r * 0.22, E, { iris: H.iris });
}
function ears(p, r, H, a) {
  const [x, y] = p;
  const dx = a < 0.7 ? r * 0.45 : 0;
  if (H.ears === 'point')
    brush([[x + r * 0.1 + dx, y - r * 0.55], [x + r * 0.25 + dx, y - r * 1.2], [x + r * 0.55 + dx, y - r * 1.75]], [r * 0.75, r * 0.45, 0], { a: 0.88 * a, taper: [0, 0.45] });
  else if (H.ears === 'round') blob(x + r * 0.35 + dx, y - r * 0.85, r * 0.4, r * 0.33, INK, 0.85 * a);
  else if (H.ears === 'long')
    brush([[x + r * 0.35 + dx, y - r * 0.6], [x + r * 1.2 + dx, y - r * 1.1], [x + r * 1.8 + dx, y - r * 1.0]], [r * 0.5, r * 0.35, 0], { a: 0.85 * a, taper: [0, 0.5] });
  if (H.earColor && a > 0.7) blob(x + r * 0.3, y - r * 0.95, r * 0.28, r * 0.22, hexRgb(H.earColor), 0.9);
}
// 全身墨色：淡彩铺满，浓墨压背，细线勾腹
function bodyInk(pts, ws, s) {
  const m = pts.length - 1;
  wash(pts, ws, s.bodyRgb, s.bodyA ?? 0.72, { taper: [0.22, 0.24], min: 0.4 });
  const back = pts.map((q, i) => [q[0], q[1] - wAt(ws, i / m) * 0.26]);
  brush(back, ws.map((w) => w * 0.58), { a: s.backA ?? 0.92, taper: [0.14, 0.28], min: 0.3, dry: 0.6 });
  const belly = pts.slice(1, -1).map((q, i) => [q[0], q[1] + wAt(ws, (i + 1) / m) * 0.42]);
  brush(belly, ws.map((w) => w * 0.05), { a: 0.38, taper: [0.3, 0.3] });
}

// ---------- 体型 ----------
function quad(s, E) {
  const len = s.len ?? 40,
    h = s.h ?? 20,
    legH = s.legH ?? 16;
  const cx = s.cx ?? 56;
  const top = G - legH - h,
    my = top + h * 0.5;
  const sx = cx - len / 2,
    hx = cx + len / 2;
  const legTop = my + h * 0.12;
  const legW = s.legW ?? h * 0.36;
  const xs = s.legs === 1 ? [cx - 3] : s.legs === 6 ? [sx + 4, cx - 1, hx - 5] : [sx + 4, hx - 5];
  blob(cx - 2, G + 0.6, len * 0.62, 2.6, INK, 0.16, { wash: true }); // 地面投影
  if (s.legs !== 1) for (const x of xs) leg(x + 4, legTop, G - 1.2, legW * 0.85, 0.4, x > cx, s, h);
  if (s.wings) wing([sx + len * 0.3, top + 3], (s.wings.len ?? 36) * 0.85, E, 0.5, { ...s.wings, ang: -78 });
  tails(s, [hx + 1, my - h * 0.28], h, E);
  bodyInk(
    [
      [sx - 3, my + h * 0.02 + (s.chestUp ?? 0)],
      [sx + len * 0.2, my - h * 0.05],
      [cx + len * 0.06, my + h * 0.05],
      [hx - len * 0.12, my - h * 0.03],
      [hx + 3, my + h * 0.04],
    ],
    [h * 0.92, h * 1.04, h * 0.86, h * 1.0, h * 0.78],
    s,
  );
  if (s.stripes) for (let i = 0; i < 6; i++) {
    const x = sx + 4 + (i * (len - 6)) / 5;
    brush([[x + rr(-1, 1), top + 1], [x + 2, my], [x + rr(0, 2), my + h * 0.3]], [h * 0.14, h * 0.1, 0], { a: 0.82, taper: [0.1, 0.6] });
  }
  if (s.shaggy) for (let i = 0; i < 14; i++) {
    const x = sx + (i * len) / 13 + rr(-1, 1);
    brush([[x, my - h * 0.1], [x + rr(-1, 1.5), my + h * 0.55 + rr(0, 4)]], [h * 0.12, 0], { a: 0.78, dry: 0.6, taper: [0, 0.6] });
  }
  if (s.quills) for (let i = 0; i < 16; i++) {
    const x = sx + (i * len) / 15;
    const b = [x, top + h * 0.2 + Math.abs(i - 7.5) * 0.25];
    brush([b, pol(b, -95 + i * 3 + rr(-6, 6), h * rr(0.45, 0.75))], [h * 0.09, 0], { a: 0.9, taper: [0, 0.8] });
  }
  for (const x of xs) leg(x, legTop - h * 0.1, G, legW, 0.92, x > cx, s, h);
  if (s.wings) wing([sx + len * 0.22, top + 4], s.wings.len ?? 36, E, 1, { ...s.wings, ang: -58 });
  // 颈与首
  const nb = [sx + 2, my - h * 0.32];
  if ((s.heads || 1) > 1) return manyHeads(s, nb, h, E);
  const hp = [nb[0] - (s.neck ?? 9), top - (s.neckUp ?? 5)];
  wash([[nb[0] + 3, nb[1] + h * 0.1], [(nb[0] + hp[0]) / 2 + 1, (nb[1] + hp[1]) / 2], hp], [h * 0.95, h * 0.7, h * 0.55], s.bodyRgb, s.bodyA ?? 0.72, { taper: [0, 0], min: 1 });
  brush([[nb[0] + 3, nb[1] - h * 0.15], [(nb[0] + hp[0]) / 2 + 2, (nb[1] + hp[1]) / 2 - h * 0.18], [hp[0] + 3, hp[1] - 2]], [h * 0.38, h * 0.3, h * 0.2], { a: 0.8, taper: [0.1, 0.3], dry: 0.5, dark: 1 });
  if (s.head?.face === 'human') face(hp, (s.head.r || 8) * 1.05, E, s.head);
  else beastHead(hp, s.head || {}, E, s);
}
function manyHeads(s, nb, h, E) {
  const n = s.heads;
  for (let i = 0; i < n; i++) {
    const ang = -200 + (i / (n - 1)) * 150;
    const L = (s.neckLen ?? 18) * (0.8 + 0.25 * Math.sin(i * 1.7));
    const hp = pol([nb[0] + 3, nb[1] - 2], ang, L);
    brush([nb, pol(nb, ang + 15, L * 0.5), hp], [h * 0.32, h * 0.22], { color: s.bodyRgb, a: 0.8, taper: [0, 0], min: 1 });
    brush([nb, hp], h * 0.08, { a: 0.6, taper: [0.1, 0.2] });
  }
  for (let i = 0; i < n; i++) {
    const ang = -200 + (i / (n - 1)) * 150;
    const L = (s.neckLen ?? 18) * (0.8 + 0.25 * Math.sin(i * 1.7));
    const hp = pol([nb[0] + 3, nb[1] - 2], ang, L);
    if (s.head?.face === 'human') face(hp, s.head.r || 4.2, E, s.head);
    else beastHead(hp, { ...(s.head || {}), r: s.head?.r || 4.5 }, E, s);
  }
}
function bird(s, E) {
  const h = s.h ?? 18,
    legH = s.legH ?? 22,
    cx = s.cx ?? 58;
  const by = G - legH - h * 0.5;
  blob(cx - 2, G + 0.6, 18, 2.2, INK, 0.16, { wash: true });
  const legsX = s.legs === 1 ? [cx - 1] : [cx - 3, cx + 2];
  // 远翼
  wing([cx - 3, by - h * 0.35], (s.wingLen ?? 40) * 0.85, E, 0.5, { ang: -86, color: s.wingColor });
  // 尾羽
  for (let i = 0; i < 5; i++) brush([[cx + h * 0.6, by], [cx + h * 1.2 + i, by + 3 + i * 1.5], [cx + h * 1.9 + i * 2, by + 2 + i * 3]], [h * 0.22, h * 0.15, 0], { a: 0.85, dry: 0.6, taper: [0.1, 0.5] });
  for (const x of legsX) {
    brush([[x, by + h * 0.3], [x + 1, by + h * 0.3 + legH * 0.5], [x - 0.5, G - 0.8]], [h * 0.11, h * 0.07, h * 0.06], { a: 0.88, taper: [0, 0.05], min: 0.7 });
    for (let i = 0; i < 3; i++) brush([[x - 0.5, G - 0.8], [x - 3.5 + i * 2.5, G + 0.2]], h * 0.05, { a: 0.85, taper: [0, 0.6] });
  }
  // 身
  const bp = [
    [cx - h * 0.85, by - h * 0.15],
    [cx, by],
    [cx + h * 0.9, by + h * 0.05],
  ];
  wash(bp, [h * 0.9, h * 1.05, h * 0.55], s.bodyRgb, 0.8, { taper: [0.3, 0.4], min: 0.3 });
  brush(bp.map((q) => [q[0], q[1] - h * 0.22]), [h * 0.5, h * 0.55, h * 0.25], { a: 0.8, dry: 0.5, taper: [0.3, 0.4], min: 0.3 });
  if (s.pattern) for (let i = 0; i < 6; i++) blob(cx - h * 0.5 + i * h * 0.28, by + rr(-2, 3), 1.4, 1.1, hexRgb(s.pattern), 0.85);
  // 颈与首
  const heads = s.heads || 1;
  for (let i = 0; i < heads; i++) {
    const spread = heads > 1 ? -90 + (i / (heads - 1)) * 100 : 0;
    const neckTop = heads > 1 ? pol([cx - h * 0.6, by - h * 0.4], -110 + spread * 0.7, s.neckLen ?? 16) : [cx - h * 0.95 - (s.neckBend ?? 4), by - h * 0.4 - (s.neckLen ?? 18)];
    const mid = heads > 1 ? pol([cx - h * 0.6, by - h * 0.4], -110 + spread * 0.7 + 18, (s.neckLen ?? 16) * 0.5) : [cx - h * 0.6, by - h * 0.4 - (s.neckLen ?? 18) * 0.45];
    brush([[cx - h * 0.6, by - h * 0.3], mid, neckTop], [h * 0.42, h * 0.22], { color: s.bodyRgb, a: 0.85, taper: [0, 0], min: 1 });
    brush([[cx - h * 0.55, by - h * 0.35], mid, neckTop], h * 0.12, { a: 0.75, taper: [0.1, 0.1] });
    const r = s.headR ?? 4.2;
    blob(neckTop[0], neckTop[1], r * 1.05, r * 0.85, s.headColor ? hexRgb(s.headColor) : s.bodyRgb, 0.95);
    brush([[neckTop[0] + r * 0.9, neckTop[1] - r * 0.3], [neckTop[0] - r * 0.3, neckTop[1] - r * 0.75]], r * 0.6, { a: 0.85, taper: [0.3, 0.3], dry: 0.4 });
    // 喙
    const bl = s.beak ?? 9;
    const bc = s.beakColor ? hexRgb(s.beakColor) : '210,190,140';
    brush([[neckTop[0] - r * 0.7, neckTop[1] - r * 0.1], [neckTop[0] - r * 0.7 - bl, neckTop[1] + (s.hook ? r * 0.9 : r * 0.35)]], [r * 0.7, 0], { color: bc, a: 0.98, taper: [0, 0.9] });
    brush([[neckTop[0] - r * 0.7, neckTop[1] + r * 0.2], [neckTop[0] - r * 0.7 - bl, neckTop[1] + (s.hook ? r * 0.9 : r * 0.35)]], r * 0.12, { a: 0.8, taper: [0, 0.6] });
    if (s.crest) blob(neckTop[0] + r * 0.1, neckTop[1] - r * 0.9, r * 0.5, r * 0.32, hexRgb(s.crest), 0.95);
    if (s.horn) brush([[neckTop[0] + r * 0.2, neckTop[1] - r * 0.6], [neckTop[0] + r * 0.6, neckTop[1] - r * 2.2], [neckTop[0] + r * 1.4, neckTop[1] - r * 2.8]], [r * 0.4, 0], { a: 0.9, taper: [0, 0.7] });
    eye(neckTop[0] - r * 0.2, neckTop[1] - r * 0.15, r * 0.22, E);
  }
  // 近翼
  wing([cx - 1, by - h * 0.28], s.wingLen ?? 40, E, 1, { ang: -55, color: s.wingColor });
}
function serpent(s, E) {
  const h = s.h ?? 12;
  blob(54, G + 0.6, 30, 2.4, INK, 0.16, { wash: true });
  const path = s.path || [
    [94, G - 3],
    [78, G - 1],
    [62, G - 6],
    [70, G - 16],
    [84, G - 22],
    [70, G - 30],
    [52, G - 26],
    [40, G - 34],
    [36, G - 48],
  ];
  if (s.wings) {
    wing([64, G - 20], (s.wings.len ?? 26) * 0.85, E, 0.5, { n: 6, ang: -80, color: s.wings.color });
    wing([48, G - 30], (s.wings.len ?? 26) * 0.8, E, 0.5, { n: 6, ang: -84, color: s.wings.color });
  }
  const ws = [0, h * 0.5, h * 0.85, h, h, h * 0.95, h * 0.9, h * 0.8, h * 0.72];
  wash(path, ws, s.bodyRgb, 0.75, { taper: [0.15, 0], min: 0.2 });
  const P = brush(path.map((q) => [q[0], q[1] - h * 0.18]), ws.map((w) => w * 0.5), { a: 0.85, dry: 0.5, taper: [0.2, 0.05], min: 0.2 });
  // 腹鳞
  for (let i = 8; i < P.length - 4; i += 4) {
    const p = P[i],
      q = P[i + 1];
    const dx = q[0] - p[0],
      dy = q[1] - p[1],
      d = Math.hypot(dx, dy) || 1;
    const w = wAt(ws, i / P.length) * 0.4;
    brush([[p[0] + (dy / d) * w * 0.2, p[1] - (dx / d) * w * 0.2], [p[0] - (dy / d) * w, p[1] + (dx / d) * w]], w * 0.18, { color: PAPER, a: 0.55, taper: [0.2, 0.3] });
  }
  if (s.wings) {
    wing([62, G - 22], s.wings.len ?? 26, E, 1, { n: 6, ang: -55, color: s.wings.color });
    wing([46, G - 32], (s.wings.len ?? 26) * 0.9, E, 1, { n: 6, ang: -60, color: s.wings.color });
  }
  const neck = path[path.length - 1];
  const heads = s.heads || 1;
  if (heads === 1) return snakeHead(neck, s, E, h);
  // 多首：从颈部分出
  for (let i = 0; i < heads; i++) {
    const ang = -175 + (i / (heads - 1)) * 140;
    const L = (s.neckLen ?? 20) * (0.75 + 0.3 * Math.sin(i * 2.1 + 1));
    const hp = pol(neck, ang, L);
    const mid = pol(neck, ang + 25, L * 0.55);
    wash([neck, mid, hp], [h * 0.6, h * 0.45, h * 0.38], s.bodyRgb, 0.8, { taper: [0, 0], min: 1 });
    brush([neck, mid, hp], h * 0.18, { a: 0.75, taper: [0, 0.2], dry: 0.3 });
    if (s.head?.face === 'human') face(hp, s.head.r || 3.6, E, s.head);
    else snakeHead(hp, s, E, h * 0.55);
  }
}
function snakeHead(p, s, E, h) {
  if (s.head?.face === 'human') return face(p, s.head.r || h * 0.7, E, s.head);
  const r = h * 0.6;
  const pts = [
    [p[0] + r * 0.6, p[1]],
    [p[0] - r * 0.4, p[1] - r * 0.1],
    [p[0] - r * 1.9, p[1] + r * 0.25],
  ];
  wash(pts, [r * 1.5, r * 1.6, r * 0.7], s.bodyRgb, 0.85, { taper: [0.2, 0.15], min: 0.4 });
  brush(pts.map((q) => [q[0], q[1] - r * 0.3]), [r * 0.8, r * 0.8, r * 0.3], { a: 0.85, taper: [0.2, 0.3], min: 0.3, dry: 0.3 });
  if (s.head?.horns) horns(p, r, s.head);
  brush([[p[0] - r * 1.8, p[1] + r * 0.45], [p[0] - r * 3.1, p[1] + r * 0.2], [p[0] - r * 3.6, p[1] - r * 0.15]], r * 0.12, { color: '181,48,31', a: 0.9, taper: [0, 0.5] });
  eye(p[0] - r * 0.6, p[1] - r * 0.2, r * 0.26, E);
}
function fish(s, E) {
  const cy = s.cy ?? 64,
    h = s.h ?? 18;
  blob(52, G + 0.6, 22, 2, INK, 0.12, { wash: true });
  const bp = [
    [28, cy],
    [50, cy - 1],
    [72, cy + 1],
  ];
  // 尾鳍
  brush([[72, cy + 1], [86, cy - 9], [92, cy - 14]], [h * 0.35, h * 0.5, 0], { color: s.finRgb || s.bodyRgb, a: 0.85, dry: 0.6, taper: [0, 0.5] });
  brush([[72, cy + 1], [86, cy + 9], [92, cy + 13]], [h * 0.35, h * 0.5, 0], { color: s.finRgb || s.bodyRgb, a: 0.85, dry: 0.6, taper: [0, 0.5] });
  wash(bp, [h * 0.95, h, h * 0.4], s.bodyRgb, 0.85, { taper: [0.35, 0.3], min: 0.2 });
  brush(bp.map((q) => [q[0], q[1] - h * 0.22]), [h * 0.5, h * 0.55, h * 0.2], { a: 0.8, dry: 0.5, taper: [0.3, 0.3], min: 0.2 });
  // 鳞
  for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) brush([[40 + i * 3.6, cy - 3 + j * 5], [42 + i * 3.6, cy - 1 + j * 5]], 0.8, { color: PAPER, a: 0.45 });
  // 背鳍、胸鳍
  brush([[44, cy - h * 0.45], [52, cy - h * 0.95], [62, cy - h * 0.5]], [h * 0.2, h * 0.3, 0], { color: s.finRgb || INK, a: 0.85, dry: 0.5, taper: [0, 0.5] });
  brush([[40, cy + h * 0.2], [46, cy + h * 0.65]], [h * 0.25, 0], { color: s.finRgb || INK, a: 0.8, dry: 0.5, taper: [0, 0.6] });
  face([28, cy - 1], s.faceR || 7.5, E, s.head || {});
}
function worm(s, E) {
  blob(52, G + 0.6, 24, 2, INK, 0.14, { wash: true });
  const n = 7;
  for (let i = n - 1; i >= 0; i--) {
    const x = 74 - i * 6.2,
      y = G - 8 - Math.sin(i * 0.9) * 3 - (i === 0 ? 4 : 0);
    const r = 7 - Math.abs(i - 3) * 0.35;
    blob(x, y, r, r * 0.95, s.bodyRgb, 0.9);
    brush([[x - r * 0.6, y - r * 0.7], [x + r * 0.7, y - r * 0.6]], r * 0.5, { a: 0.8, dry: 0.5, taper: [0.3, 0.3] });
    brush([[x + r * 0.9, y - r * 0.8], [x + r * 0.95, y + r * 0.8]], 0.7, { color: PAPER, a: 0.7 });
    if (i < n - 1) for (const sgn of [-1, 1]) brush([[x, y + r * 0.8], [x + sgn * 1.2, G - 0.6]], 1.1, { a: 0.8, taper: [0, 0.4] });
  }
  const hx = 74 - 6 * 6.2 - 4,
    hy = G - 14;
  blob(hx, hy, 5.2, 4.8, s.bodyRgb, 0.95);
  brush([[hx + 1, hy - 4], [hx - 1, hy - 10], [hx - 4.5, hy - 13]], [1.8, 0], { a: 0.9, taper: [0, 0.7] });
  eye(hx - 2, hy - 1, 1.2, E);
}
// 猿形：弓背、长臂拄地
function ape(s, E) {
  blob(54, G + 0.6, 22, 2.6, INK, 0.16, { wash: true });
  const hip = [62, G - 24],
    sh = [46, G - 44];
  // 远侧手足
  brush([[sh[0] + 5, sh[1] + 4], [sh[0] + 1, sh[1] + 20], [sh[0] - 1, G - 1]], [6, 4.4, 3.4], { a: 0.4, taper: [0, 0.06], min: 0.7 });
  brush([[hip[0] + 2, hip[1]], [hip[0] + 10, hip[1] + 10], [hip[0] + 6, G - 1]], [8, 5, 4], { a: 0.4, taper: [0, 0.06], min: 0.7 });
  const bp = [[hip[0] + 4, hip[1] + 4], [hip[0], hip[1] - 6], [(hip[0] + sh[0]) / 2 + 2, (hip[1] + sh[1]) / 2 - 3], sh];
  bodyInk(bp, [18, 24, 26, 22], s);
  if (s.hairy) for (let i = 0; i < 14; i++) {
    const p = [hip[0] + (sh[0] - hip[0]) * (i / 13) + 6, hip[1] + (sh[1] - hip[1]) * (i / 13) - 6];
    brush([p, [p[0] + rr(3, 7), p[1] + rr(3, 8)]], [2.6, 0], { a: 0.7, dry: 0.5, taper: [0, 0.6] });
  }
  // 近侧：大腿 + 小腿，长臂
  wash([[hip[0] - 3, hip[1] - 2], [hip[0] + 4, hip[1] + 8]], [16, 11], s.bodyRgb, 0.6);
  brush([[hip[0] - 1, hip[1] + 2], [hip[0] + 8, hip[1] + 10], [hip[0] + 3, G - 1.2]], [10, 6, 4.4], { a: 0.9, taper: [0.1, 0.05], min: 0.7, dry: 0.3, dark: 1, streaks: 4 });
  brush([[sh[0] + 1, sh[1] + 1], [sh[0] - 6, sh[1] + 17], [sh[0] - 8, G - 1.2]], [8, 5, 3.6], { a: 0.92, taper: [0.1, 0.05], min: 0.7, dry: 0.3, streaks: 4 });
  blob(hip[0] + 1.5, G - 1.4, 3.4, 1.6, s.footColor ? hexRgb(s.footColor) : INK, 0.92);
  blob(sh[0] - 9, G - 1.6, 2.8, 1.6, s.handColor ? hexRgb(s.handColor) : INK, 0.92);
  const hp = [sh[0] - 7, sh[1] - 8];
  if (s.head?.face === 'human') face(hp, 8, E, s.head);
  else beastHead(hp, { r: 7.5, snout: 2.5, muzzle: 1, ears: 'round', ...(s.head || {}) }, E, s);
}

// ---------- 特殊形 ----------
const SPECIAL = {
  // 木魅：古木成精，树干里一张脸
  mumei(s, E) {
    blob(50, G + 0.6, 24, 2.6, INK, 0.18, { wash: true });
    for (let i = 0; i < 4; i++) brush([[46 + i * 3, G - 2], [40 - i * 4 + rr(-2, 2), G + 0.5]], [3, 0], { a: 0.85, taper: [0, 0.6] });
    wash([[50, G], [48, G - 30], [52, G - 58]], [20, 16, 12], s.bodyRgb, 0.8, { taper: [0, 0.2], min: 0.6 });
    brush([[44, G], [42, G - 30], [46, G - 58]], [6, 5, 3], { a: 0.85, dry: 0.6, taper: [0, 0.2] });
    brush([[58, G], [57, G - 28], [58, G - 54]], [4, 3, 2], { a: 0.7, dry: 0.6, taper: [0, 0.2] });
    const br = [[50, G - 50, -150, 26], [52, G - 54, -40, 24], [49, G - 40, -170, 18], [54, G - 44, -10, 20]];
    for (const [x, y, a, l] of br) {
      const t = pol([x, y], a, l);
      brush([[x, y], pol([x, y], a - 15, l * 0.5), t], [3.2, 2, 0], { a: 0.85, dry: 0.4, taper: [0, 0.5] });
      wash([pol([x, y], a, l * 0.6), t], [9, 7], E.washRgb, 0.55);
    }
    // 树洞般的眼和嘴
    for (const ex of [45, 54]) {
      blob(ex, G - 36, 2.6, 2, INK, 0.95);
      dot(ex, G - 36, 1, `rgb(${E.glowRgb})`);
    }
    blob(50, G - 27, 4, 1.6, INK, 0.9);
  },
  // 魍魉：木石之怪，佝偻小鬼
  wangliang(s, E) {
    blob(52, G + 0.6, 16, 2.2, INK, 0.16, { wash: true });
    const c = [52, G - 20];
    for (const [a, l] of [[150, 20], [30, 20], [120, 24], [60, 24]]) {
      const t = pol([c[0], c[1] + 4], a, l);
      brush([[c[0], c[1] + 4], pol([c[0], c[1] + 4], a - 25, l * 0.55), [t[0], Math.min(G, t[1])]], [2.6, 1.6, 1], { a: 0.88, taper: [0, 0.2] });
    }
    blob(c[0], c[1], 11, 9.5, s.bodyRgb, 0.92);
    brush([[c[0] - 9, c[1] - 6], [c[0], c[1] - 10], [c[0] + 9, c[1] - 6]], 5, { a: 0.85, dry: 0.6, taper: [0.2, 0.3] });
    for (const [x, y] of [[c[0] - 8, c[1] - 9], [c[0] + 5, c[1] - 11], [c[0] + 10, c[1] - 4]]) brush([[x, y], [x + rr(-2, 2), y - 5]], [2, 0], { a: 0.85, taper: [0, 0.7] });
    eye(c[0] - 4.5, c[1] - 1, 2, E);
    eye(c[0] + 3, c[1] - 1.5, 2.2, E);
    brush([[c[0] - 5, c[1] + 5], [c[0] - 1, c[1] + 6.5], [c[0] + 4, c[1] + 5]], 1, { a: 0.9 });
  },
  // 刑天：断首，以乳为目，以脐为口，操干戚以舞
  xingtian(s, E) {
    blob(52, G + 0.6, 24, 2.6, INK, 0.18, { wash: true });
    brush([[46, G - 34], [42, G - 16], [38, G - 1]], [8, 6, 5], { a: 0.88, taper: [0, 0.05], min: 0.7 });
    brush([[58, G - 34], [62, G - 16], [66, G - 1]], [8, 6, 5], { a: 0.88, taper: [0, 0.05], min: 0.7 });
    // 盾（干）
    blob(70, G - 46, 9, 14, '120,86,40', 0.9);
    brush([[64, G - 58], [70, G - 46], [64, G - 33]], 2.4, { a: 0.8, taper: [0.1, 0.1] });
    // 躯干
    bodyInk([[52, G - 30], [52, G - 46], [52, G - 64]], [24, 27, 25], s);
    brush([[44, G - 64], [52, G - 66], [60, G - 64]], [3, 5, 3], { color: '181,48,31', a: 0.9, taper: [0.2, 0.2] }); // 断颈
    // 戚（斧）
    brush([[40, G - 58], [30, G - 66], [24, G - 74]], [6, 5, 4], { a: 0.88, taper: [0, 0.1], min: 0.7 });
    brush([[24, G - 76], [20, G - 36]], 1.8, { color: '90,64,30', a: 0.95, taper: [0, 0] });
    brush([[22, G - 80], [12, G - 76], [10, G - 66], [21, G - 68]], [5, 8, 5], { color: '170,170,170', a: 0.95, taper: [0.1, 0.1] });
    // 乳为目、脐为口
    eye(46, G - 54, 2.6, E);
    eye(58, G - 54, 2.6, E);
    brush([[47, G - 40], [52, G - 37], [57, G - 40]], [2, 3.2, 2], { color: '181,48,31', a: 0.95, taper: [0.2, 0.2] });
  },
  // 饕餮：有首无身，青铜纹样的巨口
  taotie(s, E) {
    blob(50, G + 0.6, 28, 2.6, INK, 0.18, { wash: true });
    const c = [50, G - 34];
    wash([[c[0] - 30, c[1]], c, [c[0] + 30, c[1]]], [34, 52, 34], s.bodyRgb, 0.85, { taper: [0.3, 0.3], min: 0.4 });
    // 卷角
    for (const sg of [-1, 1]) {
      brush([[c[0] + sg * 10, c[1] - 18], [c[0] + sg * 26, c[1] - 34], [c[0] + sg * 38, c[1] - 26], [c[0] + sg * 32, c[1] - 16]], [6, 5, 3, 0], { a: 0.9, dry: 0.3, taper: [0, 0.4] });
      // 青铜回纹
      for (let k = 0; k < 3; k++) brush([[c[0] + sg * (14 + k * 6), c[1] + 6 - k * 4], [c[0] + sg * (20 + k * 6), c[1] - 2 - k * 4], [c[0] + sg * (16 + k * 6), c[1] - 6 - k * 4]], 1.6, { color: '90,120,100', a: 0.8, taper: [0.1, 0.4] });
      eye(c[0] + sg * 10, c[1] - 8, 3.4, E);
      brush([[c[0] + sg * 4, c[1] - 14], [c[0] + sg * 16, c[1] - 12]], 2.4, { a: 0.9, taper: [0.2, 0.4] });
    }
    // 巨口与獠牙
    brush([[c[0] - 22, c[1] + 6], [c[0], c[1] + 16], [c[0] + 22, c[1] + 6]], [3, 10, 3], { color: '60,14,10', a: 0.95, taper: [0.2, 0.2] });
    for (let i = 0; i < 7; i++) {
      const x = c[0] - 16 + i * 5.3;
      const up = i % 2 === 0;
      brush([[x, c[1] + (up ? 7.5 : 15)], [x, c[1] + (up ? 13 : 10)]], [2.2, 0], { color: PAPER, a: 0.98, taper: [0, 0.8] });
    }
    brush([[c[0] - 3, c[1] - 4], [c[0], c[1] + 2], [c[0] + 3, c[1] - 4]], 2.2, { a: 0.85 });
  },
  // 混沌（帝江）：黄囊，赤如丹火，六足四翼，无面目
  hundun(s, E) {
    blob(52, G + 0.6, 26, 2.6, INK, 0.18, { wash: true });
    const c = [52, G - 34];
    wing([c[0] - 6, c[1] - 12], 30, E, 0.5, { n: 6, ang: -100, mirror: true, color: '#d8492f' });
    wing([c[0] + 6, c[1] - 12], 30, E, 0.5, { n: 6, ang: -80, color: '#d8492f' });
    for (let i = 0; i < 6; i++) {
      const x = c[0] - 16 + i * 6.4;
      brush([[x, c[1] + 8], [x + (i < 3 ? -3 : 3), c[1] + 20], [x + (i < 3 ? -2 : 2), G - 1]], [3.4, 2.4, 2], { a: i % 2 ? 0.45 : 0.9, taper: [0, 0.05], min: 0.7 });
    }
    wash([[c[0] - 20, c[1]], c, [c[0] + 20, c[1]]], [22, 36, 22], '224,170,60', 0.95, { taper: [0.35, 0.35], min: 0.35 });
    wash([[c[0] - 12, c[1] + 4], c, [c[0] + 12, c[1] + 2]], [10, 20, 10], '216,73,47', 0.7, { taper: [0.35, 0.35], min: 0.35 });
    brush([[c[0] - 16, c[1] - 12], [c[0], c[1] - 17], [c[0] + 16, c[1] - 12]], 2, { a: 0.6, dry: 0.4 });
    wing([c[0] - 8, c[1] - 6], 30, E, 1, { n: 6, ang: -140, mirror: true, color: '#d8492f' });
    wing([c[0] + 8, c[1] - 6], 30, E, 1, { n: 6, ang: -40, color: '#d8492f' });
  },
  // 心魔：执念所化的人形黑影
  xinmo_e(s, E) {
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 2.6;
      brush([[x, G - 62], [x + rr(-4, 4), G - 30], [x + rr(-8, 8), G - 2]], [5, 6, 0], { color: '40,30,60', a: 0.45, dry: 0.7, taper: [0.1, 0.5] });
    }
    wash([[52, G - 4], [51, G - 34], [52, G - 60]], [30, 22, 14], '50,36,80', 0.8, { taper: [0.3, 0.1], min: 0.3 });
    blob(52, G - 66, 8, 9, '30,22,48', 0.95);
    for (const sg of [-1, 1]) brush([[52 + sg * 6, G - 52], [52 + sg * 18, G - 40], [52 + sg * 24, G - 24]], [3, 2, 0], { color: '40,30,60', a: 0.75, dry: 0.5, taper: [0, 0.5] });
    for (const ex of [48.5, 55]) {
      const gl = g.createRadialGradient(ex * K, (G - 67) * K, 0, ex * K, (G - 67) * K, 5 * K);
      gl.addColorStop(0, 'rgba(255,60,40,.9)');
      gl.addColorStop(1, 'rgba(255,60,40,0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(ex * K, (G - 67) * K, 5 * K, 0, 7);
      g.fill();
      dot(ex, G - 67, 1.1, '#fff2e0');
    }
  },
};

// ---------- 图谱：每只妖兽的「解剖」 ----------
// body: 体色（淡彩），不写则取五行色
export const BEASTS = {
  lili: { plan: 'quad', len: 40, h: 22, legH: 13, hoof: true, spurs: true, body: '#8a6a4a', tail: { type: 'curly' }, head: { r: 8.5, snout: 7, muzzle: 1, ears: 'round', drop: 1 } },
  chiru: { plan: 'fish', body: '#c24a2c', fin: '#8a2414', head: {} },
  xingxing: { plan: 'ape', body: '#8a7a60', head: { earColor: '#f3ece0', ears: 'round' } },
  xiaoyang: { plan: 'ape', body: '#2e2a26', hairy: true, head: { face: 'human', longLip: true } },
  lushu: { plan: 'quad', len: 44, h: 18, legH: 22, hoof: true, stripes: true, body: '#b07a3a', neck: 8, neckUp: 10, tail: { type: 'thin', w: 0.22, tip: '#c23c24', ang: -10, len: 22 }, head: { r: 7, snout: 9, muzzle: 0.7, ears: 'long', wash: '#efe8da' }, wingsNone: true },
  huyao: { plan: 'quad', len: 36, h: 15, legH: 17, legW: 4.5, body: '#c8763a', tail: { type: 'bushy', len: 28, tip: '#fff0d8', ang: -50 }, head: { r: 6.5, snout: 8, muzzle: 0.45, ears: 'point' } },
  dangkang: { plan: 'quad', len: 42, h: 24, legH: 12, hoof: true, body: '#7a5a3a', tail: { type: 'curly' }, head: { r: 9, snout: 7, muzzle: 1.05, ears: 'round', tusks: true, drop: 1 } },
  gudiao: { plan: 'bird', h: 20, legH: 18, wingLen: 46, body: '#6a5a44', headR: 4.8, beak: 7, hook: true, horn: true, neckLen: 10, neckBend: 1, beakColor: '#e0c060' },
  aoyin: { plan: 'quad', len: 46, h: 26, legH: 16, hoof: true, shaggy: true, body: '#e8e2d4', bodyA: 0.9, backA: 0.5, tail: { type: 'tuft' }, head: { r: 9, snout: 6, muzzle: 0.95, ears: 'long', horns: 'curve', hornN: 4, wash: '#efe9dc' } },
  fei: { plan: 'quad', len: 44, h: 24, legH: 15, hoof: true, body: '#4a6a44', tail: { type: 'snake', len: 30, ang: -20 }, head: { r: 9, snout: 6, muzzle: 0.95, ears: 'long', horns: 'curve', oneEye: true, wash: '#ece6d8' } },
  jiuwei: { plan: 'quad', len: 42, h: 17, legH: 19, legW: 5, body: '#e08a3a', tail: { type: 'bushy', n: 9, len: 34, tip: '#fff2dc' }, head: { r: 7.5, snout: 9, muzzle: 0.45, ears: 'point', iris: '255,200,90' } },
  kui: { plan: 'quad', len: 46, h: 28, legH: 16, legs: 1, legW: 12, hoof: true, body: '#4a5a66', cx: 54, tail: { type: 'tuft' }, head: { r: 10, snout: 6, muzzle: 1, ears: 'long', iris: '255,240,150' } },
  mingshe: { plan: 'serpent', h: 10, body: '#a8442a', wings: { len: 24, color: '#e07a4a' } },
  huashe: { plan: 'serpent', h: 11, body: '#3a5a7a', wings: { len: 22, color: '#7aa0c8' }, head: { face: 'human', r: 6.5 } },
  zhuyan: { plan: 'ape', body: '#6a5a4a', handColor: '#c23c24', footColor: '#c23c24', head: { wash: '#f0eadc', ears: 'round' } },
  paoxiao: { plan: 'quad', len: 40, h: 21, legH: 15, hoof: false, body: '#9a8a6a', tail: { type: 'thin' }, head: { face: 'human', r: 7.5 }, neck: 7, neckUp: 4 },
  luoluo: { plan: 'quad', len: 44, h: 20, legH: 15, legW: 7, stripes: true, body: '#3e6a8a', tail: { type: 'thin', w: 0.2, len: 28, ang: -55 }, head: { r: 8.5, snout: 4, muzzle: 1, ears: 'round', fangs: true } },
  huan: { plan: 'quad', len: 36, h: 17, legH: 14, body: '#7a8a5a', tail: { type: 'bushy', n: 3, len: 26 }, head: { r: 7, snout: 4, muzzle: 0.8, ears: 'point', oneEye: true } },
  tiangou: { plan: 'quad', len: 38, h: 17, legH: 16, body: '#b85a34', tail: { type: 'bushy', len: 22, ang: -40 }, head: { r: 7, snout: 6, muzzle: 0.7, ears: 'point', wash: '#f2ece0', fangs: true } },
  bingcan: { plan: 'worm', body: '#3a4450' },
  luwu: { plan: 'quad', len: 46, h: 22, legH: 16, legW: 7.5, stripes: true, body: '#c08a3a', tail: { type: 'thin', n: 9, len: 30, w: 0.16 }, head: { face: 'human', r: 8.5 } },
  yingzhao: { plan: 'quad', len: 44, h: 20, legH: 21, hoof: true, stripes: true, body: '#c09a50', wings: { len: 40, color: '#d8c070' }, tail: { type: 'tuft', ang: -20 }, head: { face: 'human', r: 7.5 }, neck: 8, neckUp: 9 },
  kaiming: { plan: 'quad', len: 48, h: 24, legH: 16, legW: 8, stripes: true, body: '#c8a050', tail: { type: 'thin', w: 0.2, len: 26 }, heads: 9, neckLen: 20, head: { face: 'human', r: 4.4 } },
  xiangliu: { plan: 'serpent', h: 14, body: '#2e5a64', heads: 9, neckLen: 22, head: { face: 'human', r: 4 } },
  xl_head: { plan: 'serpent', h: 11, body: '#2e5a64', path: [[90, G - 2], [74, G - 4], [62, G - 14], [56, G - 30], [44, G - 40]] },
  bifang: { plan: 'bird', h: 19, legH: 26, legs: 1, wingLen: 48, body: '#3e6a7a', wingColor: '#4a7a8a', pattern: '#c23c24', crest: '#c23c24', beak: 12, beakColor: '#f4f0e6', headColor: '#3e6a7a', neckLen: 20 },
  taoquan: { plan: 'quad', len: 38, h: 17, legH: 15, body: '#3e6a7a', tail: { type: 'thin', w: 0.18, ang: -30 }, head: { r: 7.5, snout: 7, muzzle: 0.6, ears: 'point', fangs: true } },
  guiche: { plan: 'bird', h: 22, legH: 16, wingLen: 44, body: '#4a3a3a', heads: 9, neckLen: 17, headR: 3.4, beak: 5, hook: true, beakColor: '#d8b060' },
  yayu: { plan: 'quad', len: 46, h: 24, legH: 18, hoof: true, body: '#b0402a', tail: { type: 'tuft' }, head: { face: 'human', r: 8.5 } },
  qiongqi: { plan: 'quad', len: 46, h: 26, legH: 15, hoof: true, quills: true, body: '#5a6a3a', tail: { type: 'tuft' }, head: { r: 9.5, snout: 6, muzzle: 0.95, ears: 'long', horns: 'curve', fangs: true } },
  taowu: { plan: 'quad', len: 50, h: 24, legH: 16, legW: 8, shaggy: true, body: '#7a5a3a', tail: { type: 'thin', len: 40, w: 0.18, ang: -15, curl: 30 }, head: { face: 'human', r: 8.5, longLip: true } },
  zhulong: { plan: 'serpent', h: 15, body: '#b8341f', path: [[95, G - 2], [80, G - 1], [64, G - 6], [72, G - 18], [86, G - 26], [72, G - 36], [54, G - 32], [42, G - 40], [36, G - 54]], head: { face: 'human', r: 8.5, skin: '#e8c0a0' } },
};

// 舞台上展示用：每单位像素数随显示尺寸给定，缓存透明 PNG
const cache = new Map();
export function hasBeast(id) {
  return !!(BEASTS[id] || SPECIAL[id]);
}
// 先画在留足边距的大画布上（翅膀、角不会被裁），再按实际墨迹的包围盒缩放进正方形，脚踩底边
const MX = 30,
  MT = 45,
  MB = 8;
function paint(key, seed, px, draw) {
  if (cache.has(key)) return cache.get(key);
  K = px / 100;
  const work = document.createElement('canvas');
  work.width = Math.round((100 + MX * 2) * K);
  work.height = Math.round((100 + MT + MB) * K);
  g = work.getContext('2d', { willReadFrequently: true });
  g.translate(MX * K, MT * K);
  OFF = work.width * 3;
  R = rng(seed);
  try {
    draw();
  } catch (e) {
    console.error('ink', key, e);
  }
  // 墨迹包围盒（每 2px 采样一次足够）
  const W = work.width,
    H = work.height;
  const d = g.getImageData(0, 0, W, H).data;
  let x0 = W,
    x1 = 0,
    y0 = H,
    y1 = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2)
      if (d[(y * W + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const c = document.createElement('canvas');
  c.width = c.height = px;
  g = c.getContext('2d');
  if (x1 > x0) {
    const bw = x1 - x0 + 2,
      bh = y1 - y0 + 2;
    const sc = Math.min((px * 0.97) / bw, (px * 0.97) / bh, 1.3);
    const dw = bw * sc,
      dh = bh * sc;
    g.drawImage(work, x0, y0, bw, bh, (px - dw) / 2, px - dh - px * 0.01, dw, dh);
  }
  // 纸纹：在墨上随机扣出细小的白点，像墨渗进宣纸的颗粒
  g.globalCompositeOperation = 'destination-out';
  const n = Math.round(px * px * 0.004);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${0.08 + R() * 0.18})`;
    g.fillRect(R() * px, R() * px, 1 + R() * 1.4, 1 + R() * 1.4);
  }
  g.globalCompositeOperation = 'source-over';
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return url;
}
function drawBeast(id, el, over = {}) {
  const spec = { ...(BEASTS[id] || {}), ...over };
  const E0 = EL[el] || EL.none;
  const E = { washRgb: hexRgb(E0.color), glowRgb: hexRgb(E0.glow) };
  let body = hexRgb(spec.body || E0.color);
  // 五行异变：本有毛色的，往新属性的颜色调一半
  if (over.shift && spec.body) {
    const a = body.split(',').map(Number),
      b = hexRgb(E0.color).split(',').map(Number);
    body = a.map((v, i) => Math.round(v * 0.5 + b[i] * 0.5)).join(',');
  }
  const s = { ...spec, bodyRgb: body };
  if (s.fin) s.finRgb = hexRgb(s.fin);
  if (SPECIAL[id] && !over.plan) SPECIAL[id](s, E);
  else ({ quad, bird, serpent, fish, worm, ape })[spec.plan || 'quad'](s, E);
}
export function beastArt(id, el, px = 360) {
  const nat = ENEMIES[id]?.el;
  const shift = !!nat && !!el && el !== nat;
  return paint(id + '_' + (el || nat) + '_' + px, hashStr(id), px, () => drawBeast(id, el, shift ? { shift } : {}));
}

// ---------- 给其他画面（卡牌插画）用的画笔 ----------
// 在 w×h 的画布上作画：单位坐标高 100、宽 100·w/h。draw(api) 里可直接用这些笔触
export function inkCanvas(w, h, seed, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  g = c.getContext('2d');
  K = h / 100;
  OFF = w * 4;
  R = rng(seed);
  const api = {
    g,
    K,
    W: (100 * w) / h,
    brush,
    wash,
    blob,
    dot,
    eye,
    wing,
    spline,
    pol,
    rr,
    rnd: () => R(),
    hexRgb,
    INK,
    PAPER,
    // 在 (x, y) 处画一只小妖兽（脚底对准该点），s 缩放，flip 面朝右
    beast(id, el, x, y, s = 1, flip = false, over) {
      g.save();
      g.translate(x * K, y * K);
      g.scale(flip ? -s : s, s);
      g.translate(-50 * K, -G * K);
      drawBeast(id, el, over);
      g.restore();
    },
    hero(char, x, y, s = 1) {
      const H = HEROES[char] || HEROES.sword;
      g.save();
      g.translate(x * K, y * K);
      g.scale(s, s);
      g.translate(-50 * K, -G * K);
      const E = { washRgb: hexRgb(H.robe), glowRgb: hexRgb(H.glow) };
      hero(H, E);
      PROPS[char]?.(H, E);
      g.restore();
    },
  };
  try {
    draw(api);
  } catch (e) {
    console.error('ink scene', e);
  }
  return c;
}

// ---------- 主角：衣袂当风的修士（面朝右上方的妖兽，3/4 背影） ----------
const HEROES = {
  sword: { robe: '#5d86ae', inner: '#e9eef2', sash: '#2b5f92', glow: '#9fd4ff', hairLong: true },
  alchemy: { robe: '#b8432a', inner: '#f0dcc0', sash: '#e0a040', glow: '#ffb060', bun: true },
  spirit: { robe: '#4f8a62', inner: '#eef0e0', sash: '#a8c870', glow: '#9ff0b0', hairLong: true, flower: true },
};
function hero(H, E) {
  const robe = hexRgb(H.robe),
    sash = hexRgb(H.sash);
  blob(50, G + 0.6, 22, 2.6, INK, 0.18, { wash: true });
  // 飘带：从腰间向身后（左）上方飞起
  brush([[50, G - 40], [36, G - 46], [26, G - 38], [14, G - 46], [6, G - 58]], [2.6, 2.2, 1.8, 1.2, 0], { color: sash, a: 0.85, taper: [0.05, 0.5] });
  brush([[52, G - 39], [40, G - 30], [28, G - 26], [18, G - 16]], [2.2, 1.8, 1.2, 0], { color: sash, a: 0.7, taper: [0.05, 0.5] });
  // 远侧袖：向后飘
  wash([[46, G - 56], [36, G - 50], [28, G - 40]], [9, 11, 6], robe, 0.55, { taper: [0.2, 0.5], min: 0.3 });
  // 袍身：上窄下宽，下摆被风吹向左后
  const L = [[45, G - 62], [41, G - 44], [34, G - 20], [26, G - 2]];
  const Rr = [[59, G - 61], [61, G - 44], [64, G - 22], [70, G - 2]];
  const poly = [...spline(L, 6), ...spline(Rr, 6).reverse()];
  for (const [a, b] of [[0.75, 3], [0.35, 9]]) {
    g.save();
    g.shadowColor = `rgba(${robe},${a})`;
    softShift(b);
    g.fillStyle = '#000';
    g.beginPath();
    poly.forEach((p, i) => (i ? g.lineTo(p[0] * K, p[1] * K) : g.moveTo(p[0] * K, p[1] * K)));
    g.closePath();
    g.fill();
    g.restore();
  }
  // 内衫（右侧露出的一线浅色）与腰带
  brush([[58, G - 58], [59, G - 44], [62, G - 24], [66, G - 4]], [3, 3.4, 3.8, 3], { color: hexRgb(H.inner), a: 0.85, taper: [0.1, 0.1], min: 0.6 });
  brush([[42, G - 44], [52, G - 42.5], [61, G - 44]], 3.2, { color: sash, a: 0.95, taper: [0.1, 0.1], min: 0.7 });
  // 衣纹：几笔浓淡不一的长线
  brush([[45, G - 62], [41, G - 44], [34, G - 20], [25, G - 2]], [2.2, 3, 2.4, 1], { a: 0.88, taper: [0.1, 0.3], dry: 0.5, dark: 1, streaks: 3 });
  brush([[59, G - 60], [61, G - 44], [64, G - 22], [70, G - 3]], [1.2, 1.6, 1.4, 0.6], { a: 0.75, taper: [0.1, 0.3] });
  for (const [x0, x1] of [[47, 40], [52, 50], [56, 60]]) brush([[x0, G - 40], [(x0 + x1) / 2 + 1, G - 22], [x1, G - 4]], [1.2, 1, 0.4], { a: 0.4, taper: [0.2, 0.4] });
  brush([[26, G - 2], [40, G - 0.5], [56, G - 1.2], [70, G - 2]], 1.6, { a: 0.6, taper: [0.2, 0.2], dry: 0.4, streaks: 3 });
  // 头发与头
  if (H.hairLong) {
    for (let i = 0; i < 6; i++) brush([[52 - i * 0.6, G - 72], [46 - i * 1.6, G - 62], [40 - i * 3, G - 52 + i], [32 - i * 3.5, G - 48 + i * 2]], [3.2, 2.8, 1.8, 0], { a: 0.85, taper: [0.1, 0.6], dry: 0.4, streaks: 2 });
  }
  blob(57.2, G - 68.6, 3.6, 5, '238,226,204', 0.98); // 3/4 侧脸
  brush([[60.6, G - 71.5], [61.4, G - 68], [60.2, G - 64.6], [57.6, G - 63.6]], 0.7, { a: 0.6, taper: [0.2, 0.3] });
  brush([[58.6, G - 70.2], [60.4, G - 70.6]], 0.7, { a: 0.9, taper: [0.2, 0.4] }); // 眉目一笔
  // 发：后脑大块浓墨，鬓角一缕垂到颊边
  brush([[57, G - 76.5], [52, G - 74.5], [50.5, G - 68], [53, G - 63.5]], [5, 6.5, 6, 3], { a: 0.95, taper: [0.2, 0.3], min: 0.4 });
  brush([[58.5, G - 76], [55.5, G - 73], [55.2, G - 67]], [3, 2.6, 0.6], { a: 0.95, taper: [0.1, 0.5] });
  brush([[59.6, G - 74.6], [60.4, G - 72.8]], [1.6, 0.8], { a: 0.9, taper: [0.1, 0.5] });
  if (H.bun) {
    blob(52.5, G - 78.5, 3.6, 3.4, INK, 0.95);
    brush([[46, G - 79], [59, G - 78]], 0.9, { color: '210,170,80', a: 0.95, taper: [0.1, 0.1] });
  } else {
    blob(53, G - 77.5, 2.8, 2.5, INK, 0.95);
    brush([[49, G - 77], [57, G - 79]], 0.8, { color: '220,220,220', a: 0.9, taper: [0.1, 0.1] });
  }
  if (H.flower) blob(50, G - 76, 1.6, 1.4, '232,120,140', 0.95);
  brush([[48, G - 63], [53, G - 62.5], [58, G - 63]], 2.4, { color: hexRgb(H.inner), a: 0.85, taper: [0.2, 0.2] }); // 衣领
}
const PROPS = {
  // 剑修：右手持剑斜指前上方，剑身寒光
  sword(H, E) {
    const robe = hexRgb(H.robe);
    wash([[59, G - 58], [68, G - 52], [74, G - 50]], [7, 8, 6], robe, 0.8, { taper: [0.1, 0.3], min: 0.5 });
    brush([[60, G - 60], [68, G - 54], [74, G - 51]], [1.6, 1.4, 0.8], { a: 0.8, taper: [0.1, 0.3] });
    blob(76, G - 51, 1.8, 1.6, '236,224,200', 0.97);
    // 剑：柄、格、身
    brush([[73, G - 48], [79, G - 54]], 1.6, { color: '60,40,30', a: 0.95, taper: [0, 0] });
    brush([[74.5, G - 55.5], [79.5, G - 50]], 1.4, { color: '200,170,90', a: 0.95, taper: [0, 0] });
    const tip = [97, G - 76];
    const gl = g.createLinearGradient(78 * K, (G - 54) * K, tip[0] * K, tip[1] * K);
    gl.addColorStop(0, 'rgba(230,240,250,.98)');
    gl.addColorStop(1, `rgba(${hexRgb(H.glow)},.9)`);
    brush([[78, G - 54], tip], [2.2, 1.6, 0], { a: 1, color: '210,225,240', taper: [0, 0.25], min: 0.3 });
    brush([[78.5, G - 54.5], [tip[0] - 0.5, tip[1] + 0.3]], 0.5, { color: '255,255,255', a: 0.9, taper: [0, 0.3] });
    const rg = g.createRadialGradient(tip[0] * K, tip[1] * K, 0, tip[0] * K, tip[1] * K, 8 * K);
    rg.addColorStop(0, `rgba(${hexRgb(H.glow)},.7)`);
    rg.addColorStop(1, `rgba(${hexRgb(H.glow)},0)`);
    g.fillStyle = rg;
    g.beginPath();
    g.arc(tip[0] * K, tip[1] * K, 8 * K, 0, 7);
    g.fill();
    // 身后悬浮的三柄小剑
    for (let i = 0; i < 3; i++) {
      const b = [20 + i * 9, G - 70 - i * 6];
      brush([b, [b[0] + 9, b[1] - 9]], [1.2, 0], { color: '170,200,230', a: 0.85, taper: [0, 0.5] });
      brush([[b[0] - 0.8, b[1] - 0.8 + 1.6], [b[0] + 0.8, b[1] + 0.8 - 1.6]], 0.8, { color: '90,110,140', a: 0.9 });
    }
  },
  // 丹修：身侧悬一尊三足小鼎，炉口火苗
  alchemy(H, E) {
    const robe = hexRgb(H.robe);
    wash([[59, G - 58], [66, G - 50], [70, G - 44]], [8, 9, 7], robe, 0.8, { taper: [0.1, 0.3], min: 0.5 });
    blob(71, G - 43, 1.8, 1.6, '236,224,200', 0.97);
    const c = [20, G - 12];
    // 火
    for (let i = 0; i < 5; i++) {
      const x = c[0] - 5 + i * 2.5;
      wash([[x, c[1] - 7], [x + rr(-2, 2), c[1] - 13 - rr(0, 6)], [x + rr(-3, 3), c[1] - 20 - rr(0, 5)]], [3.2, 2.4, 0], i % 2 ? '255,170,70' : '226,80,40', 0.8, { taper: [0.1, 0.7], min: 0.1 });
    }
    // 鼎身 + 双耳 + 三足
    for (const sx of [-1, 1]) brush([[c[0] + sx * 6, c[1] - 6], [c[0] + sx * 7.5, c[1] - 11], [c[0] + sx * 5, c[1] - 11]], 1.4, { color: '90,70,40', a: 0.95, taper: [0, 0] });
    blob(c[0], c[1], 8, 6.5, '150,110,50', 0.96);
    brush([[c[0] - 7.5, c[1] - 1], [c[0] + 7.5, c[1] - 1]], 1, { color: '230,200,120', a: 0.6 });
    brush([[c[0] - 6, c[1] - 5.5], [c[0] + 6, c[1] - 5.5]], 2.2, { color: '70,52,30', a: 0.95, taper: [0, 0] });
    for (const sx of [-4.5, 0, 4.5]) brush([[c[0] + sx, c[1] + 5], [c[0] + sx * 1.2, c[1] + 10]], [1.6, 0.8], { color: '70,52,30', a: 0.95, taper: [0, 0.3] });
    const rg = g.createRadialGradient(c[0] * K, (c[1] - 8) * K, 0, c[0] * K, (c[1] - 8) * K, 14 * K);
    rg.addColorStop(0, 'rgba(255,160,70,.45)');
    rg.addColorStop(1, 'rgba(255,160,70,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(c[0] * K, (c[1] - 8) * K, 14 * K, 0, 7);
    g.fill();
  },
  // 灵修：手执柳枝，藤蔓自下摆缠绕而上，叶片翻飞
  spirit(H, E) {
    const robe = hexRgb(H.robe);
    wash([[59, G - 58], [67, G - 54], [73, G - 56]], [7, 8, 6], robe, 0.8, { taper: [0.1, 0.3], min: 0.5 });
    blob(75, G - 57, 1.8, 1.6, '236,224,200', 0.97);
    brush([[75, G - 57], [82, G - 68], [90, G - 74], [96, G - 72]], [1.2, 0.9, 0.5, 0], { color: '70,90,40', a: 0.9, taper: [0, 0.4] });
    for (let i = 0; i < 7; i++) {
      const b = [79 + i * 2.6, G - 64 - i * 1.4];
      brush([b, [b[0] + rr(-1, 2), b[1] + rr(6, 12)]], [1.6, 0], { color: '90,150,80', a: 0.75, taper: [0.1, 0.7] });
    }
    // 藤
    brush([[66, G - 2], [72, G - 12], [64, G - 24], [70, G - 34], [64, G - 44]], 1, { color: '60,90,40', a: 0.85, taper: [0.1, 0.4] });
    for (let i = 0; i < 9; i++) {
      const p = [rr(20, 92), G - rr(8, 80)];
      const ang = rr(0, 360);
      brush([p, pol(p, ang, 4.5)], [0, 2.4, 0], { color: i % 3 ? '110,170,90' : '170,210,120', a: 0.8, taper: [0.5, 0.5], min: 0 });
    }
  },
};
export function heroArt(char, px = 360) {
  const H = HEROES[char] || HEROES.sword;
  return paint('hero_' + char + '_' + px, hashStr('hero' + char), px, () => {
    const E = { washRgb: hexRgb(H.robe), glowRgb: hexRgb(H.glow) };
    hero(H, E);
    PROPS[char]?.(H, E);
  });
}
