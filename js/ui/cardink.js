// 卡牌插画：借 beasts.js 的笔墨，按每张牌的意象拼一幅小景（取代原来的书法大字）
// 场景写成一行小语法：'背景|意象 参数=值|意象 …'，例如 'mist|slash a=-15|sword x=64 a=-30'
import { inkCanvas } from './beasts.js';
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';

let A, g, K, W, E;
const INK = '28,26,23';
const rr = (a, b) => A.rr(a, b);
const rgb = (h) => A.hexRgb(h.startsWith('#') ? h : '#' + h);
const B = (...a) => A.brush(...a);
const WS = (...a) => A.wash(...a);
const pol = (p, a, d) => A.pol(p, a, d);

// ---------- 小工具 ----------
function glow(x, y, r, c, a = 0.6) {
  const gr = g.createRadialGradient(x * K, y * K, 0, x * K, y * K, r * K);
  gr.addColorStop(0, `rgba(${c},${a})`);
  gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x * K, y * K, r * K, 0, 7);
  g.fill();
}
function disc(x, y, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x * K, y * K, Math.max(0.1, r) * K, 0, 7);
  g.fill();
}
function fillPts(pts, fill) {
  g.fillStyle = fill;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0] * K, p[1] * K) : g.moveTo(p[0] * K, p[1] * K)));
  g.closePath();
  g.fill();
}
// 不规则的圆形轮廓（石头、云团、土堆）
function blobPts(cx, cy, rx, ry, jag = 0.18, n = 11, flat = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const k = 1 + (A.rnd() - 0.5) * jag * 2;
    let y = cy + Math.sin(t) * ry * k;
    if (flat && Math.sin(t) > 0) y = Math.min(y, cy + ry * flat);
    pts.push([cx + Math.cos(t) * rx * k, y]);
  }
  pts.push(pts[0], pts[1]);
  return A.spline(pts, 6).slice(6, -6);
}
function ring(x, y, r, w, o = {}) {
  const n = 14,
    a0 = o.a0 ?? rr(0, 360),
    span = o.span ?? 330;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(pol([x, y], a0 + (span * i) / n, r * (1 + (A.rnd() - 0.5) * 0.04)));
  B(pts, [w * 0.6, w, w, w * 0.4], { a: o.a ?? 0.85, color: o.color, taper: [0.08, 0.3], dry: o.dry ?? 0.45 });
}
function lerp(p, q, t) {
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}

// ---------- 背景 ----------
function paper(c = '#eee3cb') {
  g.fillStyle = c;
  g.fillRect(0, 0, W * K, 100 * K);
}
function tint(a, c = E.l) {
  glow(W * 0.32, 22, 95, c, a);
  const lg = g.createLinearGradient(0, 60 * K, 0, 100 * K);
  lg.addColorStop(0, `rgba(${c},0)`);
  lg.addColorStop(1, `rgba(${c},${a * 0.5})`);
  g.fillStyle = lg;
  g.fillRect(0, 0, W * K, 100 * K);
}
function ridge(y, a, amp, c = INK) {
  const pts = [[-4, 110]];
  let h = rr(0.2, 0.8);
  for (let x = -4; x <= W + 6; x += 6) {
    h = Math.max(0, Math.min(1, h + (A.rnd() - 0.5) * 0.7));
    pts.push([x, y - h * amp]);
  }
  pts.push([W + 6, 110]);
  const lg = g.createLinearGradient(0, (y - amp) * K, 0, (y + 22) * K);
  lg.addColorStop(0, `rgba(${c},${a})`);
  lg.addColorStop(1, `rgba(${c},0)`);
  fillPts(pts, lg);
  B(pts.slice(1, -1), 0.8, { a: a * 1.6, taper: [0.1, 0.1], rough: 0.3 });
}
function waterLines(y0 = 66, n = 7, c = '70,90,110') {
  for (let i = 0; i < n; i++) {
    const y = y0 + i * ((100 - y0) / n) + rr(-1, 1);
    const x = rr(-10, W * 0.5);
    B([[x, y], [x + rr(20, 40), y + rr(-0.6, 0.6)], [x + rr(45, 80), y]], [0, rr(0.6, 1.1), 0], { color: c, a: rr(0.25, 0.45), taper: [0.3, 0.3] });
  }
}
const BG = {
  mist() {
    paper();
    tint(0.55);
    ridge(90, 0.07, 6);
  },
  mount() {
    paper();
    tint(0.45);
    ridge(64, 0.12, 12);
    ridge(80, 0.2, 7);
  },
  water() {
    paper();
    tint(0.5);
    waterLines();
  },
  sky() {
    paper('#efe6d2');
    tint(0.65);
  },
  fire() {
    paper('#f2dfc6');
    glow(W / 2, 108, 80, '224,96,40', 0.42);
    tint(0.25, '255,200,140');
  },
  night() {
    const lg = g.createLinearGradient(0, 0, 0, 100 * K);
    lg.addColorStop(0, '#1e2734');
    lg.addColorStop(1, '#3a4656');
    g.fillStyle = lg;
    g.fillRect(0, 0, W * K, 100 * K);
    glow(W * 0.3, 20, 80, E.l, 0.18);
  },
  dark() {
    const lg = g.createLinearGradient(0, 0, 0, 100 * K);
    lg.addColorStop(0, '#2a2322');
    lg.addColorStop(1, '#16110f');
    g.fillStyle = lg;
    g.fillRect(0, 0, W * K, 100 * K);
    glow(W / 2, 55, 70, E.c, 0.28);
  },
};

// ---------- 意象 ----------
const M = {
  // 剑：剑身寒光、剑格、缠柄、剑穗
  sword({ x = 70, y = 52, a = -35, l = 86, glow: gl = 1, alpha = 1 }) {
    const tip = pol([x, y], a, l * 0.55),
      guard = pol([x, y], a + 180, l * 0.22),
      hilt = pol([x, y], a + 180, l * 0.45);
    if (gl) for (let t = 0; t <= 1; t += 0.25) glow(...lerp(guard, tip, t), 9, E.gl, 0.22 * alpha);
    B([guard, tip], [5.4, 4.4, 0], { color: '226,232,236', a: alpha, taper: [0, 0.16], min: 0.25 });
    B([pol(guard, a - 90, 1.2), pol(tip, a - 90, 0.2)], [1.2, 0], { color: '150,165,180', a: 0.9 * alpha, taper: [0, 0.2] });
    B([guard, tip], [0.7, 0], { a: 0.75 * alpha, taper: [0, 0.25] });
    B([pol(tip, a + 180, 0.5), pol(guard, a + 90, 2.3)], 0.6, { a: 0.7 * alpha });
    B([pol(guard, a + 90, 6.5), guard, pol(guard, a - 90, 6.5)], 2.8, { color: '160,118,40', a: alpha, taper: [0.15, 0.15], min: 0.6 });
    B([guard, hilt], 2.7, { color: '58,36,24', a: alpha, taper: [0, 0], min: 1 });
    for (let t = 0.2; t < 1; t += 0.22) {
      const q = lerp(guard, hilt, t);
      B([pol(q, a + 90, 1.4), pol(q, a - 90, 1.4)], 0.5, { color: '200,170,110', a: 0.7 * alpha });
    }
    disc(...hilt, 2, `rgba(176,130,50,${alpha})`);
    const t1 = pol(hilt, 100, 7),
      t2 = pol(hilt, 80, 14);
    B([hilt, t1, t2], [1.8, 1.4, 0], { color: '181,48,31', a: 0.9 * alpha, dry: 0.45, taper: [0, 0.4] });
  },
  // 斩：一道弧形剑气，飞白收尾
  slash({ x = 70, y = 52, s = 1, a = -20, n = 1 }) {
    for (let i = 0; i < n; i++) {
      const r = 44 * s * (1 - i * 0.14);
      const c = pol([x - i * 5 * s, y + i * 10 * s], a + 90, 26 * s);
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push(pol(c, a + 194 + k * 19, r));
      const out = pts.map((p) => pol(p, (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI, 3.6 * s));
      WS(pts, [0, 12 * s, 18 * s, 12 * s, 0], E.gl, 0.6, { taper: [0.25, 0.45], min: 0 });
      B(pts, [0, 5 * s, 8.5 * s, 5 * s, 0], { color: '255,252,238', a: 0.95, taper: [0.25, 0.45], min: 0 });
      B(out, [0, 2.4 * s, 3.4 * s, 2.2 * s, 0], { a: 0.9, dry: 0.55, taper: [0.25, 0.45], min: 0 });
      B(pts.map((p) => lerp(p, c, 0.16)).slice(2, 8), [0, 0.8, 0], { a: 0.35, taper: [0.4, 0.4] });
    }
  },
  // 纵横剑气：几道交错的直线剑光
  streaks({ n = 5 }) {
    const angs = [-28, 24, -64, 60, -6];
    for (let i = 0; i < n; i++) {
      const c = [W / 2 + rr(-16, 16), 50 + rr(-12, 12)],
        a = angs[i % 5];
      const p = pol(c, a, -66),
        q = pol(c, a, 66);
      WS([p, c, q], [0, 8, 0], E.gl, 0.5, { taper: [0.35, 0.35], min: 0 });
      B([p, c, q], [0, 3, 0], { color: '255,252,238', a: 0.95, taper: [0.35, 0.35], min: 0 });
      B([pol(p, a + 90, 2.2), pol(c, a + 90, 2.2), pol(q, a + 90, 2.2)], [0, 1.2, 0], { a: 0.8, taper: [0.35, 0.35], dry: 0.5 });
    }
    glow(W / 2, 50, 14, '255,250,230', 0.6);
  },
  // 飞剑：一组小剑，ring=1 绕身一圈，conv=1 万剑向中心汇聚
  fsw({ n = 5, x = 70, y = 48, ring: rg = 0, conv = 0, s = 1 }) {
    for (let i = 0; i < n; i++) {
      let px, py, ang;
      if (rg) {
        const t = (i / n) * 360 - 90;
        [px, py] = pol([x, y], t, 26 * s);
        ang = t + 90;
      } else if (conv) {
        const t = (i / n) * 360 + rr(-8, 8);
        [px, py] = pol([x, y], t, rr(24, 40) * s);
        ang = t + 180;
      } else {
        px = x + (i - (n - 1) / 2) * 13 * s;
        py = y + Math.abs(i - (n - 1) / 2) * 7 * s;
        ang = -90 + (i - (n - 1) / 2) * 6;
      }
      const tail = pol([px, py], ang + 180, 18 * s);
      WS([tail, [px, py]], [0, 4 * s], E.gl, 0.35, { taper: [0.5, 0], min: 0 });
      M.sword({ x: px, y: py, a: ang, l: 30 * s, glow: 0 });
    }
    if (conv) glow(x, y, 14 * s, E.gl, 0.6);
  },
  fan({ x = 70, y = 52 }) {
    M.sword({ x: x - 16, y: y + 4, a: -60, l: 60, glow: 0, alpha: 0.3 });
    M.sword({ x: x + 16, y: y + 4, a: -30, l: 60, glow: 0, alpha: 0.3 });
    M.sword({ x, y, a: -45, l: 70 });
  },
  formation({ x = 70, y = 52 }) {
    ring(x, y, 30, 1.6, { span: 360, a: 0.6 });
    ring(x, y, 22, 0.8, { span: 360, a: 0.35 });
    const cols = ['59,125,85', '230,226,214', '194,60,36', '40,40,48'];
    for (let i = 0; i < 4; i++) {
      const t = i * 90 - 90;
      M.sword({ x: pol([x, y], t, 30)[0], y: pol([x, y], t, 30)[1], a: t + 180, l: 26, glow: 0 });
      const q = pol([x, y], t + 45, 30);
      disc(q[0], q[1], 3.2, `rgb(${cols[i]})`);
      ring(q[0], q[1], 3.4, 0.6, { span: 360, a: 0.8, dry: 0 });
    }
    glow(x, y, 12, E.gl, 0.5);
  },
  // 掌：一只张开的手掌（掌印），周身真气
  palm({ x = 70, y = 54, s = 1 }) {
    glow(x, y, 46 * s, E.gl, 0.55);
    for (let i = 1; i <= 3; i++) ring(x, y, (20 + i * 9) * s, 1.3, { span: 300, a: 0.5 - i * 0.12, color: E.d });
    const P = (dx, dy) => [x + dx * s, y + dy * s];
    const ink = `rgba(${INK},.9)`;
    fillPts(A.spline([P(-12, -8), P(-13, 6), P(-9, 17), P(0, 20), P(9, 17), P(13, 6), P(12, -8), P(0, -10), P(-12, -8)], 5), ink);
    const fingers = [[-9, -6, -101, 17], [-3, -8, -93, 20], [3, -8, -87, 18.5], [9, -6, -79, 14.5]];
    for (const [dx, dy, ang, len] of fingers) {
      const b = P(dx, dy);
      B([b, pol(b, ang, len * s)], [5.6 * s, 4.8 * s], { a: 0.9, taper: [0, 0.14], min: 0.75 });
    }
    B([P(-11, 8), P(-18, -1), P(-23, -9)], [6 * s, 5 * s, 4.4 * s], { a: 0.9, taper: [0, 0.2], min: 0.7 });
    // 掌纹（亮线）
    for (const ln of [[P(-10, 2), P(0, 0), P(10, 4)], [P(-9, 8), P(-2, 10), P(6, 14)], [P(-6, 16), P(-4, 6), P(2, -4)]]) B(ln, [0, 0.9 * s, 0], { color: E.gl, a: 0.85, taper: [0.3, 0.3] });
    for (let i = 0; i < 10; i++) {
      const t = rr(0, 360);
      B([pol([x, y], t, 34 * s), pol([x, y], t + rr(-8, 8), rr(40, 48) * s)], [1.6, 0], { color: E.d, a: 0.6, taper: [0.2, 0.6] });
    }
  },
  // 火：层层火舌（深红→橙→黄），墨线勾边。c=1 青火，dark=1 业火
  flame({ x = 70, y = 86, s = 1, n = 5, c = 0, dark = 0 }) {
    const cols = dark ? ['130,30,120', '210,50,90', '255,180,150'] : c === 1 ? ['30,120,130', '80,200,200', '220,255,250'] : ['196,48,24', '238,128,44', '255,214,110'];
    glow(x, y - 14 * s, 30 * s, dark ? '200,50,120' : c === 1 ? '90,220,220' : '255,140,60', 0.4);
    for (let L = 0; L < 3; L++) {
      const k = 1 - L * 0.3;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 6 * s * k;
        const h = rr(22, 34) * s * k * (1 - Math.abs(i - (n - 1) / 2) * 0.12);
        const bx = x + off;
        const pts = [[bx, y], [bx + rr(-3, 3) * s, y - h * 0.4], [bx + rr(-6, 6) * s, y - h * 0.78], [bx + rr(-5, 5) * s, y - h]];
        WS(pts, [8 * s * k, 7 * s * k, 3.5 * s * k, 0], cols[L], 0.8, { taper: [0.05, 0.6], min: 0.05 });
        if (L === 0 && i % 2 === 0) B(pts.map((p) => [p[0] - 2.5 * s, p[1]]), [0, 1.2, 0.8, 0], { a: dark ? 0.9 : 0.6, taper: [0.2, 0.5] });
      }
    }
  },
  firesea({ y = 92, s = 1 }) {
    for (let i = 0; i < 4; i++) {
      const yy = y - rr(44, 66) * s,
        x0 = rr(-20, W - 50);
      WS([[x0, yy], [x0 + 30, yy - rr(2, 5)], [x0 + 64, yy + rr(-2, 2)]], [3, 7, 3], '80,70,64', 0.22, { taper: [0.4, 0.4] });
    }
    glow(W / 2, y + 4, W * 0.6, '255,120,50', 0.35);
    for (let i = 0; i < 7; i++) M.flame({ x: 4 + (i * (W - 8)) / 6 + rr(-3, 3), y: y + rr(-3, 3), s: s * rr(0.75, 1.05), n: 4 });
  },
  burst({ x = 70, y = 52, s = 1 }) {
    glow(x, y, 40 * s, '255,170,80', 0.65);
    glow(x, y, 16 * s, '255,240,200', 0.9);
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * 360 + rr(-8, 8);
      const r0 = rr(6, 10) * s,
        r1 = rr(26, 42) * s;
      B([pol([x, y], t, r0), pol([x, y], t + rr(-4, 4), (r0 + r1) / 2), pol([x, y], t, r1)], [0, 3.2 * s, 0], { a: i % 2 ? 0.85 : 0.5, color: i % 3 ? INK : '194,60,36', taper: [0.2, 0.6], dry: 0.4 });
    }
    for (let i = 0; i < 14; i++) disc(...pol([x, y], rr(0, 360), rr(30, 46) * s), rr(0.6, 1.6) * s, `rgba(${INK},.8)`);
  },
  ember() {
    for (let i = 0; i < 26; i++) {
      const x = rr(8, W - 8),
        y = rr(20, 96);
      glow(x, y, rr(2, 5), '255,130,50', 0.7);
      disc(x, y, rr(0.4, 1), '#ffd9a0');
    }
    for (let i = 0; i < 5; i++) WS([[rr(10, W - 10), rr(60, 96)], [rr(10, W - 10), rr(60, 96)]], [rr(4, 8), 2], INK, 0.55);
  },
  // 石：泼墨的巨石，皴笔、苔点
  rock({ x = 70, y = 84, s = 1, c = '' }) {
    const pts = blobPts(x, y - 16 * s, 26 * s, 18 * s, 0.14, 10, 0.95);
    const col = c ? rgb(c) : '120,112,100';
    fillPts(pts, `rgba(${col},.55)`);
    const lg = g.createLinearGradient((x - 26 * s) * K, 0, (x + 26 * s) * K, 0);
    lg.addColorStop(0, 'rgba(28,26,23,.55)');
    lg.addColorStop(0.6, 'rgba(28,26,23,.1)');
    lg.addColorStop(1, 'rgba(28,26,23,.35)');
    fillPts(pts, lg);
    const top = pts.filter((p) => p[1] < y - 14 * s);
    if (top.length > 2) B(top.sort((p, q) => p[0] - q[0]), [1.5, 3.2 * s, 2.2 * s, 1], { a: 0.9, dry: 0.5, taper: [0.1, 0.2] });
    for (let i = 0; i < 7; i++) {
      const p = [x + rr(-18, 8) * s, y - rr(4, 28) * s];
      B([p, [p[0] + rr(3, 6) * s, p[1] + rr(4, 8) * s]], [1.6 * s, 0], { a: 0.7, taper: [0.1, 0.7] });
    }
    for (let i = 0; i < 6; i++) disc(x + rr(-18, 18) * s, y - rr(24, 32) * s, rr(0.8, 1.6) * s, `rgba(${i % 2 ? '60,90,50' : INK},.85)`);
    B([[x - 30 * s, y], [x + 30 * s, y]], 1.2, { a: 0.5, taper: [0.3, 0.3] });
  },
  boulders({ n = 5 }) {
    for (let i = 0; i < n; i++) {
      const x = rr(15, W - 15),
        y = rr(18, 60),
        r = rr(3, 7);
      fillPts(blobPts(x, y, r, r * 0.8, 0.25, 8), `rgba(${INK},.75)`);
      B([[x + r, y - r], [x + r + rr(4, 10), y - r - rr(4, 10)]], [0, 0.8, 0], { a: 0.4 });
    }
  },
  // 山：一座主峰，上浓下淡，山脚起雾
  peak({ x = 70, y = 96, s = 1, snow = 0 }) {
    const h = 66 * s;
    const pts = [[x - 40 * s, y]];
    const L = 7;
    for (let i = 1; i < L; i++) pts.push([x - 40 * s + (i / L) * 40 * s, y - h * (i / L) * rr(0.85, 1.05)]);
    pts.push([x + rr(-2, 2), y - h]);
    for (let i = 1; i < L; i++) pts.push([x + (i / L) * 44 * s, y - h * (1 - i / L) * rr(0.85, 1.05)]);
    pts.push([x + 44 * s, y]);
    const lg = g.createLinearGradient(0, (y - h) * K, 0, y * K);
    lg.addColorStop(0, `rgba(${INK},.82)`);
    lg.addColorStop(0.55, `rgba(${INK},.35)`);
    lg.addColorStop(1, `rgba(${INK},.05)`);
    fillPts(pts, lg);
    B(pts.slice(0, L + 1), [0.6, 1.4, 2.6], { a: 0.85, dry: 0.5, taper: [0.2, 0.05] });
    B(pts.slice(L, L * 2 + 1), [2.4, 1.6, 0.6], { a: 0.75, dry: 0.5, taper: [0.05, 0.3] });
    for (let i = 0; i < 6; i++) {
      const p = [x + rr(-14, 14) * s, y - h * rr(0.3, 0.8)];
      B([p, [p[0] - rr(2, 5) * s, p[1] + rr(5, 10) * s]], [1.2 * s, 0], { a: 0.55, taper: [0.1, 0.7] });
    }
    if (snow) fillPts([[x - 9 * s, y - h * 0.82], [x, y - h], [x + 10 * s, y - h * 0.8], [x + 4 * s, y - h * 0.86], [x - 2, y - h * 0.78]], 'rgba(250,250,250,.9)');
    WS([[x - 46 * s, y - 6], [x, y - 10], [x + 48 * s, y - 6]], 14 * s, '238,229,207', 0.8);
  },
  wall() {
    for (let r = 0; r < 4; r++) {
      const y = 86 - r * 13;
      WS([[22 + r * 2, y], [W - 22 - r * 2, y]], 11.5, '166,107,42', 0.7 - r * 0.05, { taper: [0.02, 0.02], min: 1 });
      B([[22 + r * 2, y - 5.2], [W - 22 - r * 2, y - 5.2]], 1.2, { a: 0.7, dry: 0.5 });
      for (let i = 0; i < 5; i++) {
        const xx = 28 + r * 4 + i * 20 + rr(-2, 2);
        B([[xx, y - 5], [xx + 0.4, y + 5]], 0.8, { a: 0.5 });
      }
    }
    B([[18, 92], [W - 18, 92]], 2, { a: 0.8, dry: 0.4 });
  },
  crack({ y = 82 }) {
    WS([[-4, y + 4], [W / 2, y], [W + 4, y + 4]], 28, '150,110,70', 0.6);
    glow(W / 2, y, 30, E.gl, 0.55);
    const zig = (x0, y0, n, dir, w0) => {
      const T = [],
        Bt = [];
      let p = [x0, y0];
      for (let i = 0; i <= n; i++) {
        const w = w0 * Math.sin(((i + 0.5) / (n + 1)) * Math.PI);
        T.push([p[0], p[1] - w]);
        Bt.push([p[0], p[1] + w]);
        p = [p[0] + dir * rr(6, 11), p[1] + rr(-5, 5)];
      }
      fillPts([...T, ...Bt.reverse()], `rgba(${INK},.95)`);
      return T;
    };
    const main = zig(16, y - 2, 12, 1, 3.4);
    for (let i = 2; i < main.length - 2; i += 3) zig(main[i][0], main[i][1] + 2, 3, i % 2 ? 1 : -1, 1.2);
    M.boulders({ n: 5 });
  },
  shield({ x = 70, y = 50, r = 28, c = '' }) {
    const col = c ? rgb(c) : E.c;
    const gr = g.createRadialGradient((x - r * 0.3) * K, (y - r * 0.3) * K, 0, x * K, y * K, r * K);
    gr.addColorStop(0, `rgba(${col},.55)`);
    gr.addColorStop(1, `rgba(${col},.9)`);
    disc(x, y, r, gr);
    ring(x, y, r - 1, 3.4, { span: 360, a: 0.9 });
    ring(x, y, r * 0.66, 1, { span: 360, a: 0.45, dry: 0 });
    for (let i = 0; i < 8; i++) disc(...pol([x, y], i * 45 + 22, r * 0.84), 1.3, 'rgba(240,220,170,.95)');
    disc(x, y, r * 0.26, 'rgba(60,44,24,.92)');
    disc(x - r * 0.07, y - r * 0.08, r * 0.1, 'rgba(255,235,190,.8)');
  },
  armor({ x = 70, y = 52, s = 1, c = '7a8088' }) {
    const col = rgb(c);
    glow(x, y, 46 * s, col, 0.4);
    const P = (dx, dy) => [x + dx * s, y + dy * s];
    const grad = (x0, x1) => {
      const lg = g.createLinearGradient(x0 * K, 0, x1 * K, 0);
      lg.addColorStop(0, `rgba(${col},.98)`);
      lg.addColorStop(0.5, `rgba(${col},.82)`);
      lg.addColorStop(1, 'rgba(40,36,32,.92)');
      return lg;
    };
    const torso = A.spline([P(-15, -26), P(-19, -10), P(-15, 10), P(15, 10), P(19, -10), P(15, -26)], 5);
    fillPts(torso, grad(x - 20 * s, x + 20 * s));
    for (const sg of [-1, 1]) fillPts([P(sg * 1, 10), P(sg * 16, 10), P(sg * 20, 30), P(sg * 3, 32)], grad(x - 20 * s, x + 20 * s));
    // 甲片：一排排横线，错落的竖短线
    for (let r = 0; r < 9; r++) {
      const yy = -22 + r * 5.6;
      const half = yy < 10 ? 16 + (yy < -10 ? (yy + 26) * 0.2 : 3) - Math.max(0, yy) * 0.25 : 18;
      const segs = yy < 10 ? [[-half, half]] : [[-18 - (yy - 10) * 0.2, -2], [2, 18 + (yy - 10) * 0.2]];
      for (const [x0, x1] of segs) {
        B([P(x0, yy), P(x1, yy)], 0.7 * s, { a: 0.6, taper: [0.05, 0.05] });
        for (let xx = x0 + (r % 2) * 2.5 + 2; xx < x1 - 1; xx += 5) B([P(xx, yy), P(xx, yy + 5)], 0.4 * s, { a: 0.4 });
      }
    }
    // 披膊
    for (const sg of [-1, 1]) {
      const pts = blobPts(x + sg * 20 * s, y - 20 * s, 9 * s, 7 * s, 0.05, 10, 0.4);
      fillPts(pts, `rgba(${col},.95)`);
      B([P(sg * 12, -24), P(sg * 21, -27), P(sg * 28, -19)], [1.4 * s, 2 * s, 1 * s], { a: 0.85, dry: 0.3 });
      for (let k = 1; k <= 2; k++) B([P(sg * 13, -21 + k * 3), P(sg * 21, -24 + k * 3), P(sg * 27, -17 + k * 3)], 0.5 * s, { a: 0.55 });
    }
    // 护心镜
    for (const sg of [-1, 1]) {
      const m = P(sg * 7, -12);
      const gr = g.createRadialGradient((m[0] - 1.5 * s) * K, (m[1] - 1.5 * s) * K, 0, m[0] * K, m[1] * K, 5 * s * K);
      gr.addColorStop(0, 'rgba(255,250,230,1)');
      gr.addColorStop(1, `rgba(${col},1)`);
      disc(m[0], m[1], 5 * s, gr);
      ring(m[0], m[1], 5 * s, 0.9 * s, { span: 360, a: 0.85, dry: 0 });
    }
    B([P(-6, -27), P(0, -21), P(6, -27)], 1.4 * s, { a: 0.85 });
    B([P(-17, 9), P(0, 11), P(17, 9)], 3.2 * s, { color: '128,52,30', a: 0.95, taper: [0.05, 0.05], min: 0.8 });
    disc(x, y + 10.5 * s, 2.4 * s, 'rgba(214,170,70,.98)');
    B(torso.slice(0, Math.floor(torso.length / 2)), [1.2, 2.2, 1.4], { a: 0.8, dry: 0.4 });
  },
  // 浪：卷起的大浪，浪头如爪
  wave({ x = 58, y = 46, s = 1 }) {
    const P = (dx, dy) => [x + dx * s, y + dy * s];
    WS([[-6, y + 44 * s], [W / 2, y + 40 * s], [W + 6, y + 44 * s]], 26 * s, '70,110,150', 0.4);
    const outer = [P(96, 62), P(62, 32), P(36, 8), P(12, -12), P(-8, -23), P(-26, -20), P(-35, -8), P(-32, 4), P(-23, 7), P(-18, 1)];
    const inner = [P(-18, 1), P(-12, -6), P(-4, -3), P(-1, 10), P(-9, 28), P(-23, 44), P(-42, 62)];
    const poly = [...A.spline(outer, 6), ...A.spline(inner, 6), [-10, 112], [W + 10, 112]];
    const lg = g.createLinearGradient(0, (y - 24 * s) * K, 0, (y + 60 * s) * K);
    lg.addColorStop(0, 'rgba(30,64,104,.96)');
    lg.addColorStop(0.6, 'rgba(70,120,160,.85)');
    lg.addColorStop(1, 'rgba(120,160,190,.7)');
    fillPts(poly, lg);
    for (let i = 1; i <= 4; i++) {
      const k = i * 5.5 * s;
      B(outer.slice(0, 6).map(([px, py]) => [px + k * 0.5, py + k]), [0, 1.3, 1.3, 0.7, 0], { color: '16,36,64', a: 0.5, taper: [0.2, 0.3] });
      B(outer.slice(0, 5).map(([px, py]) => [px + k * 0.5 + 2, py + k + 1.5]), [0, 0.8, 0], { color: '200,225,240', a: 0.4, taper: [0.3, 0.3] });
    }
    B(outer, [1.6, 2.6, 3.2, 3.4, 3.2, 2.8, 2.4, 1.8, 1.1, 0.4], { a: 0.92, dry: 0.35, taper: [0.05, 0.2] });
    B(inner, [0.5, 1.4, 1.6, 1.4, 1, 0.4], { a: 0.75, taper: [0.1, 0.4] });
    // 浪头的爪形浪花
    const crest = A.spline(outer.slice(2, 9), 4);
    for (let i = 1; i < crest.length - 1; i += 2) {
      const p = crest[i],
        q = crest[i + 1];
      const dx = q[0] - p[0],
        dy = q[1] - p[1],
        d = Math.hypot(dx, dy) || 1;
      const out = [-dy / d, dx / d];
      const tip = [p[0] + out[0] * 6 * s + (dx / d) * 3 * s, p[1] + out[1] * 6 * s + (dy / d) * 3 * s];
      B([p, [p[0] + out[0] * 4 * s, p[1] + out[1] * 4 * s], tip], [2 * s, 1.4 * s, 0], { color: '252,250,244', a: 0.97, taper: [0, 0.6] });
    }
    for (let i = 0; i < 16; i++) disc(...pol(P(-22, -12), rr(140, 330), rr(12, 22) * s), rr(0.5, 1.3) * s, 'rgba(252,250,244,.95)');
  },
  // 冰：冰棱与雪花
  ice({ n = 5, y = 92, s = 1, down = 0 }) {
    for (let i = 0; i < n; i++) {
      const x = W / 2 + (i - (n - 1) / 2) * 15 * s + rr(-3, 3);
      const h = rr(30, 52) * s * (1 - Math.abs(i - (n - 1) / 2) * 0.12),
        w = rr(5, 8) * s;
      const tipY = down ? y + h : y - h;
      const pts = [[x - w, y], [x + rr(-2, 2), tipY], [x + w, y]];
      const lg = g.createLinearGradient(x * K, y * K, x * K, tipY * K);
      lg.addColorStop(0, 'rgba(150,190,225,.9)');
      lg.addColorStop(1, 'rgba(230,245,255,.95)');
      fillPts(pts, lg);
      B([pts[0], pts[1]], [1.4, 0.2], { color: '40,70,110', a: 0.85, taper: [0, 0.3] });
      B([lerp(pts[2], pts[1], 0.1), lerp(pts[2], pts[1], 0.9)], [1, 0], { color: '255,255,255', a: 0.9 });
      B([pts[1], pts[2]], [0.2, 0.9], { color: '40,70,110', a: 0.6 });
    }
    M.snow({ n: 14 });
  },
  snow({ n = 30 }) {
    for (let i = 0; i < n; i++) disc(rr(2, W - 2), rr(2, 98), rr(0.5, 1.4), 'rgba(255,255,255,.92)');
  },
  drops({ n = 5, needle = 1 }) {
    for (let i = 0; i < n; i++) {
      const x = rr(20, W - 20),
        y = rr(22, 80),
        r = rr(3, 6);
      fillPts([[x, y - r * 2.2], [x + r, y], [x + r * 0.7, y + r * 0.7], [x, y + r], [x - r * 0.7, y + r * 0.7], [x - r, y]], 'rgba(120,170,210,.75)');
      disc(x - r * 0.3, y, r * 0.25, 'rgba(255,255,255,.9)');
      B([[x - r, y], [x, y - r * 2.2]], 0.6, { color: '30,60,100', a: 0.7 });
    }
    if (needle) {
      glow(70, 50, 22, E.gl, 0.4);
      B([[30, 76], [112, 26]], [2.2, 1.4, 0], { color: '210,235,250', a: 1, taper: [0.1, 0.2] });
      B([[30, 76], [112, 26]], [0.6, 0], { a: 0.8 });
    }
  },
  bigdrop({ x = 70, y = 40 }) {
    glow(x, y, 26, E.gl, 0.35);
    const r = 10;
    fillPts(A.spline([[x, y - r * 2.4], [x + r * 0.9, y - r * 0.3], [x + r, y + r * 0.4], [x, y + r * 1.1], [x - r, y + r * 0.4], [x - r * 0.9, y - r * 0.3], [x, y - r * 2.4]], 6), 'rgba(110,165,210,.8)');
    disc(x - 3.5, y - 1, 2.4, 'rgba(255,255,255,.85)');
    for (let i = 1; i <= 3; i++) ring(x, 84, 10 * i, 0.9, { span: 360, a: 0.5 - i * 0.1, dry: 0 });
  },
  cloud({ x = 70, y = 50, s = 1 }) {
    const curls = [[-14, 2, 7], [0, -4, 9], [15, 1, 7]];
    WS([[x - 26 * s, y + 6 * s], [x, y + 2 * s], [x + 26 * s, y + 6 * s]], 12 * s, '250,246,236', 0.9);
    for (const [dx, dy, r] of curls) {
      const c = [x + dx * s, y + dy * s];
      const pts = [];
      for (let k = 0; k <= 10; k++) pts.push(pol(c, 180 + k * 33, r * s * (1 - k * 0.07)));
      fillPts(blobPts(c[0], c[1], r * s, r * s * 0.85, 0.04, 10), 'rgba(250,246,236,.95)');
      B(pts, [1.6 * s, 1.4 * s, 0.6 * s], { color: E.d, a: 0.85, taper: [0.1, 0.5] });
    }
    B([[x - 26 * s, y + 8 * s], [x - 40 * s, y + 10 * s], [x - 52 * s, y + 6 * s]], [1.4 * s, 1 * s, 0], { color: E.d, a: 0.7, taper: [0, 0.5] });
    B([[x - 22 * s, y + 8 * s], [x + 24 * s, y + 8 * s]], 1.1 * s, { color: E.d, a: 0.7, taper: [0.2, 0.2] });
  },
  stream() {
    for (let i = 0; i < 8; i++) {
      const y0 = 30 + i * 8;
      B([[-6, y0 + rr(-3, 3)], [W * 0.3, y0 + 10 + rr(-4, 4)], [W * 0.65, y0 - 4 + rr(-4, 4)], [W + 6, y0 + 8]], [0, rr(1, 2.2), rr(1, 2.2), 0], { color: i % 3 ? '50,90,130' : INK, a: rr(0.35, 0.7), taper: [0.2, 0.2], dry: 0.3 });
    }
    for (let i = 0; i < 4; i++) fillPts(blobPts(rr(15, W - 15), rr(40, 90), rr(3, 6), rr(2, 3.5), 0.2, 8), `rgba(${INK},.7)`);
  },
  moon({ x = 70, y = 34, r = 12, ref = 0 }) {
    glow(x, y, r * 3, '255,250,225', 0.5);
    disc(x, y, r, 'rgba(250,246,228,.97)');
    glow(x + r * 0.3, y + r * 0.2, r * 0.8, '200,190,160', 0.3);
    if (ref) for (let i = 0; i < 6; i++) B([[x - r + rr(-3, 3), 70 + i * 4], [x + r + rr(-3, 3), 70 + i * 4]], [0, 1.2, 0], { color: '255,250,230', a: 0.8 - i * 0.1 });
  },
  sun({ x = 96, y = 36, r = 12, c = 'c23c24' }) {
    glow(x, y, r * 2.6, '240,120,80', 0.35);
    disc(x, y, r, `rgba(${rgb(c)},.92)`);
  },
  rainbow() {
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push(pol([70, 120], 200 + k * 17.5, 82));
    WS(pts, [0, 9, 10, 9, 0], '255,255,250', 0.95, { taper: [0.2, 0.2], min: 0 });
    B(pts, [0, 1, 1.2, 1, 0], { a: 0.5, taper: [0.2, 0.2] });
    B(pts.map((p) => pol(p, 250, -6)), [0, 0.8, 0.8, 0.8, 0], { a: 0.35, taper: [0.2, 0.2] });
  },
  boat({ x = 70, y = 64, s = 1 }) {
    B([[x - 18 * s, y - 2], [x - 6 * s, y + 3 * s], [x + 10 * s, y + 3 * s], [x + 20 * s, y - 3]], [0.6, 3.4 * s, 3.4 * s, 0.6], { a: 0.95, taper: [0.1, 0.1], min: 0.3 });
    // 蓑笠翁
    WS([[x + 1 * s, y - 1], [x - 1 * s, y - 9 * s]], [9 * s, 6 * s], '90,80,60', 0.85);
    B([[x - 4 * s, y - 2], [x - 1 * s, y - 9 * s]], [3 * s, 1], { a: 0.8, dry: 0.5 });
    fillPts([[x - 8 * s, y - 10 * s], [x, y - 15 * s], [x + 7 * s, y - 10 * s]], `rgba(${INK},.9)`);
    B([[x + 2 * s, y - 7 * s], [x + 30 * s, y - 28 * s]], [0.9, 0.3], { a: 0.9 });
    B([[x + 30 * s, y - 28 * s], [x + 32 * s, y - 10 * s], [x + 31 * s, y + 2]], 0.25, { a: 0.6 });
    for (let i = 0; i < 3; i++) B([[x - 24 * s - i * 6, y + 6 + i * 3], [x + 26 * s + i * 6, y + 6 + i * 3]], [0, 0.9, 0], { color: '60,80,100', a: 0.5 });
  },
  // 藤：卷曲的藤蔓与心形叶
  vine({ n = 3, s = 1 }) {
    for (let k = 0; k < n; k++) {
      const pts = [];
      let p = [rr(-5, 20), rr(60, 100)];
      for (let i = 0; i < 6; i++) {
        pts.push(p);
        p = [p[0] + rr(18, 28), p[1] + rr(-22, 12)];
      }
      B(pts, [2.4 * s, 2, 1.6, 1.2, 0.6], { color: '50,80,40', a: 0.9, taper: [0, 0.3], dry: 0.2 });
      const P = A.spline(pts, 6);
      for (let i = 4; i < P.length - 2; i += 5) {
        const q = P[i];
        const ang = rr(0, 360);
        const tip = pol(q, ang, rr(7, 10) * s);
        WS([q, lerp(q, tip, 0.5), tip], [0, 5 * s, 0], '90,150,80', 0.85, { taper: [0.3, 0.5], min: 0 });
        B([q, tip], 0.5, { color: '40,70,30', a: 0.8 });
      }
      const end = pts[pts.length - 1];
      const sp = [];
      for (let i = 0; i <= 12; i++) sp.push(pol(end, i * 40, 6 - i * 0.45));
      B(sp, 0.7, { color: '50,80,40', a: 0.85, taper: [0, 0.5] });
    }
  },
  whip() {
    const pts = [[8, 98], [26, 76], [36, 50], [58, 28], [90, 26], [110, 42], [118, 62], [134, 60]];
    WS(pts, [7, 7, 6, 5, 4, 3, 2, 1], E.gl, 0.4);
    B(pts, [5, 4.6, 4, 3.4, 2.8, 2.2, 1.4, 0.4], { color: '56,86,38', a: 0.96, taper: [0, 0.2], dry: 0.3, dark: 1 });
    for (let k = 1; k <= 3; k++) B(pts.slice(2, 7).map(([x, y]) => [x + k * 3, y + k * 4]), [0, 0.7, 0], { color: E.d, a: 0.4 - k * 0.08, taper: [0.3, 0.3] });
    const P = A.spline(pts, 6);
    for (let i = 4; i < P.length - 6; i += 4) {
      const ang = rr(0, 360);
      const tip = pol(P[i], ang, rr(8, 11));
      WS([P[i], lerp(P[i], tip, 0.5), tip], [0, 6, 0], '100,160,80', 0.9, { taper: [0.3, 0.5], min: 0 });
      B([P[i], tip], 0.6, { color: '40,70,30', a: 0.85 });
      B([P[i + 2], pol(P[i + 2], ang + 150, 3.4)], [1.4, 0], { color: '56,86,38', a: 0.9, taper: [0, 0.9] });
    }
    const tip = pts[pts.length - 1];
    for (let i = 0; i < 7; i++) B([pol(tip, i * 51, 3), pol(tip, i * 51 + rr(-10, 10), rr(7, 11))], [1.1, 0], { a: 0.8 });
    glow(tip[0], tip[1], 10, E.gl, 0.6);
  },
  // 树：苍劲的树干，k=bare 枯枝，tall 参天，birch 白桦，sun 扶桑（枝挂红日）
  tree({ x = 70, y = 96, s = 1, k = 'old', lush = 0 }) {
    const H = (k === 'tall' ? 96 : 62) * s;
    const trunk = [[x, y], [x + rr(-4, 4) * s, y - H * 0.35], [x + rr(-6, 6) * s, y - H * 0.7], [x + rr(-3, 3) * s, y - H]];
    const tw = (k === 'tall' ? 7 : 9) * s;
    if (k === 'birch') {
      B(trunk, [tw, tw * 0.8, tw * 0.6, tw * 0.3], { color: '236,232,222', a: 1, taper: [0, 0.3], min: 0.5 });
      for (let i = 0; i < 8; i++) {
        const q = lerp(trunk[0], trunk[3], i / 8 + 0.05);
        B([[q[0] - tw * 0.4, q[1]], [q[0] + tw * 0.2, q[1] - 1]], [0, 1.4, 0], { a: 0.85 });
      }
    }
    B(trunk, [tw, tw * 0.8, tw * 0.6, tw * 0.3], { a: k === 'birch' ? 0.5 : 0.92, taper: [0, 0.3], min: 0.5, dry: 0.5, dark: 1, color: k === 'birch' ? '120,120,120' : INK });
    const branches = [];
    const nb = k === 'tall' ? 4 : 5;
    for (let i = 0; i < nb; i++) {
      const b = lerp(trunk[1], trunk[3], i / nb + 0.1);
      const side = i % 2 ? 1 : -1;
      const len = rr(18, 30) * s * (k === 'tall' ? 0.6 : 1);
      const e = [b[0] + side * len, b[1] - rr(4, 14) * s];
      branches.push(e);
      B([b, [b[0] + side * len * 0.5, b[1] - rr(2, 8) * s], e], [tw * 0.4, tw * 0.25, 0.4], { a: 0.88, taper: [0, 0.4], dry: 0.4 });
      B([lerp(b, e, 0.6), pol(lerp(b, e, 0.6), side > 0 ? -50 : -130, len * 0.4)], [tw * 0.15, 0], { a: 0.8 });
    }
    branches.push(trunk[3]);
    if (k !== 'bare') {
      for (const e of branches) {
        const n = lush ? 4 : 2;
        for (let i = 0; i < n; i++) {
          const c = [e[0] + rr(-6, 6) * s, e[1] + rr(-6, 3) * s];
          fillPts(blobPts(c[0], c[1], rr(7, 11) * s, rr(5, 8) * s, 0.25, 9), `rgba(${k === 'birch' ? '160,190,90' : '70,120,70'},.6)`);
          for (let j = 0; j < 6; j++) disc(c[0] + rr(-8, 8) * s, c[1] + rr(-5, 5) * s, rr(0.6, 1.2) * s, `rgba(${INK},.75)`);
        }
      }
    }
    if (k === 'sun') for (let i = 0; i < 3; i++) M.sun({ x: branches[i][0], y: branches[i][1] - 4, r: 4.5, c: 'd8492f' });
    B([[x - 22 * s, y], [x + 22 * s, y]], 1.4, { a: 0.6, taper: [0.3, 0.3] });
  },
  forest({ n = 5 }) {
    for (let i = 0; i < n; i++) M.tree({ x: 14 + (i * (W - 28)) / (n - 1) + rr(-4, 4), y: 96 - (i % 2) * 8, s: rr(0.45, 0.7) });
  },
  roots({ x = 70, y = 52 }) {
    WS([[-4, y + 4], [W + 4, y + 4]], 4, '150,110,70', 0.6);
    WS([[-4, y + 26], [W + 4, y + 26]], 44, '170,130,90', 0.35);
    M.tree({ x, y, s: 0.55 });
    for (let i = 0; i < 9; i++) {
      const pts = [[x + rr(-2, 2), y]];
      let p = pts[0];
      for (let k = 0; k < 4; k++) {
        p = [p[0] + rr(-12, 12) + (i - 4) * 3, p[1] + rr(6, 11)];
        pts.push(p);
      }
      B(pts, [3, 2, 1.2, 0.6, 0], { a: 0.8, taper: [0, 0.4], dry: 0.3 });
    }
  },
  sprout({ x = 70, y = 82, s = 1, pot = 0 }) {
    if (pot) {
      fillPts([[x - 14 * s, y - 10 * s], [x + 14 * s, y - 10 * s], [x + 10 * s, y + 6 * s], [x - 10 * s, y + 6 * s]], 'rgba(150,90,50,.9)');
      B([[x - 15 * s, y - 10 * s], [x + 15 * s, y - 10 * s]], 2 * s, { a: 0.9 });
      y -= 10 * s;
    } else WS([[x - 24 * s, y + 2], [x, y - 3 * s], [x + 24 * s, y + 2]], [6 * s, 9 * s, 6 * s], '130,95,60', 0.7);
    glow(x, y - 16 * s, 18 * s, '160,230,150', 0.4);
    B([[x, y], [x + 1 * s, y - 10 * s], [x - 1 * s, y - 20 * s]], [1.6 * s, 1.2 * s, 0.8 * s], { color: '50,90,40', a: 0.95, taper: [0, 0.2] });
    for (const sg of [-1, 1]) {
      const b = [x - 1 * s, y - 18 * s];
      const tip = [b[0] + sg * 13 * s, b[1] - 6 * s];
      WS([b, [b[0] + sg * 6 * s, b[1] - 6 * s], tip], [0, 6 * s, 0], '110,170,90', 0.9, { taper: [0.2, 0.5], min: 0 });
      B([b, tip], 0.6, { color: '40,80,30', a: 0.8 });
    }
    fillPts(blobPts(x + 3 * s, y - 1 * s, 3.2 * s, 2.2 * s, 0.05, 8), 'rgba(120,80,40,.95)');
  },
  // 梅：铁画银钩的枝，五瓣小花
  blossom({ x = 40, y = 30, s = 1, c = 'e0788c' }) {
    const col = rgb(c);
    const pts = [[x - 20 * s, y - 14 * s], [x + 4 * s, y + 4 * s], [x + 30 * s, y + 10 * s], [x + 52 * s, y + 30 * s]];
    B(pts, [4 * s, 3.2 * s, 2.2 * s, 0.8], { a: 0.92, dry: 0.5, taper: [0, 0.3] });
    const P = A.spline(pts, 6);
    for (let i = 2; i < P.length; i += 4) {
      const q = P[i];
      const tw = pol(q, rr(-150, -30), rr(6, 12) * s);
      B([q, tw], [1.4 * s, 0], { a: 0.85 });
      M.flower(tw[0], tw[1], rr(2.8, 3.8) * s, col);
    }
  },
  flower(x, y, r, col) {
    const a0 = rr(0, 72);
    for (let k = 0; k < 5; k++) disc(...pol([x, y], a0 + k * 72, r * 0.62), r * 0.55, `rgba(${col},.9)`);
    disc(x, y, r * 0.3, 'rgba(250,220,120,.95)');
    for (let k = 0; k < 5; k++) disc(...pol([x, y], a0 + 36 + k * 72, r * 0.5), r * 0.1, `rgba(${INK},.8)`);
  },
  petals({ n = 12, c = 'e8a0b0' }) {
    const col = rgb(c);
    for (let i = 0; i < n; i++) {
      const p = [rr(10, W - 10), rr(10, 92)];
      const a = rr(0, 360);
      WS([pol(p, a, -2), pol(p, a, 2)], [0, 2.6, 0], col, 0.9, { taper: [0.4, 0.4], min: 0 });
    }
  },
  peony({ x = 70, y = 50, s = 1, c = 'c8304a' }) {
    const col = rgb(c);
    glow(x, y, 28 * s, col, 0.25);
    for (let L = 3; L >= 0; L--) {
      const n = 5 + L;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 360 + L * 17;
        const c0 = pol([x, y], a, (4 + L * 4.2) * s);
        WS([[x, y], c0, pol([x, y], a, (7 + L * 4.6) * s)], [0, (5 + L * 1.2) * s, 0], col, 0.55 + (3 - L) * 0.12, { taper: [0.3, 0.3], min: 0 });
      }
    }
    disc(x, y, 3 * s, 'rgba(250,210,90,.95)');
    for (let i = 0; i < 3; i++) {
      const b = pol([x, y], 60 + i * 50, 20 * s);
      WS([b, pol(b, 60 + i * 50, 14 * s)], [0, 7 * s, 0], '70,120,60', 0.85, { taper: [0.3, 0.5], min: 0 });
    }
  },
  lily() {
    for (let f = 0; f < 3; f++) {
      const x = 34 + f * 36,
        y = 46 + (f % 2) * 10;
      B([[x, 100], [x + rr(-4, 4), y + 20], [x, y]], 1.2, { color: '60,90,50', a: 0.9 });
      for (let k = 0; k < 7; k++) {
        const a = -90 + (k - 3) * 30;
        const tip = pol([x, y], a, 14);
        B([[x, y], pol([x, y], a - 10, 8), tip, pol(tip, a + 90, 3)], [1.4, 1.6, 0.8, 0], { color: '214,40,40', a: 0.95, taper: [0.1, 0.3] });
        B([[x, y], pol([x, y], a + 6, 20)], 0.4, { color: '255,90,80', a: 0.9 });
      }
      glow(x, y, 16, '255,60,60', 0.35);
    }
  },
  lotus({ x = 70, y = 58, s = 1 }) {
    fillPts(blobPts(x - 26 * s, y + 18 * s, 26 * s, 7 * s, 0.08, 12), 'rgba(70,120,70,.8)');
    B([[x - 50 * s, y + 17 * s], [x - 4 * s, y + 18 * s]], 1.1, { color: '30,60,30', a: 0.7 });
    fillPts(blobPts(x + 34 * s, y + 24 * s, 16 * s, 4.5 * s, 0.08, 10), 'rgba(80,130,80,.7)');
    B([[x, y + 40 * s], [x + 1 * s, y + 14 * s], [x, y]], 1.6 * s, { color: '50,90,40', a: 0.9 });
    glow(x, y - 10 * s, 26 * s, '255,220,230', 0.5);
    const petals = [[-125, 18], [-55, 18], [-150, 15], [-30, 15], [-105, 22], [-75, 22], [-90, 24]];
    for (const [a, l] of petals) {
      const tip = pol([x, y], a, l * s);
      WS([[x, y], pol([x, y], a, l * s * 0.5), tip], [4 * s, 9.5 * s, 0], '238,168,186', 0.9, { taper: [0.1, 0.45], min: 0 });
      B([pol([x, y], a, l * s * 0.55), tip], [0, 1.4 * s], { color: '200,60,90', a: 0.85, taper: [0.2, 0] });
      B([[x, y], pol([x, y], a, l * s * 0.85)], [0.5 * s, 0], { color: '200,90,120', a: 0.5 });
    }
    disc(x, y - 3 * s, 3 * s, 'rgba(240,200,80,.95)');
  },
  zhi({ x = 70, y = 58, s = 1 }) {
    B([[x + 4 * s, y + 34 * s], [x - 2 * s, y + 18 * s], [x, y + 2 * s]], [3 * s, 2.4 * s, 2 * s], { color: '90,50,30', a: 0.95, taper: [0, 0] });
    for (let L = 0; L < 4; L++) {
      const pts = [];
      for (let k = 0; k <= 8; k++) pts.push(pol([x, y + 4 * s], 190 + k * 20, (26 - L * 6) * s));
      B(pts, [0, 5 * s, 6 * s, 5 * s, 0], { color: L % 2 ? '160,70,40' : '120,40,24', a: 0.9, taper: [0.2, 0.2], min: 0.3 });
    }
    B([pol([x, y], 220, 16 * s), pol([x, y], 300, 14 * s)], [0, 1.6 * s, 0], { color: '255,230,200', a: 0.7 });
    glow(x, y, 30 * s, '255,210,140', 0.3);
    M.cloud({ x: x + 34 * s, y: y + 26 * s, s: 0.5 });
  },
  thorns() {
    for (let k = 0; k < 4; k++) {
      const pts = [[rr(-10, 20), rr(30, 100)], [rr(40, 60), rr(20, 80)], [rr(80, 100), rr(20, 80)], [W + rr(0, 10), rr(20, 100)]];
      B(pts, [2.4, 2, 1.6, 1], { color: '60,50,30', a: 0.92, taper: [0, 0.2], dry: 0.3 });
      const P = A.spline(pts, 8);
      for (let i = 2; i < P.length - 1; i += 3) {
        const q = P[i],
          n = P[i + 1];
        const ang = (Math.atan2(n[1] - q[1], n[0] - q[0]) * 180) / Math.PI + (i % 2 ? 70 : -70);
        B([q, pol(q, ang, 3.4)], [1.4, 0], { color: '60,50,30', a: 0.9, taper: [0, 0.9] });
      }
    }
    for (let i = 0; i < 6; i++) disc(rr(20, W - 20), rr(25, 85), 1.6, 'rgba(160,30,40,.9)');
  },
  leaves({ n = 10 }) {
    const cols = ['214,140,40', '190,80,40', '150,160,60', '230,180,60'];
    for (let i = 0; i < n; i++) {
      const p = [rr(10, W - 10), rr(10, 90)],
        a = rr(0, 360),
        L = rr(6, 9);
      const tip = pol(p, a, L);
      WS([p, lerp(p, tip, 0.5), tip], [0, 4.6, 0], cols[i % 4], 0.9, { taper: [0.3, 0.4], min: 0 });
      B([p, tip], 0.5, { a: 0.7 });
      B([pol(p, a + 180, 3), p], 0.5, { a: 0.7 });
    }
    for (let i = 0; i < 3; i++) B([[rr(10, 60), rr(20, 60)], [rr(60, 100), rr(40, 80)], [rr(100, 130), rr(60, 90)]], [0, 0.6, 0], { a: 0.25 });
  },
  rain({ n = 34, a = 105 }) {
    for (let i = 0; i < n; i++) {
      const p = [rr(-10, W + 10), rr(-5, 95)];
      B([p, pol(p, a, rr(6, 12))], 0.5, { color: '70,100,130', a: rr(0.35, 0.7) });
    }
  },
  wind() {
    for (let i = 0; i < 5; i++) {
      const y = 22 + i * 14 + rr(-3, 3),
        x0 = rr(-10, 30);
      const pts = [[x0, y], [x0 + 30, y - 6], [x0 + 60, y + 4], [x0 + 90, y - 2]];
      B(pts, [0, 1.6, 1.2, 0.3], { color: E.d, a: 0.6, taper: [0.3, 0.2] });
      const e = pts[3];
      const sp = [];
      for (let k = 0; k <= 10; k++) sp.push(pol([e[0], e[1] - 4], 90 - k * 36, 4 - k * 0.3));
      B(sp, 0.9, { color: E.d, a: 0.6, taper: [0, 0.5] });
    }
    M.petals({ n: 6, c: 'a8c870' });
  },
  // 鼎：三足青铜鼎；fire 炉火，lid 封盖，smoke 青烟
  ding({ x = 70, y = 80, s = 1, fire = 1, lid = 0, smoke = 1 }) {
    if (fire) M.flame({ x, y: y + 6 * s, s: 0.55 * s * fire, n: 5 });
    for (const sx of [-12, 0, 12]) B([[x + sx * s, y - 6 * s], [x + sx * 1.15 * s, y + 6 * s]], [3 * s, 1.6 * s], { color: '70,52,30', a: 0.95, taper: [0, 0.2] });
    for (const sg of [-1, 1]) B([[x + sg * 12 * s, y - 24 * s], [x + sg * 15 * s, y - 32 * s], [x + sg * 9 * s, y - 32 * s]], 2 * s, { color: '90,66,36', a: 0.95, taper: [0, 0] });
    const lg = g.createLinearGradient((x - 18 * s) * K, 0, (x + 18 * s) * K, 0);
    lg.addColorStop(0, 'rgba(110,80,40,.98)');
    lg.addColorStop(0.4, 'rgba(176,134,64,.98)');
    lg.addColorStop(1, 'rgba(80,56,28,.98)');
    fillPts(A.spline([[x - 18 * s, y - 24 * s], [x - 17 * s, y - 12 * s], [x - 10 * s, y - 3 * s], [x, y - 1 * s], [x + 10 * s, y - 3 * s], [x + 17 * s, y - 12 * s], [x + 18 * s, y - 24 * s]], 5), lg);
    B([[x - 19 * s, y - 24 * s], [x + 19 * s, y - 24 * s]], 3 * s, { color: '70,52,30', a: 0.98, taper: [0, 0] });
    for (let i = 0; i < 3; i++) {
      const yy = y - 18 * s + i * 4 * s;
      B([[x - 13 * s, yy], [x - 6 * s, yy - 1.5 * s], [x, yy], [x + 6 * s, yy - 1.5 * s], [x + 13 * s, yy]], 0.7 * s, { color: '230,200,130', a: 0.55 });
    }
    B([[x - 18 * s, y - 22 * s], [x - 16 * s, y - 10 * s], [x - 8 * s, y - 3 * s]], [2 * s, 1.4 * s, 0.4], { a: 0.75 });
    if (lid) {
      fillPts(A.spline([[x - 18 * s, y - 25 * s], [x - 10 * s, y - 32 * s], [x, y - 34 * s], [x + 10 * s, y - 32 * s], [x + 18 * s, y - 25 * s]], 5), 'rgba(100,74,40,.98)');
      disc(x, y - 35 * s, 2.4 * s, 'rgba(70,52,30,.98)');
    }
    if (smoke)
      for (let i = 0; i < smoke * 2; i++) {
        const b = [x + rr(-6, 6) * s, y - (lid ? 36 : 27) * s];
        B([b, [b[0] + rr(-8, 8), b[1] - 14], [b[0] + rr(-12, 12), b[1] - 26], [b[0] + rr(-6, 6), b[1] - 38]], [0, 2.4, 1.6, 0], { color: '120,120,120', a: 0.35, taper: [0.3, 0.5] });
      }
  },
  wood({ x = 70, y = 90, s = 1 }) {
    for (let i = 0; i < 6; i++) {
      const a = rr(-20, 20) + (i % 2 ? 180 : 0);
      const c = [x + rr(-8, 8) * s, y - i * 1.6 * s];
      B([pol(c, a, -18 * s), pol(c, a, 18 * s)], 3.2 * s, { color: '110,70,40', a: 0.95, taper: [0.05, 0.05], min: 0.8, dry: 0.3 });
      disc(...pol(c, a, 18 * s), 1.4 * s, 'rgba(220,180,120,.95)');
    }
  },
  molten() {
    M.flame({ x: 46, y: 96, s: 0.6 });
    fillPts([[24, 40], [54, 30], [58, 52], [32, 58]], 'rgba(70,56,44,.95)');
    glow(56, 40, 14, '255,180,60', 0.8);
    const pts = [[56, 38], [72, 44], [84, 62], [88, 84]];
    WS(pts, [5, 4, 3.4, 3], '255,180,60', 0.95, { taper: [0, 0], min: 1 });
    B(pts, [1.4, 1, 0.8, 0.6], { color: '255,250,210', a: 0.95, taper: [0, 0] });
    fillPts([[74, 86], [104, 86], [100, 96], [78, 96]], 'rgba(60,50,40,.95)');
    glow(88, 86, 12, '255,160,40', 0.8);
    for (let i = 0; i < 12; i++) disc(88 + rr(-14, 14), 86 - rr(0, 16), rr(0.5, 1.1), '#ffdf90');
  },
  hammer() {
    fillPts([[40, 74], [100, 74], [92, 82], [96, 96], [44, 96], [48, 82]], 'rgba(40,38,36,.95)');
    WS([[52, 72], [86, 72]], 4, '255,160,60', 0.95);
    glow(68, 70, 18, '255,150,50', 0.6);
    B([[96, 24], [70, 62]], 2.6, { color: '110,70,40', a: 0.98, taper: [0, 0], min: 1 });
    fillPts([[88, 16], [104, 26], [98, 34], [82, 24]], 'rgba(50,50,52,.98)');
    for (let i = 0; i < 16; i++) {
      const t = rr(-170, -10);
      B([[68, 70], pol([68, 70], t, rr(8, 20))], [0.8, 0], { color: '255,200,90', a: 0.9 });
    }
  },
  whet() {
    fillPts(blobPts(70, 78, 40, 10, 0.06, 10), 'rgba(110,100,92,.9)');
    B([[30, 70], [110, 70]], 1.2, { a: 0.6 });
    M.sword({ x: 74, y: 64, a: -12, l: 80, glow: 0 });
    for (let i = 0; i < 12; i++) B([[100, 62], pol([100, 62], rr(-80, 10), rr(5, 14))], [0.7, 0], { color: '255,210,120', a: 0.9 });
    glow(100, 62, 10, '255,220,150', 0.6);
  },
  ge() {
    B([[16, 96], [112, 22]], 2.2, { color: '110,72,40', a: 0.98, taper: [0, 0], min: 1 });
    fillPts([[104, 22], [124, 14], [118, 26], [108, 30]], 'rgba(170,170,176,.98)');
    fillPts([[108, 28], [116, 40], [104, 34]], 'rgba(150,150,156,.98)');
    B([[102, 20], [124, 14]], 0.8, { a: 0.8 });
    const fl = [[96, 34], [84, 26], [70, 36], [58, 28]];
    fillPts([...A.spline(fl, 5), ...A.spline(fl.map(([x, y]) => [x - 4, y + 14]), 5).reverse()], 'rgba(181,48,31,.9)');
    B(fl, 0.8, { a: 0.7 });
    A.beast('lushu', 'metal', 52, 94, 0.55, true, { stripes: false, body: '#3a3634', head: { r: 7, snout: 9, muzzle: 0.7, ears: 'long' }, tail: { type: 'tuft' } });
    for (let i = 0; i < 4; i++) WS([[rr(10, 60), 92], [rr(0, 40), 84]], [6, 2], '160,140,110', 0.35);
  },
  cutbar() {
    const bar = (pts, top, dx, dy) => {
      const sh = (q) => q.map(([x, y]) => [x + dx, y + dy]);
      const lg = g.createLinearGradient(0, 50 * K, 0, 76 * K);
      lg.addColorStop(0, 'rgba(110,114,122,.98)');
      lg.addColorStop(1, 'rgba(46,46,50,.98)');
      fillPts(sh(pts), lg);
      fillPts(sh(top), 'rgba(160,164,170,.98)');
      B(sh([top[0], top[1], top[2]]), 1, { a: 0.85, rough: 0 });
      B(sh([pts[3], pts[0]]), 1.4, { a: 0.85, rough: 0 });
    };
    bar([[18, 52], [70, 52], [62, 76], [18, 76]], [[18, 52], [26, 44], [78, 44], [70, 52]], 0, 0);
    bar([[70, 52], [122, 52], [122, 76], [62, 76]], [[70, 52], [78, 44], [130, 44], [122, 52]], 7, -6);
    WS([[80, 30], [66, 62], [58, 92]], [0, 5, 0], '255,240,200', 0.95, { taper: [0.2, 0.2], min: 0 });
    glow(68, 58, 16, '255,230,170', 0.8);
    for (let i = 0; i < 14; i++) B([[68, 58], pol([68, 58], rr(0, 360), rr(8, 20))], [0.9, 0], { color: '255,210,120', a: 0.95 });
    M.slash({ x: 92, y: 40, s: 0.75, a: -70 });
  },
  blades({ n = 9 }) {
    for (let i = 0; i < n; i++) {
      const p = [14 + ((i * 0.618 * W) % (W - 24)), 22 + ((i * 37) % 70)];
      WS([pol(p, 250, 34), p], [0, 4.6], E.gl, 0.38, { taper: [0.5, 0], min: 0 });
      B([pol(p, 250, 18), p], [3.8, 0], { color: '224,230,236', a: 1, taper: [0, 0.3], min: 0.2 });
      B([pol(p, 250, 18), p], [0.8, 0], { a: 0.75, taper: [0, 0.3] });
      B([pol(pol(p, 250, 18), 160, 3.4), pol(pol(p, 250, 18), 340, 3.4)], 1.6, { color: '160,118,40', a: 0.95 });
      B([pol(p, 250, 18), pol(p, 250, 25)], 2.2, { color: '58,36,24', a: 0.95 });
    }
  },
  awl() {
    M.shield({ x: 86, y: 50, r: 32, c: '6a6e76' });
    const hit = [74, 58];
    for (let i = 0; i < 8; i++) {
      let p = hit;
      const pts = [p],
        ang = i * 45 + rr(-15, 15);
      for (let k = 0; k < 3; k++) {
        p = pol(p, ang + rr(-25, 25), rr(5, 9));
        pts.push(p);
      }
      B(pts, [1.8, 1.1, 0.3], { a: 0.92, taper: [0, 0.4], rough: 0 });
    }
    glow(hit[0], hit[1], 14, '255,240,200', 0.85);
    B([[12, 96], hit], [8, 0.6], { color: '64,64,70', a: 1, taper: [0, 0], min: 0.1 });
    B([[13, 94], hit], [1.6, 0], { color: '230,235,240', a: 0.9, taper: [0, 0] });
    B([[2, 104], [16, 90]], 6, { color: '110,70,40', a: 1, taper: [0, 0], min: 1 });
    for (let i = 0; i < 12; i++) B([hit, pol(hit, rr(150, 300), rr(8, 18))], [0.9, 0], { color: '255,210,120', a: 0.9 });
  },
  beads() {
    const pts = [[34, 70], [58, 56], [82, 42]];
    for (let i = 0; i < 4; i++) B([[18, 82 - i * 3], [110, 26 - i * 3]], [0, 0.8, 0], { a: 0.3 });
    glow(104, 30, 12, E.gl, 0.6);
    B([[86, 40], [116, 22]], [2, 0], { color: '230,235,240', a: 1, taper: [0, 0.2], min: 0.2 });
    for (const [x, y] of pts) {
      const gr = g.createRadialGradient((x - 2) * K, (y - 2) * K, 0, x * K, y * K, 7 * K);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(1, '#c9c3b6');
      disc(x, y, 7, gr);
      ring(x, y, 7, 0.8, { span: 360, dry: 0, a: 0.7 });
    }
  },
  bolt({ x = 70, n = 1, s = 1 }) {
    for (let k = 0; k < n; k++) {
      const pts = [[x + (k - (n - 1) / 2) * 30 + rr(-6, 6), -2]];
      while (pts[pts.length - 1][1] < 96) {
        const p = pts[pts.length - 1];
        pts.push([p[0] + rr(-9, 9) * s, p[1] + rr(9, 15)]);
      }
      for (const p of pts) glow(p[0], p[1], 12, '170,190,255', 0.35);
      B(pts, [3.2 * s, 2.6 * s, 2 * s, 1], { color: '250,250,255', a: 1, taper: [0, 0.1], min: 0.4, rough: 0 });
      B(pts.map(([px, py]) => [px - 1.4, py]), [0.8, 0.5], { color: '40,40,90', a: 0.6, rough: 0 });
      const b = pts[2];
      B([b, [b[0] + 10, b[1] + 8], [b[0] + 14, b[1] + 20]], [1.6, 0.8, 0], { color: '230,235,255', a: 0.95 });
    }
  },
  // 符：黄纸朱砂，笔意似字非字
  fu({ x = 70, y = 50, s = 1, a = 0 }) {
    g.save();
    g.translate(x * K, y * K);
    g.rotate((a * Math.PI) / 180);
    g.translate(-x * K, -y * K);
    glow(x, y, 36 * s, E.gl, 0.4);
    const w = 14 * s,
      h = 36 * s;
    fillPts([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], 'rgba(236,204,96,.98)');
    B([[x - w, y - h], [x + w, y - h]], 0.8, { color: '150,110,40', a: 0.6 });
    B([[x - w + 2 * s, y - h + 3 * s], [x + w - 2 * s, y - h + 3 * s]], 1.4 * s, { color: '181,48,31', a: 0.95 });
    B([[x - w + 2 * s, y + h - 3 * s], [x + w - 2 * s, y + h - 3 * s]], 1.4 * s, { color: '181,48,31', a: 0.95 });
    // 符头：三勾；符身：曲折一笔到底；符胆：方印
    for (let k = -1; k <= 1; k++) B([[x + k * 6 * s, y - h + 7 * s], [x + k * 6 * s + 1.5 * s, y - h + 12 * s], [x + k * 5 * s, y - h + 15 * s]], [2 * s, 1.6 * s, 0.4], { color: '181,48,31', a: 0.95, taper: [0, 0.4] });
    const body = [[x, y - h + 15 * s]];
    for (let i = 0; i < 6; i++) body.push([x + (i % 2 ? 8 : -8) * s * rr(0.6, 1), y - h + (21 + i * 6.5) * s]);
    body.push([x, y + 14 * s]);
    B(body, [2.6 * s, 2.2 * s, 2.2 * s, 2 * s, 1.8 * s, 1.6 * s, 1.4 * s, 0.8], { color: '181,48,31', a: 0.95, taper: [0.05, 0.2], rough: 0.15 });
    for (let i = 1; i < 6; i += 2) B([[x - 9 * s, body[i][1] + 2 * s], [x + 9 * s, body[i][1] + 1 * s]], 1.3 * s, { color: '181,48,31', a: 0.9 });
    const sq = [x - 6 * s, y + 18 * s];
    fillPts([sq, [sq[0] + 12 * s, sq[1]], [sq[0] + 12 * s, sq[1] + 11 * s], [sq[0], sq[1] + 11 * s]], 'rgba(181,48,31,.95)');
    B([[sq[0] + 2.5 * s, sq[1] + 3.5 * s], [sq[0] + 9.5 * s, sq[1] + 3.5 * s]], 1 * s, { color: '240,210,120', a: 0.95 });
    B([[sq[0] + 6 * s, sq[1] + 3.5 * s], [sq[0] + 6 * s, sq[1] + 9 * s]], 1 * s, { color: '240,210,120', a: 0.95 });
    g.restore();
  },
  pill({ x = 70, y = 46, r = 10, c = 'e0a040', n = 1, heart = 0, dish = 1 }) {
    const col = rgb(c);
    if (dish && n === 1) {
      const dy = y + r * 2.1;
      fillPts(blobPts(x, dy + r * 0.3, r * 3, r * 0.9, 0.02, 14), 'rgba(110,140,120,.95)');
      fillPts(blobPts(x, dy, r * 2.8, r * 0.55, 0.02, 14), 'rgba(176,206,184,.98)');
      B([[x - r * 2.8, dy], [x, dy + r * 0.6], [x + r * 2.8, dy]], 0.9, { a: 0.6 });
      fillPts(blobPts(x, dy + r * 1.3, r * 1.3, r * 0.35, 0.02, 10), 'rgba(90,110,96,.95)');
    }
    for (let i = 0; i < n; i++) {
      const px = n > 1 ? x + (i - (n - 1) / 2) * r * 3 : x,
        py = n > 1 ? y + (i % 2 ? -r : r * 0.5) : y;
      glow(px, py, r * 3.6, col, 0.6);
      for (let k = 0; k < 12; k++) B([pol([px, py], k * 30 + 8, r * 1.5), pol([px, py], k * 30 + 8, r * (k % 2 ? 2.4 : 3.2))], [0.7, 0], { color: col, a: 0.6 });
      const gr = g.createRadialGradient((px - r * 0.35) * K, (py - r * 0.35) * K, 0, px * K, py * K, r * K);
      gr.addColorStop(0, 'rgba(255,252,236,1)');
      gr.addColorStop(0.42, `rgba(${col},1)`);
      gr.addColorStop(1, `rgba(${col},.9)`);
      disc(px, py, r, gr);
      ring(px, py, r * 0.98, 0.6, { a: 0.5, span: 200, a0: 10, dry: 0 });
      const sw = [];
      for (let k = 0; k <= 8; k++) sw.push(pol([px, py], 160 + k * 30, r * (0.62 - k * 0.04)));
      B(sw, [0, 0.8, 0.6, 0], { color: '255,250,230', a: 0.65, taper: [0.2, 0.3] });
      if (heart) glow(px, py, r * 0.7, '255,240,200', 0.8);
    }
    if (n > 1) ring(x, y, r * 4, 0.9, { span: 300, a: 0.4 });
    for (let i = 0; i < 2; i++) {
      const b = [x + (i ? 6 : -6), y - r * 1.4];
      B([b, [b[0] + (i ? 4 : -4), b[1] - 8], [b[0] + (i ? -1 : 1), b[1] - 15], [b[0] + (i ? 3 : -3), b[1] - 22]], [0, 1.4, 1, 0], { color: col, a: 0.5, taper: [0.3, 0.5] });
    }
  },
  swirl({ x = 70, y = 52, r = 34 }) {
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let i = 0; i <= 18; i++) pts.push(pol([x, y], k * 120 + i * 24, r * (1 - i / 22)));
      B(pts, [0, 2, 1.6, 0.4], { color: k === 1 ? E.d : INK, a: 0.55, taper: [0.2, 0.4], dry: 0.4 });
    }
    glow(x, y, r * 0.8, E.gl, 0.3);
  },
  taiji({ x = 70, y = 52, r = 22 }) {
    glow(x, y, r * 1.7, E.gl, 0.35);
    disc(x, y, r, 'rgba(244,238,224,1)');
    g.fillStyle = 'rgba(28,26,23,.95)';
    g.beginPath();
    g.arc(x * K, y * K, r * K, -Math.PI / 2, Math.PI / 2);
    g.arc(x * K, (y + r / 2) * K, (r / 2) * K, Math.PI / 2, -Math.PI / 2, true);
    g.arc(x * K, (y - r / 2) * K, (r / 2) * K, Math.PI / 2, -Math.PI / 2);
    g.fill();
    disc(x, y - r / 2, r * 0.14, 'rgba(244,238,224,1)');
    disc(x, y + r / 2, r * 0.14, 'rgba(28,26,23,.95)');
    ring(x, y, r + 1.2, 2.2, { span: 350, a: 0.85 });
  },
  wheel5({ x = 70, y = 52, r = 30 }) {
    const els = ['wood', 'fire', 'earth', 'metal', 'water'];
    const P = els.map((e, i) => pol([x, y], -90 + i * 72, r));
    for (let i = 0; i < 5; i++) {
      const p = P[i],
        q = P[(i + 1) % 5];
      const m = pol(lerp(p, q, 0.5), -90 + i * 72 + 36, 6);
      B([lerp(p, q, 0.22), m, lerp(p, q, 0.78)], [0, 1.4, 0.4], { a: 0.7, taper: [0.2, 0] });
    }
    els.forEach((e, i) => {
      const c = rgb(EL[e].color);
      glow(P[i][0], P[i][1], 12, c, 0.45);
      disc(P[i][0], P[i][1], 6.5, `rgba(${c},.95)`);
      ring(P[i][0], P[i][1], 7, 0.9, { span: 360, dry: 0, a: 0.8 });
    });
    M.taiji({ x, y, r: 9 });
  },
  // 修士：打坐的背影，身后光环
  sage({ x = 70, y = 86, s = 1, fade = 0, aura = 1 }) {
    const a = fade ? 0.42 : 1;
    const P = (dx, dy) => [x + dx * s, y + dy * s];
    if (aura) for (let i = 1; i <= 3; i++) ring(x, y - 30 * s, 13 * s + i * 7 * s, 0.9, { span: 300, a: 0.32 * a, color: E.d });
    glow(x, y - 26 * s, 36 * s, E.gl, 0.35 * a);
    const robe = `rgba(${E.c},${0.85 * a})`;
    WS([P(-30, 1), P(0, 2), P(30, 1)], 4 * s, INK, 0.25 * a);
    fillPts(blobPts(x, y - 4 * s, 25 * s, 6.5 * s, 0.04, 12), robe);
    fillPts([...A.spline([P(-19, -4), P(-16, -14), P(-13, -25), P(-6, -31), P(6, -31), P(13, -25), P(16, -14), P(19, -4)], 5)], robe);
    for (const sg of [-1, 1]) B([P(sg * 12, -25), P(sg * 15, -15), P(sg * 8, -8), P(sg * 1, -9)], [2.6 * s, 3.4 * s, 2.8 * s, 1.6 * s], { color: E.d, a: 0.85 * a, taper: [0.1, 0.2] });
    disc(x, y - 9.5 * s, 2.4 * s, `rgba(236,220,190,${a})`);
    B([P(-5, -31), P(0, -23), P(5, -31)], 1.1 * s, { color: '240,230,210', a: 0.9 * a });
    B([P(-6, -31), P(-13, -25), P(-16, -14), P(-19, -4), P(-25, 0)], [1, 1.6, 2, 2, 1.2], { a: 0.85 * a, dry: 0.4 });
    B([P(6, -31), P(13, -25), P(16, -14), P(19, -4), P(25, 0)], [0.8, 1.2, 1.4, 1.4, 0.8], { a: 0.6 * a });
    B([P(-25, -1), P(0, 1), P(25, -1)], 1.4 * s, { a: 0.6 * a });
    // 头、发髻、簪
    disc(x, y - 36.5 * s, 4.8 * s, `rgba(236,220,190,${a})`);
    B([P(-4.8, -36), P(-3.6, -40.5), P(0, -42), P(3.6, -40.5), P(4.8, -36)], [1.6 * s, 2.4 * s, 2.6 * s, 2.4 * s, 1.6 * s], { a: 0.95 * a, taper: [0.2, 0.2] });
    disc(x, y - 43.5 * s, 2.6 * s, `rgba(${INK},${0.95 * a})`);
    B([P(-4.5, -44), P(4.5, -44.5)], 0.7 * s, { color: '220,190,110', a: 0.95 * a });
    for (const sg of [-1, 1]) B([P(sg * 2.6, -36.4), P(sg * 1, -36)], 0.5 * s, { a: 0.85 * a });
    if (fade) for (let i = 0; i < 9; i++) WS([[x + rr(-20, 20) * s, y - rr(0, 40) * s], [x + rr(-30, 30) * s, y - rr(30, 60) * s]], [4, 0], '200,200,200', 0.4);
  },
  halo({ x = 70, y = 88 }) {
    for (let i = 0; i < 14; i++) {
      const t = -180 + i * 13.8;
      B([pol([x, y - 30], t, 22), pol([x, y - 30], t, 40)], [0, 1.6, 0], { color: '220,170,60', a: 0.7 });
    }
    glow(x, y - 30, 30, '255,210,110', 0.6);
    ring(x, y - 30, 20, 2, { span: 360, a: 0.9, color: '200,150,40' });
    M.sage({ x, y, s: 0.95, aura: 0 });
  },
  stars({ n = 16, lines = 1 }) {
    const P = [];
    for (let i = 0; i < n; i++) {
      const p = [rr(6, W - 6), rr(6, 80)];
      P.push(p);
      glow(p[0], p[1], rr(2, 4), '255,250,220', 0.7);
      disc(p[0], p[1], rr(0.5, 1.1), '#fffbe8');
    }
    if (lines)
      for (let i = 0; i < Math.min(7, n - 1); i++) B([P[i], P[i + 1]], 0.35, { color: '255,245,210', a: 0.45 });
  },
  tents() {
    M.firesea({ y: 96, s: 0.7 });
    for (let i = 0; i < 4; i++) {
      const x = 22 + i * 32,
        y = 80 - (i % 2) * 6;
      fillPts([[x - 12, y + 10], [x, y - 8], [x + 12, y + 10]], 'rgba(120,100,80,.9)');
      B([[x - 12, y + 10], [x, y - 8], [x + 12, y + 10]], 1, { a: 0.85 });
      M.flame({ x: x + 2, y: y + 2, s: 0.45, n: 3 });
    }
  },
  axe() {
    const lg = g.createLinearGradient(0, 0, W * K, 100 * K);
    lg.addColorStop(0, 'rgba(10,8,8,.75)');
    lg.addColorStop(0.5, 'rgba(10,8,8,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W * K, 100 * K);
    WS([[-6, 96], [70, 52], [W + 6, 8]], [3, 10, 3], '255,240,200', 0.9);
    glow(70, 52, 40, '255,230,170', 0.5);
    B([[30, 96], [96, 18]], 3, { color: '110,72,40', a: 1, taper: [0, 0], min: 1 });
    fillPts(A.spline([[90, 10], [112, 16], [120, 34], [108, 40], [96, 28]], 5), 'rgba(160,160,168,.98)');
    B([[112, 16], [120, 34], [108, 40]], 1.4, { a: 0.85 });
  },
  bi({ x = 70, y = 50, r = 28 }) {
    glow(x, y, r * 1.5, '120,200,150', 0.35);
    g.fillStyle = 'rgba(90,150,110,.95)';
    g.beginPath();
    g.arc(x * K, y * K, r * K, 0, 7);
    g.arc(x * K, y * K, r * 0.36 * K, 0, 7, true);
    g.fill('evenodd');
    for (let i = 0; i < 24; i++) disc(...pol([x, y], i * 15 + (i % 2) * 7, r * (i % 2 ? 0.55 : 0.78)), 1.6, 'rgba(200,240,210,.7)');
    ring(x, y, r, 1.4, { span: 360, a: 0.7, dry: 0 });
    ring(x, y, r * 0.36, 1, { span: 360, a: 0.7, dry: 0 });
    B([[x, y + r], [x - 3, y + r + 10], [x + 2, y + r + 18]], [2, 1.4, 0], { color: '181,48,31', a: 0.9, dry: 0.5 });
  },
  strata() {
    const cols = ['176,132,80', '150,104,60', '120,82,46', '96,64,36'];
    for (let i = 0; i < 4; i++) {
      const y = 58 + i * 12;
      WS([[-4, y + rr(-2, 2)], [W / 2, y + rr(-3, 3)], [W + 4, y + rr(-2, 2)]], 13, cols[i], 0.8, { taper: [0, 0], min: 1 });
      B([[-4, y - 6], [W / 2, y - 6 + rr(-2, 2)], [W + 4, y - 6]], 0.8, { a: 0.6, dry: 0.4 });
    }
    for (let i = 0; i < 5; i++) M.sprout({ x: 14 + i * 28, y: 54, s: 0.45 });
  },
  veins() {
    fillPts([[-4, 60], [30, 52], [70, 58], [110, 50], [W + 4, 56], [W + 4, 104], [-4, 104]], 'rgba(60,50,40,.85)');
    for (let k = 0; k < 4; k++) {
      const pts = [];
      let p = [rr(-4, 20), rr(64, 96)];
      for (let i = 0; i < 6; i++) {
        pts.push(p);
        p = [p[0] + rr(18, 30), p[1] + rr(-10, 10)];
      }
      for (const q of pts) glow(q[0], q[1], 8, E.gl, 0.5);
      B(pts, [0, 1.6, 1.4, 1.2, 0.6], { color: '255,220,130', a: 0.95, taper: [0.1, 0.2] });
    }
    ridge(56, 0.25, 14);
  },
  mounds() {
    for (let i = 0; i < 5; i++) {
      const x = 22 + i * 24,
        h = 10 + (2 - Math.abs(i - 2)) * 14;
      fillPts(blobPts(x, 96 - h * 0.4, 16, h * 0.6, 0.12, 10, 0.6), `rgba(${i % 2 ? '150,110,70' : '130,94,58'},.85)`);
      B([[x - 14, 96 - h * 0.6], [x, 96 - h * 0.98], [x + 14, 96 - h * 0.6]], 1.2, { a: 0.7, dry: 0.4 });
    }
    M.peak({ x: 70, y: 62, s: 0.45 });
  },
  dragon({ c = '', s = 1 }) {
    M.cloud({ x: 26, y: 86, s: 0.9 });
    const X = 72,
      Y = 102;
    const path = [[114, G0 + 2], [98, G0 - 6], [80, G0 - 2], [66, G0 - 14], [72, G0 - 32], [90, G0 - 42], [92, G0 - 58], [76, G0 - 70], [58, G0 - 66], [48, G0 - 74]];
    const toC = ([bx, by]) => [X - (bx - 50) * s, Y + (by - G0) * s];
    // 龙爪
    for (const i of [3, 6]) {
      const p = toC(path[i]);
      const f = [p[0] + 7 * s, p[1] + 8 * s];
      B([p, [p[0] + 5 * s, p[1] + 2 * s], f], [3 * s, 2.2 * s, 1.6 * s], { color: '60,50,40', a: 0.9, taper: [0, 0] });
      for (let k = 0; k < 3; k++) B([f, pol(f, 30 + k * 40, 3.4 * s)], [1.2 * s, 0], { a: 0.9, taper: [0, 0.8] });
    }
    A.beast('xl_head', 'wood', X, Y, s, true, { plan: 'serpent', h: 9.5, body: c ? '#' + c : EL[E.k].color, path, head: { horns: 'antler', hornN: 2 } });
    // 背鳍
    const P = A.spline(path.map(toC), 5);
    for (let i = 6; i < P.length - 8; i += 3) B([P[i], [P[i][0] + rr(-1, 1), P[i][1] - 4.5 * s]], [1.6 * s, 0], { color: E.d, a: 0.75, taper: [0, 0.7] });
    // 龙须
    const hd = toC(path[path.length - 1]);
    const sn = [hd[0] + 10 * s, hd[1] + 2 * s];
    B([sn, [sn[0] + 10, sn[1] - 6], [sn[0] + 22, sn[1] - 2], [sn[0] + 32, sn[1] - 10]], [1, 0.7, 0.4, 0], { a: 0.85, taper: [0, 0.4] });
    B([sn, [sn[0] + 8, sn[1] + 6], [sn[0] + 18, sn[1] + 4], [sn[0] + 26, sn[1] + 12]], [1, 0.7, 0.4, 0], { a: 0.75, taper: [0, 0.4] });
    // 龙珠
    const pearl = [hd[0] + 30 * s, hd[1] + 18 * s];
    glow(pearl[0], pearl[1], 14, E.gl, 0.7);
    disc(pearl[0], pearl[1], 4.4, 'rgba(255,250,230,.98)');
    for (let i = 0; i < 4; i++) B([pol(pearl, i * 90 + 20, 5), pol(pearl, i * 90 + 50, 9)], [1.2, 0], { color: E.d, a: 0.6 });
    M.cloud({ x: 112, y: 76, s: 0.6 });
  },
  zhuque() {
    M.flame({ x: 70, y: 98, s: 0.8, n: 6 });
    A.beast('bifang', 'fire', 64, 96, 1.05, true, { legs: 2, body: '#c23c24', wingColor: '#e2542e', pattern: '#ffd060', crest: '#ffcf50', beakColor: '#f0c040', headColor: '#c23c24', wingLen: 46 });
  },
  crows() {
    for (const [x, y, sc] of [[40, 70, 0.5], [78, 50, 0.6], [110, 76, 0.45]]) {
      M.flame({ x, y: y + 4, s: sc * 0.8, n: 4 });
      A.beast('gudiao', 'fire', x, y, sc, true, { body: '#241c18', wingColor: '#2a1a14', horn: false, beak: 5, legH: 8, wingLen: 40 });
    }
  },
  kun() {
    M.wave({ x: 22, y: 70, s: 0.7 });
    const pts = [[20, 64], [48, 40], [84, 36], [112, 52]];
    WS(pts, [6, 18, 16, 6], '40,70,100', 0.9, { taper: [0.2, 0.1], min: 0.3 });
    B(pts.map(([x, y]) => [x, y - 5]), [2, 6, 5, 2], { a: 0.85, dry: 0.5, dark: -1 });
    B([[112, 52], [126, 40], [130, 30]], [4, 3, 0], { color: '40,70,100', a: 0.9 });
    B([[112, 52], [128, 58], [134, 66]], [4, 3, 0], { color: '40,70,100', a: 0.9 });
    A.eye(34, 54, 1.6, { glowRgb: E.gl });
    A.beast('gudiao', 'water', 96, 24, 0.32, false, { body: '#2b4a6a', wingColor: '#4a6a8a', horn: false, wingLen: 50 });
  },
  foxeye() {
    glow(70, 50, 60, '230,140,170', 0.45);
    A.beast('jiuwei', 'fire', 70, 98, 0.55, true);
    for (const x of [52, 88]) A.eye(x, 30, 2.4, { glowRgb: '255,120,170' });
  },
  poison() {
    glow(70, 50, 40, '150,110,200', 0.5);
    M.bigdrop({ x: 70, y: 44 });
    for (let i = 0; i < 6; i++) WS([[rr(10, W - 10), rr(30, 90)], [rr(10, W - 10), rr(30, 90)]], [6, 0], '120,90,160', 0.35);
    M.ice({ n: 3, y: 100, s: 0.5 });
  },
  shade() {
    glow(70, 50, 50, '150,40,60', 0.35);
    A.beast('xinmo_e', 'none', 70, 102, 1.2);
  },
  chains() {
    for (let c = 0; c < 2; c++) {
      for (let i = 0; i < 8; i++) {
        const p = [6 + i * 17, 24 + c * 46 + Math.sin(i * 0.8 + c) * 8];
        g.save();
        g.translate(p[0] * K, p[1] * K);
        g.rotate(i % 2 ? 0.3 : -0.2);
        g.strokeStyle = 'rgba(150,140,130,.95)';
        g.lineWidth = 2.4 * K;
        g.beginPath();
        g.ellipse(0, 0, (i % 2 ? 9 : 6) * K, (i % 2 ? 4 : 6) * K, 0, 0, 7);
        g.stroke();
        g.restore();
      }
    }
    glow(70, 50, 40, '160,40,30', 0.3);
  },
  thread() {
    const pts = [];
    let p = [10, 80];
    for (let i = 0; i < 14; i++) {
      pts.push(p);
      p = [Math.max(10, Math.min(W - 10, p[0] + rr(-30, 34))), Math.max(14, Math.min(90, p[1] + rr(-30, 30)))];
    }
    B(pts, 1.2, { color: '196,40,40', a: 0.92, taper: [0, 0.1], rough: 0.05 });
    disc(...pts[7], 3, 'rgba(160,30,30,.95)');
  },
  scribble() {
    for (let k = 0; k < 5; k++) {
      const pts = [];
      for (let i = 0; i < 10; i++) pts.push([rr(15, W - 15), rr(15, 88)]);
      B(pts, [0.6, 1.4, 0.8], { a: rr(0.35, 0.7), taper: [0.1, 0.1] });
    }
  },
  ripples({ x = 70, y = 54 }) {
    for (let i = 1; i <= 4; i++) ring(x, y, 9 * i, 1, { span: 120, a0: -150, a: 0.55 - i * 0.1, dry: 0 });
    for (let i = 1; i <= 4; i++) ring(x, y, 9 * i, 1, { span: 120, a0: 30, a: 0.55 - i * 0.1, dry: 0 });
  },
  trail() {
    for (let i = 0; i < 5; i++) WS([[10 + i * 3, 70 + i * 4], [60, 60 + i * 2]], [0, 3], E.gl, 0.3, { taper: [0.6, 0], min: 0 });
  },
  mirror({ x = 70, y = 50, r = 26 }) {
    disc(x, y, r + 3, 'rgba(140,100,50,.98)');
    const gr = g.createRadialGradient((x - 8) * K, (y - 8) * K, 0, x * K, y * K, r * K);
    gr.addColorStop(0, 'rgba(250,248,240,1)');
    gr.addColorStop(1, 'rgba(190,200,205,1)');
    disc(x, y, r, gr);
    M.moon({ x: x + 8, y: y - 8, r: 6 });
    M.flower(x - 8, y + 8, 5, rgb('e0788c'));
    M.flower(x + 4, y + 12, 3.6, rgb('e0788c'));
    ring(x, y, r + 1.5, 1.6, { span: 360, a: 0.85, dry: 0.2 });
    B([[x, y + r + 3], [x - 2, y + r + 12], [x + 3, y + r + 20]], [2, 1.4, 0], { color: '181,48,31', a: 0.9, dry: 0.5 });
  },
};
let G0 = 94; // 妖兽的地平线（与 beasts.js 一致）

// ---------- 每张牌的景 ----------
const SCENES = {
  duanjin: 'mist|cutbar|slash a=-35 n=2',
  cangfeng: 'night|moon x=104 y=24 r=10|sword x=70 y=58 a=-80 l=78',
  zheliu: 'mist|stream|vine n=3|leaves n=8',
  kurong: 'mist|tree k=bare x=48 y=98 s=.9|tree x=98 y=98 s=.75|leaves n=6',
  hantan: 'night|moon x=102 y=22 r=9|ripples x=66 y=62|snow n=16',
  xixin: 'mist|bigdrop x=70 y=40|ripples x=70 y=80',
  niepan: 'fire|zhuque|flame x=70 y=98 s=1.1 n=6',
  suihuo: 'dark|wood x=70 y=92 s=.9|ember|flame x=70 y=86 s=.45',
  leishi: 'mount|wall|boulders n=4',
  guben: 'mist|peak x=70 y=100 s=.7|roots x=70 y=62',
  linguang: 'night|stars n=12 lines=0|bolt x=70 n=1 s=.7',
  bugua: 'night|stars n=14|taiji x=70 y=52 r=16',
  zhoutian: 'night|stars n=22 lines=1|swirl x=70 y=52 r=26',
  jian_yu: 'sky|rain n=18 a=100|fsw n=7 y=40',
  jian_yang: 'mist|sage x=56 y=96 s=1|sword x=98 y=52 a=-90 l=62',
  jian_xu: 'dark|fsw n=5 conv=1 y=56 s=.9',
  jian_wu: 'sky|fan|petals n=8',
  jian_feixian: 'night|moon x=40 y=26 r=12|trail|sword x=88 y=46 a=-30 l=100',
  jian_zhong: 'dark|mounds|sword x=54 y=66 a=-96 l=56|sword x=88 y=70 a=-80 l=50',
  dan_sha: 'mist|ding x=70 y=88 s=.8|pill x=70 y=30 r=7 c=c0301c dish=0',
  dan_shiyao: 'mist|zhi x=50 y=62|pill x=98 y=50 r=8 c=6fb06f',
  dan_yaowang: 'mist|sage x=56 y=96 s=1|pill x=98 y=40 r=9 c=e0a040 dish=0',
  dan_cuihuo: 'fire|hammer',
  dan_zhading: 'fire|ding x=70 y=94 smoke=0|burst y=40 s=1.1|ember',
  dan_danhai: 'water|wave x=60 y=70 s=.7|pill x=40 y=36 r=8 c=e0a040 dish=0|pill x=98 y=44 r=7 c=5fb0ff dish=0',
  ling_tengsuo: 'mist|whip|vine n=2',
  ling_fenzhu: 'mist|sprout x=48 y=86 s=.8 pot=1|sprout x=96 y=86 s=.8 pot=1',
  ling_luohong: 'mist|blossom x=40 y=30 s=.8|petals n=22 c=c0303a',
  ling_yizhong: 'mist|lily|sprout x=104 y=88 s=.6',
  ling_senluo: 'mist|forest n=7|vine n=2',
  ling_bingdi: 'water|lotus x=54 y=60 s=1.05|lotus x=94 y=60 s=1.05',
  jian_zhan: 'mist|slash a=-15|sword x=62 y=54 a=-30 l=92',
  liu_yun: 'sky|cloud x=50 y=40 s=1.6|cloud x=106 y=70 s=1.1',
  yujian: 'sky|cloud x=70 y=86 s=1.4|fsw n=3 y=46 s=1.3',
  hanjiang: 'water|snow n=40|boat x=64 y=62 s=1.5',
  dan_zhang: 'fire|palm x=70 y=50',
  shi_fu: 'mount|rock x=70 y=90 s=1.4',
  qilu: 'fire|ding x=70 y=82 fire=2 smoke=0',
  kailu: 'mist|ding x=70 y=90 smoke=2|pill x=70 y=24 r=6 dish=0',
  lu_ci: 'mist|drops n=5',
  teng_jia: 'mist|armor c=3b7d55|vine n=2',
  bozhong: 'mist|sprout x=70 y=82',
  guangai: 'mist|sprout x=70 y=86 s=.8|rain n=26 a=100',
  ruijin: 'mist|slash a=-10 n=2',
  lianzhu: 'mist|beads',
  tieyi: 'mist|armor c=7a8088',
  pojia: 'mist|awl',
  mojian: 'mist|whet',
  gengjin: 'sky|slash n=3 s=1.1',
  jinge: 'mount|ge',
  baihong: 'sky|sun x=94 y=40 r=13|rainbow',
  zhantie: 'mist|cutbar',
  renyu: 'sky|blades',
  qianchui: 'fire|hammer',
  taibai: 'night|stars n=14|sword x=70 y=54 a=-90 l=96',
  wanjun: 'night|bolt n=3',
  jinshen: 'mist|halo',
  tengbian: 'mist|whip',
  huichun: 'mist|blossom x=36 y=36 s=1.1',
  jingjijia: 'mist|armor c=5a6a3a|thorns',
  qingteng: 'mist|vine n=3',
  chouya: 'mist|sprout x=40 y=84 s=.7|sprout x=100 y=86 s=.6|sprout x=70 y=80 s=1',
  kumu: 'mist|tree k=bare x=62 y=96|blossom x=80 y=30 s=.6',
  linhai: 'mount|forest n=6',
  gumu: 'mist|tree x=70 y=98 s=1.3',
  wanmu: 'mount|forest n=7|petals n=10 c=a8d080',
  jisheng: 'mist|tree k=bare x=56 y=98 s=.9|vine n=2',
  luoye: 'mist|leaves n=12',
  fusang: 'sky|tree k=sun x=66 y=98 s=1.2',
  jianmu: 'sky|tree k=tall x=70 y=102 s=1.3|cloud x=36 y=34 s=.6|cloud x=104 y=56 s=.5',
  qinglong: 'sky|dragon',
  hanchao: 'water|wave',
  liushui: 'mist|stream',
  guanlan: 'water|wave x=100 y=56 s=.75|rock x=34 y=98 s=.7|sage x=34 y=80 s=.5 aura=0',
  bingzhui: 'mist|ice n=5',
  jingshui: 'water|moon x=70 y=32 r=11 ref=1',
  jingtao: 'water|wave x=62 y=42 s=1.15',
  bingfeng: 'night|peak x=46 y=98 s=.7 snow=1|peak x=104 y=98 s=.9 snow=1|snow n=40',
  chaoxi: 'night|moon x=108 y=24 r=9|wave x=60 y=54 s=.85',
  jinghua: 'mist|mirror',
  shuilong: 'water|dragon c=2b5f92',
  hanbingjia: 'mist|armor c=a3c2df|snow n=20',
  shangshan: 'water|bigdrop',
  beiming: 'water|kun',
  chuanliu: 'mount|stream',
  lieyan: 'fire|flame x=70 y=96 s=1.1|palm x=70 y=48 s=.85',
  huoya: 'fire|crows',
  yinhuo: 'mist|flame x=70 y=98 s=.85|fu x=70 y=44 s=1.05 a=-10',
  yanbao: 'fire|burst',
  fenshen: 'fire|sage x=70 y=94 s=1 aura=0|flame x=70 y=100 s=1.2',
  liaoyuan: 'mount|firesea',
  huohai: 'fire|firesea s=1.25',
  yinbao: 'fire|ember|burst s=.8',
  huoshao: 'fire|tents',
  xinhuo: 'mist|wood x=70 y=90|flame x=70 y=82 s=.8',
  chiyan: 'fire|flame x=70 y=100 s=1|armor c=c23c24 s=.9',
  sanmei: 'fire|flame x=70 y=94 s=1.4 n=7',
  zhuque: 'fire|zhuque',
  yehuo: 'dark|flame x=70 y=100 s=1.8 n=6 dark=1',
  shidun: 'mount|shield c=a66b2a',
  shanbeng: 'mount|peak x=60 y=100 s=.95|boulders n=7',
  panshi: 'mist|rock x=70 y=92 s=1.6',
  taishan: 'sky|crack y=88|peak x=70 y=62 s=.8',
  tuqiang: 'mist|wall',
  kunyuan: 'mist|strata',
  dilie: 'mist|crack',
  jitu: 'mist|mounds',
  houtu: 'mist|bi',
  dimai: 'mount|veins',
  zhendi: 'mist|crack y=80|boulders n=8',
  budong: 'mist|peak x=70 y=100 s=1.3|cloud x=34 y=76 s=.6',
  houde: 'mist|strata|tree x=96 y=50 s=.5',
  pangu: 'dark|axe',
  tuna: 'mist|sage x=70 y=96 s=1.25|swirl x=70 y=40 r=28',
  dunshu: 'mist|sage x=70 y=96 s=1.25 fade=1',
  leifu: 'night|bolt n=2|fu x=70 y=50 s=1.15',
  jingxin: 'water|lotus x=70 y=56 s=1.5',
  huaxing: 'mist|swirl|taiji r=14',
  yinyang: 'mist|taiji r=24',
  dingshen: 'mist|fu x=70 y=50 s=1.2 a=8',
  wudao: 'mist|tree x=106 y=98 s=.85|sage x=52 y=96 s=1.05',
  hunyuan: 'dark|swirl r=40|taiji r=12',
  tianyan: 'night|stars n=20',
  lunzhuan: 'mist|wheel5',
  jian_qizong: 'sky|streaks',
  jian_ming: 'mist|ripples|sword x=70 y=54 a=-62 l=90',
  jian_hu: 'mist|sage x=70 y=96 s=.95|fsw ring=1 n=6 y=54 s=1',
  jian_lianzhan: 'sky|slash a=-20 s=.85 y=58|fsw n=4 y=36 s=1.05',
  jian_fenguang: 'mist|fan',
  jian_lingxiao: 'sky|cloud x=70 y=86 s=1.3|sword x=70 y=46 a=-90 l=88',
  jian_dun: 'sky|trail|cloud x=44 y=80 s=1|sword x=76 y=52 a=-18 l=86',
  jian_xin: 'water|moon x=70 y=30 r=12|sword x=70 y=64 a=-90 l=60',
  jian_wanjian: 'sky|fsw n=12 conv=1 y=52',
  jian_zhen: 'mist|formation',
  jian_shuanghan: 'night|snow n=50|slash a=-20|ice n=3 y=100 s=.6',
  dan_lei: 'night|bolt n=2|pill x=70 y=50 r=9 dish=0',
  dan_tianchai: 'mist|ding x=70 y=72 s=.85 fire=0 smoke=1|wood x=70 y=94 s=.8|flame x=70 y=90 s=.5',
  dan_fenglu: 'mist|ding x=70 y=88 lid=1 smoke=0|fu x=70 y=56 s=.5',
  dan_rongjin: 'fire|molten',
  dan_wenwu: 'fire|flame x=44 y=92 s=.55 n=3|flame x=96 y=94 s=1',
  dan_bao: 'fire|ding x=70 y=90 smoke=0|burst y=36 s=.8',
  dan_dingzhen: 'mist|crack y=86|ding x=70 y=82 s=1.15 fire=0 smoke=0',
  dan_luhuo: 'mist|ding x=70 y=84 fire=0 smoke=0|flame x=70 y=92 s=.65 c=1',
  dan_jiuzhuan: 'night|swirl r=38|pill r=10 y=48 dish=0',
  dan_xin: 'mist|pill r=12 c=c23c24 heart=1',
  dan_lianhuan: 'mist|pill n=3 r=7',
  pill_huiyuan: 'mist|pill r=11 c=5fb0ff',
  pill_jingang: 'mist|pill r=11 c=e0b040',
  pill_lieyang: 'mist|pill r=11 c=e05030',
  pill_peiyuan: 'mist|pill r=11 c=a0d080',
  pill_huichun: 'mist|pill r=11 c=f090a0',
  ling_jingji: 'mist|thorns',
  ling_lingzhi: 'mist|zhi',
  ling_tiehua: 'mist|tree k=birch x=70 y=98 s=1.1',
  ling_luoying: 'mist|blossom x=30 y=28 s=.9|petals n=16',
  ling_yizai: 'mist|sprout x=70 y=82 pot=1',
  ling_qinglian: 'water|lotus x=72 y=56 s=1.55',
  ling_huakai: 'mist|peony s=1.2',
  ling_chunfeng: 'mist|wind|rain n=16',
  ling_genshen: 'mist|roots',
  ling_ganlin: 'sky|cloud x=70 y=24 s=1|rain n=30|sprout x=70 y=96 s=.6',
  ling_shihun: 'dark|lily',
  ling_baihua: 'mist|blossom x=30 y=28 s=.8|peony x=98 y=58 s=.75|petals n=10',
  ling_zhifan: 'mist|tree x=70 y=98 s=1.2 lush=1',
  zanian: 'mist|scribble',
  zhuoshang: 'dark|ember',
  meihuo: 'mist|foxeye',
  handu: 'night|poison',
  xinmo: 'dark|shade',
  yezhang: 'dark|chains',
  chiyi: 'mist|thread',
};
// 没写到的牌按属性与类型兜底
function fallback(def, el) {
  if (def.type === 'atk') return 'mist|slash';
  if (def.type === 'pow') return el === 'none' ? 'mist|taiji' : 'mist|swirl';
  return { wood: 'mist|sprout', fire: 'fire|flame', earth: 'mount|rock', metal: 'mist|sword', water: 'water|wave' }[el] || 'mist|cloud';
}
function parse(str) {
  return str.split('|').map((part) => {
    const [name, ...kv] = part.trim().split(/\s+/);
    const p = {};
    for (const s of kv) {
      const [k, v] = s.split('=');
      p[k] = isNaN(+v) ? v : +v;
    }
    return [name, p];
  });
}

// 牌面插画：画框 130×92 的两倍（3 倍屏再加五成），jpeg 缓存
const cache = new Map();
const Q = Math.min(1.5, Math.max(1, (globalThis.devicePixelRatio || 2) / 2));
export const ART_W = Math.round(260 * Q),
  ART_H = Math.round(184 * Q);
export function cardArtCached(id, el) {
  return cache.get(id + '_' + el);
}
export function cardInk(id, def, el) {
  const key = id + '_' + el;
  if (cache.has(key)) return cache.get(key);
  const spec = parse(SCENES[id] || fallback(def, el));
  const c = inkCanvas(ART_W, ART_H, hashStr('card' + id), (api) => {
    A = api;
    g = api.g;
    K = api.K;
    W = api.W;
    const e = EL[el] || EL.none;
    E = { k: el in EL ? el : 'none', c: rgb(e.color), d: rgb(e.deep), l: rgb(e.light), gl: rgb(e.glow) };
    const [bg, ...ms] = spec;
    (BG[bg[0]] || BG.mist)();
    for (const [name, p] of ms) M[name]?.(p);
    // 四角压暗、纸纹
    const vg = g.createRadialGradient((W / 2) * K, 50 * K, 30 * K, (W / 2) * K, 50 * K, 90 * K);
    vg.addColorStop(0, 'rgba(60,40,20,0)');
    vg.addColorStop(1, 'rgba(60,40,20,.28)');
    g.fillStyle = vg;
    g.fillRect(0, 0, W * K, 100 * K);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = i % 3 ? 'rgba(255,250,235,.1)' : 'rgba(40,30,20,.06)';
      g.fillRect(A.rnd() * ART_W, A.rnd() * ART_H, 1 + A.rnd(), 1 + A.rnd());
    }
  });
  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  if (cache.size > 90) cache.delete(cache.keys().next().value);
  return url;
}

// 借用意象给别的小图（法宝图标，relicink.js）：在 api 的画布上按单位坐标画一个意象
export function useMotif(api, el, name, p = {}) {
  A = api;
  g = api.g;
  K = api.K;
  W = api.W;
  const e = EL[el] || EL.none;
  E = { k: el in EL ? el : 'none', c: rgb(e.color), d: rgb(e.deep), l: rgb(e.light), gl: rgb(e.glow) };
  M[name]?.(p);
}

// 任意一幅小景（奇遇的插图等）：scene 用和卡牌一样的小语法，w×h 像素
const sceneCache = new Map();
export function inkScene(key, scene, el, w, h) {
  if (sceneCache.has(key)) return sceneCache.get(key);
  const spec = parse(scene);
  const c = inkCanvas(w, h, hashStr('scene' + key), (api) => {
    A = api;
    g = api.g;
    K = api.K;
    W = api.W;
    const e = EL[el] || EL.none;
    E = { k: el in EL ? el : 'none', c: rgb(e.color), d: rgb(e.deep), l: rgb(e.light), gl: rgb(e.glow) };
    const [bg, ...ms] = spec;
    (BG[bg[0]] || BG.mist)();
    for (const [name, p] of ms) M[name]?.(p);
    for (let i = 0; i < 600; i++) {
      g.fillStyle = i % 3 ? 'rgba(255,250,235,.1)' : 'rgba(40,30,20,.06)';
      g.fillRect(A.rnd() * w, A.rnd() * h, 1 + A.rnd(), 1 + A.rnd());
    }
  });
  const url = c.toDataURL('image/jpeg', 0.88);
  sceneCache.set(key, url);
  if (sceneCache.size > 20) sceneCache.delete(sceneCache.keys().next().value);
  return url;
}
