// 法宝与丹药的图标：每件器物一幅小画（取代圆圈里的单字）
// 画在透明底的方形画布上，单位坐标 0..100；笔墨借 beasts.js 的 inkCanvas，部分意象借 cardink.js
import { inkCanvas } from './beasts.js';
import { useMotif } from './cardink.js';
import { hashStr } from '../core/rng.js';

let A, g, K;
const B = (...a) => A.brush(...a);
const P = (v) => v * K;
const rr = (a, b) => A.rr(a, b);

// ---------- 小工具 ----------
function path(pts, close = true) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(P(x), P(y)) : g.moveTo(P(x), P(y))));
  if (close) g.closePath();
}
function fill(pts, style) {
  path(pts);
  g.fillStyle = style;
  g.fill();
}
const spl = (pts, n = 6) => A.spline(pts, n);
function circ(x, y, r, style) {
  g.beginPath();
  g.arc(P(x), P(y), P(Math.max(0.1, r)), 0, 7);
  g.fillStyle = style;
  g.fill();
}
function glow(x, y, r, c, a = 0.6) {
  const gr = g.createRadialGradient(P(x), P(y), 0, P(x), P(y), P(r));
  gr.addColorStop(0, `rgba(${c},${a})`);
  gr.addColorStop(1, `rgba(${c},0)`);
  circ(x, y, r, gr);
}
function ell(cx, cy, rx, ry, a0 = 0, a1 = 360, n = 28) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return pts;
}
const MAT = {
  bronze: ['#4a3218', '#9a7038', '#e3c27e', '#8a6430', '#3e2812'],
  gold: ['#6a4a10', '#c8962e', '#fff0b4', '#c08a24', '#5a3e0c'],
  jade: ['#24553e', '#5ea27c', '#d4f0dc', '#4f9270', '#22503a'],
  wood: ['#3e2414', '#7c4e2a', '#b48252', '#6e4424', '#341e10'],
  silver: ['#4a5560', '#a8b4bc', '#f4f8fa', '#8e9ca6', '#3e4850'],
  red: ['#5a100a', '#a82c1a', '#f08060', '#982414', '#4a0c08'],
  purple: ['#2e1c3c', '#6a4890', '#d8c0f0', '#5a3c80', '#28182f'],
  ivory: ['#8a7a5c', '#d8ccae', '#fffaee', '#c8b894', '#7a6a4c'],
  stone: ['#3a3c40', '#7a7c80', '#c8c8c4', '#6a6c70', '#2e3034'],
};
function mat(name, x0, y0, x1, y1) {
  const m = MAT[name] || MAT.bronze;
  const gr = g.createLinearGradient(P(x0), P(y0), P(x1), P(y1));
  [0, 0.3, 0.5, 0.72, 1].forEach((o, i) => gr.addColorStop(o, m[i]));
  return gr;
}
function line(pts, w = 1.4, a = 0.85, color) {
  B(pts, w, { a, color, taper: [0.05, 0.1], min: 0.4 });
}
const outline = (pts, w = 1.3, a = 0.8, color) => line([...pts, pts[0], pts[1]], w, a, color);
// 红绳流苏
function tassel(x, y, len = 18, c = '181,48,31') {
  B([[x, y], [x + 1, y + len * 0.4]], 1.2, { color: c, a: 0.95, taper: [0, 0] });
  circ(x + 1, y + len * 0.42, 2.2, `rgba(${c},.95)`);
  for (let i = -2; i <= 2; i++) B([[x + 1, y + len * 0.45], [x + 1 + i * 1.2, y + len]], 0.8, { color: c, a: 0.85, taper: [0, 0.3] });
}

// 铜镜：bagua 八卦、face 镜面颜色、mount 镜里画山
function mirror({ x = 50, y = 50, r = 34, face = '200,220,224', bagua = 0, mount = 0, eye = 0 } = {}) {
  glow(x, y, r * 1.35, face, 0.35);
  circ(x, y, r, mat('bronze', x - r, y - r, x + r, y + r));
  for (let i = 0; i < 36; i++) {
    const [px, py] = A.pol([x, y], i * 10, r * 0.88);
    circ(px, py, 0.9, 'rgba(60,40,18,.6)');
  }
  const fg = g.createRadialGradient(P(x - r * 0.3), P(y - r * 0.35), 0, P(x), P(y), P(r * 0.76));
  fg.addColorStop(0, 'rgba(255,255,252,1)');
  fg.addColorStop(0.45, `rgba(${face},1)`);
  fg.addColorStop(1, `rgba(${face.split(',').map((v) => Math.round(v * 0.6)).join(',')},1)`);
  circ(x, y, r * 0.76, fg);
  if (mount) {
    fill(spl([[x - r * 0.7, y + r * 0.3], [x - r * 0.3, y - r * 0.25], [x - r * 0.05, y + r * 0.05], [x + r * 0.25, y - r * 0.4], [x + r * 0.7, y + r * 0.3]], 5).concat([[x + r * 0.7, y + r * 0.6], [x - r * 0.7, y + r * 0.6]]), 'rgba(60,96,90,.55)');
  }
  if (eye) {
    fill(ell(x, y, r * 0.42, r * 0.18), 'rgba(250,240,200,.9)');
    circ(x, y, r * 0.15, 'rgba(181,48,31,.9)');
    circ(x, y, r * 0.06, 'rgba(20,10,8,.95)');
  }
  // 斜一道高光
  g.save();
  path(ell(x, y, r * 0.76, r * 0.76));
  g.clip();
  fill([[x - r, y + r * 0.1], [x + r * 0.2, y - r], [x + r * 0.45, y - r], [x - r, y + r * 0.45]], 'rgba(255,255,255,.35)');
  g.restore();
  outline(ell(x, y, r, r), 1.6, 0.85);
  outline(ell(x, y, r * 0.76, r * 0.76), 1, 0.6);
  if (bagua) {
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      for (let k = 0; k < 3; k++) {
        const c = A.pol([x, y], a, r * (0.8 + k * 0.06) + 1);
        const t0 = A.pol(c, a + 90, 3.4),
          t1 = A.pol(c, a - 90, 3.4);
        const broken = ((i >> k) & 1) === 1;
        if (broken) {
          line([t0, A.pol(c, a + 90, 0.7)], 1.2, 0.9, '40,24,10');
          line([A.pol(c, a - 90, 0.7), t1], 1.2, 0.9, '40,24,10');
        } else line([t0, t1], 1.2, 0.9, '40,24,10');
      }
    }
    useMotif(A, 'none', 'taiji', { x, y, r: r * 0.36 });
  } else circ(x, y, r * 0.1, mat('bronze', x - 4, y - 4, x + 4, y + 4));
}
function gourd({ x = 50, y = 50, s = 1, m = 'gold', c = '' } = {}) {
  const pts = spl([[x, y - 38 * s], [x + 9 * s, y - 30 * s], [x + 11 * s, y - 18 * s], [x + 5 * s, y - 8 * s], [x + 20 * s, y + 4 * s], [x + 22 * s, y + 20 * s], [x + 12 * s, y + 34 * s], [x, y + 37 * s], [x - 12 * s, y + 34 * s], [x - 22 * s, y + 20 * s], [x - 20 * s, y + 4 * s], [x - 5 * s, y - 8 * s], [x - 11 * s, y - 18 * s], [x - 9 * s, y - 30 * s], [x, y - 38 * s]], 6);
  fill(pts, mat(m, x - 22 * s, y - 30 * s, x + 22 * s, y + 30 * s));
  if (c) fill(pts, `rgba(${c},.35)`);
  outline(pts, 1.4, 0.8);
  fill(ell(x - 8 * s, y + 10 * s, 5 * s, 10 * s), 'rgba(255,250,230,.35)');
  B([[x - 6 * s, y - 9 * s], [x + 6 * s, y - 9 * s]], 2.6 * s, { color: '181,48,31', a: 0.95, taper: [0, 0] });
  tassel(x + 5 * s, y - 9 * s, 22 * s);
  B([[x, y - 37 * s], [x + 2 * s, y - 44 * s], [x + 6 * s, y - 46 * s]], 2 * s, { color: '70,46,24', a: 0.95, taper: [0, 0.3] });
}
function bell({ x = 50, y = 52, s = 1, m = 'bronze', big = 0 } = {}) {
  const w = (big ? 26 : 18) * s,
    h = (big ? 40 : 30) * s;
  const top = y - h / 2,
    bot = y + h / 2;
  if (big) glow(x, y, w * 2, '255,220,150', 0.35);
  const pts = spl([[x - w, bot], [x - w * 0.85, bot - h * 0.3], [x - w * 0.7, top + h * 0.25], [x - w * 0.45, top + 2], [x, top - 1], [x + w * 0.45, top + 2], [x + w * 0.7, top + h * 0.25], [x + w * 0.85, bot - h * 0.3], [x + w, bot]], 6);
  fill(pts.concat([[x + w, bot + 2 * s], [x - w, bot + 2 * s]]), mat(m, x - w, top, x + w, bot));
  outline(pts.concat([[x + w, bot + 2 * s], [x - w, bot + 2 * s]]), 1.3, 0.8);
  for (let i = 1; i <= (big ? 3 : 2); i++) {
    const yy = top + (h * i) / (big ? 4 : 3);
    const ww = w * (0.55 + (i / 4) * 0.4);
    line(spl([[x - ww, yy], [x, yy + 2 * s], [x + ww, yy]], 4), 1, 0.55);
  }
  if (big)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) circ(x - w * 0.5 + i * w * 0.5, top + h * 0.35 + j * 3.6 * s, 1.2 * s, 'rgba(60,40,18,.6)');
  // 钮
  B([[x - 5 * s, top], [x - 5 * s, top - 7 * s], [x + 5 * s, top - 7 * s], [x + 5 * s, top]], 2.2 * s, { color: '90,64,30', a: 0.95, taper: [0, 0] });
  if (!big) {
    circ(x, bot + 4 * s, 3 * s, mat(m, x - 3, bot, x + 3, bot + 7));
    tassel(x - w * 0.2, top - 6 * s, 16 * s, '120,60,160');
  }
  fill(ell(x - w * 0.45, y, w * 0.12, h * 0.3), 'rgba(255,250,230,.3)');
}
function pagoda({ x = 50, y = 90, s = 1, m = 'gold', tiers = 7 } = {}) {
  let yy = y;
  for (let i = 0; i < tiers; i++) {
    const w = (16 - i * 1.6) * s,
      h = (9 - i * 0.5) * s;
    fill([[x - w * 0.72, yy], [x + w * 0.72, yy], [x + w * 0.72, yy - h], [x - w * 0.72, yy - h]], mat(m, x - w, yy - h, x + w, yy));
    for (let k = -1; k <= 1; k++) fill([[x + k * w * 0.36 - 1.4 * s, yy - h * 0.15], [x + k * w * 0.36 + 1.4 * s, yy - h * 0.15], [x + k * w * 0.36 + 1.4 * s, yy - h * 0.7], [x + k * w * 0.36 - 1.4 * s, yy - h * 0.7]], 'rgba(40,24,10,.75)');
    const ey = yy - h;
    const eave = spl([[x - w * 1.2, ey + 2.4 * s], [x - w * 0.8, ey - 0.4 * s], [x, ey - 1.6 * s], [x + w * 0.8, ey - 0.4 * s], [x + w * 1.2, ey + 2.4 * s]], 4);
    fill(eave.concat([[x + w * 0.9, ey + 0.6 * s], [x - w * 0.9, ey + 0.6 * s]]), 'rgba(40,30,20,.95)');
    circ(x - w * 1.2, ey + 3 * s, 0.9 * s, 'rgba(230,190,90,.9)');
    circ(x + w * 1.2, ey + 3 * s, 0.9 * s, 'rgba(230,190,90,.9)');
    yy = ey - 1.5 * s;
  }
  B([[x, yy], [x, yy - 10 * s]], 1.6 * s, { color: '200,160,60', a: 0.95, taper: [0, 0.3] });
  for (let i = 0; i < 3; i++) circ(x, yy - 2 * s - i * 3 * s, (2 - i * 0.4) * s, 'rgba(220,180,80,.95)');
  glow(x, yy - 12 * s, 9 * s, '255,230,160', 0.7);
}
function lamp({ x = 50, y = 74, s = 1, stars = 0 } = {}) {
  if (stars) {
    const pts = [[18, 30], [28, 24], [38, 26], [46, 20], [58, 12], [72, 16], [80, 8]];
    line(pts, 0.6, 0.4, '230,200,120');
    for (const [px, py] of pts) {
      glow(px, py, 5, '255,230,160', 0.7);
      circ(px, py, 1.4, 'rgba(255,250,230,1)');
    }
  }
  glow(x, y - 22 * s, 18 * s, '255,190,90', 0.6);
  fill(spl([[x - 3 * s, y - 18 * s], [x - 2.4 * s, y - 25 * s], [x, y - 32 * s], [x + 2.4 * s, y - 25 * s], [x + 3 * s, y - 18 * s]], 5), 'rgba(255,200,90,.95)');
  fill(spl([[x - 1.4 * s, y - 18 * s], [x, y - 25 * s], [x + 1.4 * s, y - 18 * s]], 4), 'rgba(255,250,220,.95)');
  const bowl = spl([[x - 14 * s, y - 18 * s], [x - 9 * s, y - 11 * s], [x, y - 9 * s], [x + 9 * s, y - 11 * s], [x + 14 * s, y - 18 * s]], 5);
  fill(bowl, mat('bronze', x - 14, y - 18, x + 14, y - 9));
  outline(bowl, 1.1, 0.75);
  fill([[x - 2.4 * s, y - 10 * s], [x + 2.4 * s, y - 10 * s], [x + 3 * s, y + 4 * s], [x - 3 * s, y + 4 * s]], mat('bronze', x - 3, 0, x + 3, 0));
  fill(ell(x, y + 6 * s, 11 * s, 4 * s), mat('bronze', x - 11, y, x + 11, y + 8));
  outline(ell(x, y + 6 * s, 11 * s, 4 * s), 1, 0.7);
}
function pearl({ x = 50, y = 50, r = 20, c = '120,180,230', rays = 1 } = {}) {
  glow(x, y, r * 2.4, c, 0.55);
  if (rays) for (let k = 0; k < 16; k++) line([A.pol([x, y], k * 22.5, r * 1.25), A.pol([x, y], k * 22.5, r * (k % 2 ? 1.7 : 2.1))], 0.8, 0.5, c);
  const gr = g.createRadialGradient(P(x - r * 0.35), P(y - r * 0.4), 0, P(x), P(y), P(r));
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, `rgba(${c},1)`);
  gr.addColorStop(1, `rgba(${c.split(',').map((v) => Math.round(v * 0.55)).join(',')},1)`);
  circ(x, y, r, gr);
  fill(ell(x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.15), 'rgba(255,255,255,.8)');
}
function scroll({ x = 50, y = 50, s = 1, draw = 'mount' } = {}) {
  const w = 32 * s,
    h = 24 * s;
  fill([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], 'rgba(240,226,190,1)');
  fill([[x - w, y - h], [x + w, y - h], [x + w, y - h + 4 * s], [x - w, y - h + 4 * s]], 'rgba(120,70,40,.5)');
  fill([[x - w, y + h - 4 * s], [x + w, y + h - 4 * s], [x + w, y + h], [x - w, y + h]], 'rgba(120,70,40,.5)');
  if (draw === 'mount') {
    fill(spl([[x - w * 0.9, y + h * 0.6], [x - w * 0.5, y - h * 0.3], [x - w * 0.2, y + h * 0.1], [x + w * 0.2, y - h * 0.55], [x + w * 0.55, y], [x + w * 0.9, y + h * 0.6]], 5), 'rgba(70,110,90,.75)');
    line(spl([[x - w * 0.9, y + h * 0.75], [x - w * 0.2, y + h * 0.5], [x + w * 0.4, y + h * 0.8], [x + w * 0.9, y + h * 0.55]], 5), 1.6, 0.6, '70,110,150');
  } else if (draw === 'beast') {
    const b = [[x - w * 0.6, y + h * 0.4], [x - w * 0.3, y - h * 0.1], [x + w * 0.1, y - h * 0.2], [x + w * 0.4, y - h * 0.5], [x + w * 0.55, y - h * 0.3], [x + w * 0.45, y + h * 0.1], [x + w * 0.5, y + h * 0.5]];
    line(b, 2.4, 0.85);
    line([[x + w * 0.4, y - h * 0.5], [x + w * 0.3, y - h * 0.75]], 1.4, 0.85);
    circ(x + w * 0.45, y - h * 0.35, 1.2, 'rgba(181,48,31,1)');
    for (let i = 0; i < 4; i++) line([[x - w * 0.5 + i * w * 0.25, y + h * 0.3], [x - w * 0.52 + i * w * 0.25, y + h * 0.6]], 1.2, 0.8);
  } else if (draw === 'dots') {
    // 河图：一二三四五，黑白点连线
    const L = [[0, -1, 1, 0], [0, 1, 2, 1], [-1, 0, 3, 0], [1, 0, 4, 1], [0, 0, 5, 0]];
    for (const [dx, dy, n, white] of L) {
      const cx = x + dx * w * 0.5,
        cy = y + dy * h * 0.5;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push([cx + (i - (n - 1) / 2) * 5 * s * (dy ? 1 : 0), cy + (i - (n - 1) / 2) * 5 * s * (dy ? 0 : 1)]);
      if (n > 1) line(pts, 0.7, 0.7);
      for (const [px, py] of pts) {
        circ(px, py, 2 * s, white ? 'rgba(255,252,240,1)' : 'rgba(28,26,23,.95)');
        if (white) outline(ell(px, py, 2 * s, 2 * s, 0, 360, 10), 0.6, 0.8);
      }
    }
  }
  outline([[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], 1, 0.6);
  for (const sx of [-1, 1]) {
    fill([[x + sx * w - 2.4 * s, y - h - 3 * s], [x + sx * w + 2.4 * s, y - h - 3 * s], [x + sx * w + 2.4 * s, y + h + 3 * s], [x + sx * w - 2.4 * s, y + h + 3 * s]], mat('wood', x + sx * w - 3, 0, x + sx * w + 3, 0));
    circ(x + sx * w, y - h - 4 * s, 2.6 * s, 'rgba(200,160,70,1)');
    circ(x + sx * w, y + h + 4 * s, 2.6 * s, 'rgba(200,160,70,1)');
  }
}
function sword(o = {}) {
  useMotif(A, o.el || 'metal', 'sword', { x: 50, y: 50, a: -45, l: 92, ...o });
}
function stones() {
  const C = [['59,125,85', 38, 64], ['194,60,36', 60, 66], ['166,107,42', 50, 48], ['200,170,60', 34, 44], ['43,95,146', 64, 44]];
  for (const [c, x, y] of C) {
    const r = 11;
    const pts = A.spline(
      Array.from({ length: 9 }, (_, i) => A.pol([x, y], i * 40 + rr(-8, 8), r * rr(0.82, 1.08))).concat([]),
      5
    );
    fill(pts, `rgba(${c},.95)`);
    fill(ell(x - 3, y - 4, 4, 2.4), 'rgba(255,255,255,.35)');
    outline(pts, 1, 0.7);
  }
  glow(50, 54, 40, '255,240,200', 0.25);
}
function muyu() {
  const pts = spl([[22, 62], [24, 42], [40, 30], [60, 30], [76, 42], [80, 58], [70, 72], [50, 76], [30, 72]], 6);
  fill(pts, mat('red', 22, 30, 80, 76));
  outline(pts, 1.4, 0.85);
  line(spl([[30, 54], [50, 58], [72, 52]], 4), 2.6, 0.9, '40,8,4');
  for (let i = 0; i < 3; i++) line(spl([[38 + i * 9, 40], [42 + i * 9, 44], [38 + i * 9, 48]], 3), 0.9, 0.5, '255,200,150');
  circ(34, 42, 2.4, 'rgba(255,230,180,.9)');
  line([[60, 86], [86, 64]], 2.6, 0.95, '120,80,40');
  circ(86, 64, 4, mat('wood', 82, 60, 90, 68));
}
function toad() {
  glow(50, 56, 38, '255,220,120', 0.35);
  const body = spl([[24, 72], [22, 56], [32, 42], [50, 36], [68, 42], [78, 56], [76, 72], [50, 78]], 6);
  fill(body, mat('gold', 22, 36, 78, 78));
  outline(body, 1.4, 0.8);
  for (const sx of [-1, 1]) {
    circ(50 + sx * 12, 40, 6, mat('gold', 44, 34, 56, 46));
    circ(50 + sx * 12, 39, 2.4, 'rgba(30,20,10,.95)');
    circ(50 + sx * 12 - 0.8, 38.2, 0.8, 'rgba(255,255,255,.9)');
  }
  for (let i = 0; i < 9; i++) circ(rr(32, 68), rr(50, 70), rr(1.2, 2.4), 'rgba(120,80,20,.45)');
  // 口衔铜钱
  circ(50, 58, 7, mat('bronze', 43, 51, 57, 65));
  fill([[47.5, 55.5], [52.5, 55.5], [52.5, 60.5], [47.5, 60.5]], 'rgba(40,24,10,.95)');
  for (const sx of [-1, 1]) fill(ell(50 + sx * 24, 76, 8, 3.5), mat('gold', 40, 72, 60, 80));
  fill(ell(50, 82, 6, 3), mat('gold', 44, 79, 56, 85));
}
function fur() {
  const pts = spl([[50, 16], [66, 22], [72, 40], [82, 74], [66, 86], [50, 80], [34, 86], [18, 74], [28, 40], [34, 22]], 6);
  fill(pts, mat('red', 18, 16, 82, 86));
  glow(50, 56, 34, '255,140,60', 0.4);
  for (let i = 0; i < 46; i++) {
    const x = rr(26, 74),
      y = rr(26, 82);
    line([[x, y], [x + rr(-2, 2), y + rr(4, 8)]], 0.8, 0.5, '255,200,150');
  }
  line(spl([[38, 24], [50, 30], [62, 24]], 4), 3, 0.95, '250,236,210');
  outline(pts, 1.4, 0.8);
}
function coins() {
  line([[22, 80], [80, 18]], 1.2, 0.9, '181,48,31');
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x = 26 + t * 50,
      y = 76 - t * 54;
    circ(x, y, 7.4, mat('bronze', x - 7, y - 7, x + 7, y + 7));
    outline(ell(x, y, 7.4, 7.4, 0, 360, 14), 0.8, 0.7);
    fill([[x - 2.2, y - 2.2], [x + 2.2, y - 2.2], [x + 2.2, y + 2.2], [x - 2.2, y + 2.2]], 'rgba(40,24,10,.95)');
  }
  fill([[16, 84], [24, 76], [30, 82], [22, 90]], mat('wood', 16, 76, 30, 90));
  tassel(18, 86, 14);
}
function peachSword() {
  B([[24, 80], [78, 22]], [7, 6, 0], { color: '150,92,52', a: 1, taper: [0, 0.12], min: 0.2 });
  B([[24, 80], [78, 22]], [1.2, 0], { color: '90,50,24', a: 0.7, taper: [0, 0.2] });
  B([[20, 72], [32, 86]], 3.4, { color: '90,56,30', a: 1, taper: [0, 0] });
  B([[24, 80], [14, 92]], 4, { color: '60,36,20', a: 1, taper: [0, 0] });
  // 剑身上贴一道黄符
  fill([[48, 46], [56, 38], [62, 44], [54, 52]], 'rgba(236,204,96,.98)');
  line([[52, 44], [57, 45]], 1, 0.9, '181,48,31');
  tassel(14, 92, 10);
}
function wheel() {
  glow(50, 52, 42, '255,150,60', 0.45);
  useMotif(A, 'fire', 'flame', { x: 50, y: 88, s: 0.75, n: 5 });
  for (const r of [26, 18]) outline(ell(50, 52, r, r, 0, 360, 24), r > 20 ? 3 : 1.6, 0.9, r > 20 ? '200,140,40' : '120,80,30');
  for (let k = 0; k < 8; k++) line([A.pol([50, 52], k * 45, 6), A.pol([50, 52], k * 45, 25)], 1.6, 0.85, '150,100,40');
  circ(50, 52, 6, mat('gold', 44, 46, 56, 58));
  for (let k = 0; k < 6; k++) {
    const p0 = A.pol([50, 52], k * 60, 28);
    B([p0, A.pol(p0, k * 60 + 60, 8), A.pol(p0, k * 60 + 20, 14)], [2.4, 1.4, 0], { color: '230,110,40', a: 0.85, taper: [0, 0.5] });
  }
}
function rope() {
  for (let i = 0; i < 4; i++) outline(ell(50, 50 + i * 2, 26 - i * 2, 14 - i, 0, 360, 22), 3.4, 0.95, i % 2 ? '200,150,50' : '230,184,80');
  for (let i = 0; i < 18; i++) {
    const [px, py] = A.pol([50, 52], i * 20, 24);
    line([A.pol([px, py], i * 20 + 50, 1.6), A.pol([px, py], i * 20 - 130, 1.6)], 0.6, 0.6, '120,80,20');
  }
  B([[72, 54], [80, 66], [76, 80], [84, 88]], 3.2, { color: '220,170,70', a: 0.95, taper: [0, 0.4] });
  glow(50, 50, 36, '255,220,140', 0.3);
}
function basin() {
  glow(50, 46, 40, '255,210,100', 0.5);
  for (let i = 0; i < 5; i++) {
    const x = 32 + i * 9,
      y = 40 - Math.abs(i - 2) * 4;
    const ing = spl([[x - 6, y + 4], [x - 7, y - 1], [x - 3, y + 1], [x, y - 4], [x + 3, y + 1], [x + 7, y - 1], [x + 6, y + 4]], 4);
    fill(ing, mat('gold', x - 7, y - 4, x + 7, y + 4));
    outline(ing, 0.8, 0.6);
  }
  for (let i = 0; i < 4; i++) circ(rr(30, 70), rr(40, 50), 3, mat('bronze', 0, 36, 0, 54));
  const b = spl([[18, 48], [24, 66], [36, 76], [50, 78], [64, 76], [76, 66], [82, 48]], 6);
  fill(b, mat('bronze', 18, 48, 82, 78));
  fill(ell(50, 48, 32, 6), 'rgba(90,60,24,1)');
  outline(ell(50, 48, 32, 6), 1.2, 0.8);
  outline(b, 1.3, 0.8);
  line(spl([[24, 60], [50, 66], [76, 60]], 4), 1, 0.5, '255,230,170');
  fill(ell(50, 82, 18, 3.5), mat('bronze', 32, 78, 68, 86));
}
function bag({ c = '120,70,140', taiji = 1 } = {}) {
  const pts = spl([[36, 34], [26, 50], [22, 68], [32, 82], [50, 86], [68, 82], [78, 68], [74, 50], [64, 34]], 6);
  fill(pts, `rgba(${c},1)`);
  fill(pts, mat('purple', 22, 34, 78, 86));
  g.globalAlpha = 0.5;
  fill(pts, `rgba(${c},1)`);
  g.globalAlpha = 1;
  outline(pts, 1.3, 0.8);
  // 收口
  fill(spl([[36, 34], [32, 24], [42, 28], [50, 20], [58, 28], [68, 24], [64, 34]], 4), `rgba(${c},1)`);
  B([[36, 34], [64, 34]], 3, { color: '220,170,70', a: 1, taper: [0, 0] });
  tassel(60, 34, 18, '220,170,70');
  if (taiji) useMotif(A, 'none', 'taiji', { x: 50, y: 62, r: 12 });
}
function staff() {
  B([[30, 92], [62, 14]], [5, 4], { color: '110,72,40', a: 1, taper: [0, 0], min: 1 });
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const [x, y] = [30 + 32 * t, 92 - 78 * t];
    line([A.pol([x, y], 112, 3.4), A.pol([x, y], -68, 3.4)], 1.6, 0.9, '60,36,18');
  }
  for (let k = 0; k < 3; k++) outline(ell(64 + k * 4, 14 + k * 2, 5, 5, 0, 360, 12), 1.4, 0.95, '210,170,70');
  glow(64, 14, 14, '255,230,160', 0.5);
}
function ribbon() {
  for (let k = 0; k < 2; k++) {
    const o = k * 12;
    const pts = spl([[12, 70 - o], [26, 46 - o], [44, 60 - o], [60, 34 - o], [78, 46 - o], [90, 24 - o]], 7);
    for (let i = 0; i < pts.length - 1; i++) {
      const w = 7 - Math.abs(i / pts.length - 0.5) * 6;
      B([pts[i], pts[i + 1]], w, { color: k ? '220,80,60' : '181,48,31', a: 0.92, taper: [0, 0] });
    }
    line(pts, 0.6, 0.4, '255,220,200');
  }
  glow(50, 46, 30, '255,120,90', 0.25);
}
function zhao() {
  glow(50, 54, 42, '255,140,60', 0.5);
  useMotif(A, 'fire', 'flame', { x: 50, y: 92, s: 0.7, n: 5 });
  const dome = spl([[18, 80], [20, 56], [30, 36], [50, 26], [70, 36], [80, 56], [82, 80]], 6);
  fill(dome.concat([[82, 82], [18, 82]]), mat('bronze', 18, 26, 82, 82));
  outline(dome, 1.4, 0.85);
  // 九龙：一圈盘绕的龙纹
  line(spl([[24, 70], [34, 52], [48, 62], [60, 44], [74, 56], [70, 74]], 6), 2.4, 0.8, '90,50,20');
  for (let i = 0; i < 9; i++) circ(26 + i * 6, 76, 1.4, 'rgba(255,200,90,.9)');
  circ(50, 24, 4, mat('gold', 46, 20, 54, 28));
}
function pillar() {
  const pts = [[32, 88], [30, 40], [36, 30], [42, 36], [48, 24], [56, 34], [62, 26], [70, 38], [68, 88]];
  fill(pts, mat('stone', 30, 24, 70, 88));
  outline(pts, 1.4, 0.85);
  line([[46, 26], [50, 48], [44, 62], [52, 86]], 1, 0.75);
  for (let i = 0; i < 12; i++) line([[rr(34, 66), rr(40, 84)], [rr(34, 66), rr(40, 84)]], 0.5, 0.25);
  glow(50, 30, 18, '200,220,255', 0.35);
}
function dou() {
  glow(50, 50, 40, '255,210,100', 0.55);
  const pts = [[24, 30], [76, 30], [66, 78], [34, 78]];
  fill(pts, mat('gold', 24, 30, 76, 78));
  outline(pts, 1.4, 0.85);
  fill(ell(50, 30, 26, 5), 'rgba(110,70,10,1)');
  outline(ell(50, 30, 26, 5), 1.2, 0.85);
  for (let i = 0; i < 3; i++) line(spl([[30 + i * 2, 44 + i * 10], [50, 46 + i * 10], [70 - i * 2, 44 + i * 10]], 4), 0.9, 0.55, '120,80,20');
  glow(50, 28, 14, '255,250,220', 0.8);
}
function scale() {
  glow(50, 50, 40, '120,220,200', 0.4);
  const pts = spl([[50, 14], [74, 26], [80, 52], [66, 78], [50, 88], [34, 78], [20, 52], [26, 26]], 6);
  const gr = g.createLinearGradient(P(20), P(14), P(80), P(88));
  gr.addColorStop(0, '#2a6a6a');
  gr.addColorStop(0.35, '#8fe0d0');
  gr.addColorStop(0.55, '#3f9a9a');
  gr.addColorStop(0.75, '#c8f4e8');
  gr.addColorStop(1, '#1e4a52');
  fill(pts, gr);
  outline(pts, 1.4, 0.85);
  for (let i = 0; i < 4; i++) line(spl([[34 + i * 3, 30 + i * 12], [50, 36 + i * 12], [66 - i * 3, 30 + i * 12]], 4), 0.9, 0.45, '230,255,250');
}
function ruyi() {
  B([[26, 84], [40, 66], [56, 50], [66, 36]], [5, 4.4, 4], { color: '90,150,110', a: 1, taper: [0, 0] });
  B([[26, 84], [40, 66], [56, 50], [66, 36]], [1, 1], { color: '210,250,220', a: 0.5, taper: [0.1, 0.1] });
  // 灵芝云头
  const head = spl([[58, 34], [56, 22], [66, 14], [78, 18], [84, 28], [78, 40], [68, 42]], 6);
  fill(head, mat('jade', 56, 14, 84, 42));
  outline(head, 1.3, 0.85);
  line(spl([[64, 24], [70, 20], [76, 26], [70, 32]], 4), 1, 0.6, '30,70,50');
  circ(44, 62, 4, mat('jade', 40, 58, 48, 66));
  tassel(26, 84, 14);
}
function nuwa() {
  glow(50, 52, 44, '255,240,200', 0.55);
  const pts = spl(Array.from({ length: 9 }, (_, i) => A.pol([50, 52], i * 40 + 10, 26 * (i % 2 ? 0.86 : 1.05))), 6);
  const gr = g.createLinearGradient(P(26), P(28), P(76), P(78));
  ['#3b7d55', '#c23c24', '#d8a83c', '#e8e2cc', '#2b5f92'].forEach((c, i) => gr.addColorStop(i / 4, c));
  fill(pts, gr);
  fill(ell(42, 42, 9, 5), 'rgba(255,255,255,.4)');
  outline(pts, 1.4, 0.8);
}
function axe() {
  glow(56, 40, 36, '255,230,170', 0.35);
  B([[28, 92], [70, 18]], 4, { color: '110,72,40', a: 1, taper: [0, 0], min: 1 });
  const blade = spl([[60, 22], [74, 10], [90, 18], [92, 40], [78, 48], [66, 38]], 6);
  fill(blade, mat('silver', 60, 10, 92, 48));
  outline(blade, 1.4, 0.85);
  line(spl([[74, 12], [90, 20], [90, 40], [78, 46]], 4), 1.6, 0.7, '255,255,255');
  for (let i = 0; i < 3; i++) line([[40 + i * 4, 70 - i * 7], [44 + i * 4, 72 - i * 7]], 1.6, 0.9, '200,160,70');
}
function qin() {
  const pts = [[14, 64], [80, 22], [88, 34], [22, 76]];
  fill(pts, mat('wood', 14, 22, 88, 76));
  outline(pts, 1.4, 0.85);
  for (let i = 0; i < 7; i++) {
    const t = 0.16 + i * 0.11;
    line([[16 + 4 * t + 2, 66 + 8 * t + (i - 3) * 0.2], [84 + (i - 3) * 0.3, 28 + 6 * t]], 0.45, 0.7, '250,240,210');
  }
  for (let i = 0; i < 13; i++) circ(26 + i * 4.6, 64 - i * 2.9, 0.9, 'rgba(255,250,230,.9)');
  tassel(84, 32, 16, '120,160,120');
}
function scissors() {
  for (const k of [-1, 1]) {
    B([[50, 52], [50 + k * 10, 20], [50 + k * 6, 12]], [3.4, 2, 0], { color: '200,160,60', a: 1, taper: [0, 0.3] });
    outline(ell(50 + k * 12, 70, 8, 10, 0, 360, 16), 2.6, 0.95, '200,150,50');
  }
  circ(50, 52, 2.6, 'rgba(120,80,30,1)');
  line(spl([[16, 36], [30, 32], [42, 38]], 3), 1.1, 0.9, '181,48,31');
  line(spl([[58, 38], [70, 32], [86, 36]], 3), 1.1, 0.9, '181,48,31');
  glow(50, 30, 16, '255,240,200', 0.5);
}
function ring() {
  glow(50, 52, 34, '140,220,170', 0.4);
  outline(ell(50, 58, 20, 20, 0, 360, 24), 5, 1, '210,170,70');
  outline(ell(50, 58, 20, 20, 200, 300, 10), 1.4, 0.8, '255,240,200');
  const gem = spl([[40, 36], [50, 26], [60, 36], [50, 46]], 4);
  fill(gem, mat('jade', 40, 26, 60, 46));
  outline(gem, 1.1, 0.8);
}
function page() {
  const pts = [[24, 18], [74, 14], [78, 40], [72, 46], [80, 62], [74, 86], [28, 88], [22, 60], [28, 50]];
  fill(pts, 'rgba(230,206,150,1)');
  outline(pts, 1, 0.6);
  for (let i = 0; i < 5; i++) line([[66 - i * 9, 22], [66 - i * 9, 52 + (i % 2) * 8]], 1.4, 0.7);
  useMotif(A, 'fire', 'pill', { x: 48, y: 72, r: 5, c: 'e0a040', dish: 0 });
  for (let i = 0; i < 6; i++) circ(rr(28, 72), rr(20, 84), rr(2, 5), 'rgba(140,100,40,.18)');
}
function pouch() {
  const pts = spl([[50, 30], [70, 40], [76, 60], [64, 80], [50, 86], [36, 80], [24, 60], [30, 40]], 6);
  fill(pts, 'rgba(214,120,140,1)');
  fill(pts, mat('red', 24, 30, 76, 86));
  g.globalAlpha = 0.6;
  fill(pts, 'rgba(230,140,160,1)');
  g.globalAlpha = 1;
  outline(pts, 1.3, 0.8);
  useMotif(A, 'wood', 'blossom', { x: 50, y: 58, s: 0.45, c: 'f6d8e0' });
  B([[44, 30], [50, 16], [56, 30]], 1.6, { color: '220,170,70', a: 1, taper: [0, 0] });
  tassel(50, 84, 14, '220,170,70');
}
function horn() {
  const pts = spl([[22, 84], [26, 60], [40, 38], [60, 22], [80, 14], [70, 26], [52, 44], [40, 66], [38, 88]], 6);
  fill(pts, mat('ivory', 22, 14, 80, 88));
  outline(pts, 1.3, 0.8);
  for (let i = 0; i < 6; i++) line([[26 + i * 7, 74 - i * 9], [36 + i * 6, 78 - i * 10]], 0.8, 0.45, '120,100,60');
  glow(76, 18, 12, '200,240,255', 0.6);
}
function swordbox() {
  glow(50, 50, 40, '160,210,255', 0.35);
  const pts = [[18, 74], [70, 18], [84, 30], [32, 86]];
  fill(pts, mat('wood', 18, 18, 84, 86));
  outline(pts, 1.4, 0.85);
  line([[24, 76], [74, 22]], 0.8, 0.5, '220,180,120');
  for (const t of [0.25, 0.75]) {
    const x = 18 + 52 * t + 7,
      y = 74 - 56 * t + 6;
    fill([[x - 5, y - 1], [x + 1, y - 7], [x + 5, y - 3], [x - 1, y + 3]], mat('bronze', x - 5, y - 7, x + 5, y + 3));
  }
  // 露出的剑柄
  B([[72, 22], [86, 8]], 3, { color: '58,36,24', a: 1, taper: [0, 0] });
  B([[67, 18], [77, 28]], 3, { color: '160,118,40', a: 1, taper: [0, 0] });
  tassel(86, 8, 12, '43,95,146');
}
function vase() {
  glow(50, 60, 36, '140,220,160', 0.35);
  const pts = spl([[40, 26], [38, 34], [28, 48], [26, 66], [34, 82], [50, 86], [66, 82], [74, 66], [72, 48], [62, 34], [60, 26]], 6);
  fill(pts, mat('jade', 26, 26, 74, 86));
  outline(pts, 1.3, 0.8);
  fill(ell(50, 26, 11, 3), 'rgba(30,70,50,1)');
  line(spl([[30, 60], [50, 66], [70, 60]], 4), 1, 0.5, '220,250,230');
  useMotif(A, 'wood', 'sprout', { x: 50, y: 26, s: 0.7 });
}

// 法宝 → 画法

// ---------- 扩展法宝 ----------
// 香炉：三根香，青烟袅袅
function xianglu() {
  for (const [dx, h] of [[-7, 30], [0, 36], [7, 28]]) {
    B([[50 + dx, 58], [50 + dx * 1.1, 58 - h]], 1.4, { color: '150,90,50', a: 1, taper: [0, 0] });
    circ(50 + dx * 1.1, 58 - h, 1.6, 'rgba(230,80,40,.95)');
    B(spl([[50 + dx * 1.1, 56 - h], [46 + dx, 46 - h], [54 + dx, 38 - h], [48 + dx, 28 - h]], 5), 1.2, { color: '120,120,120', a: 0.4, taper: [0.2, 0.6] });
  }
  useMotif(A, 'earth', 'ding', { x: 50, y: 88, s: 1.05, fire: 0, lid: 0, smoke: 0 });
}
// 罗盘：木盘、刻度圈、红黑指针
function luopan() {
  circ(50, 52, 36, mat('wood', 14, 16, 86, 88));
  outline(ell(50, 52, 36, 36), 1.6, 0.85);
  for (const r of [29, 21, 13]) outline(ell(50, 52, r, r, 0, 360, 26), 0.9, 0.7, '40,24,10');
  for (let k = 0; k < 24; k++) line([A.pol([50, 52], k * 15, 22), A.pol([50, 52], k * 15, 28)], 0.7, 0.6, '40,24,10');
  for (let k = 0; k < 8; k++) circ(...A.pol([50, 52], k * 45 + 22, 17), 1.2, 'rgba(240,220,170,.9)');
  circ(50, 52, 10, 'rgba(236,226,200,1)');
  fill([A.pol([50, 52], -60, 12), A.pol([50, 52], 30, 2.2), A.pol([50, 52], 210, 2.2)], 'rgba(181,48,31,.98)');
  fill([A.pol([50, 52], 120, 12), A.pol([50, 52], 30, 2.2), A.pol([50, 52], 210, 2.2)], 'rgba(30,24,20,.95)');
  circ(50, 52, 1.8, mat('gold', 48, 50, 52, 54));
}
// 兽骨
function bone() {
  const knob = (x, y) => {
    circ(x - 4, y - 3, 7, mat('ivory', x - 11, y - 10, x + 3, y + 4));
    circ(x + 3, y + 4, 7, mat('ivory', x - 4, y - 3, x + 10, y + 11));
  };
  B([[30, 70], [70, 30]], [9, 7, 9], { color: '224,212,184', a: 1, taper: [0, 0], min: 1 });
  knob(26, 74);
  knob(74, 26);
  line([[34, 62], [62, 34]], 1, 0.35, '120,100,70');
  for (let i = 0; i < 4; i++) line([[40 + i * 6, 54 - i * 6], [43 + i * 6, 56 - i * 6]], 1, 0.6, '120,90,60');
}
// 寒玉：玉璧，周身寒气
function hanyu() {
  glow(50, 50, 44, '190,230,250', 0.5);
  useMotif(A, 'water', 'bi', { x: 50, y: 50, r: 30 });
  for (let i = 0; i < 10; i++) {
    const [x, y] = A.pol([50, 50], i * 36 + rr(-8, 8), rr(36, 44));
    line([[x - 2, y], [x + 2, y]], 0.8, 0.8, '220,240,255');
    line([[x, y - 2], [x, y + 2]], 0.8, 0.8, '220,240,255');
  }
}
// 打神鞭：竹节金鞭，二十一节
function dashen() {
  glow(58, 40, 30, '255,220,140', 0.35);
  for (let i = 0; i < 11; i++) {
    const t0 = i / 11,
      t1 = (i + 0.82) / 11;
    const p0 = [28 + 48 * t0, 82 - 64 * t0],
      p1 = [28 + 48 * t1, 82 - 64 * t1];
    B([p0, p1], [5.4 - i * 0.18, 5 - i * 0.18], { color: i % 2 ? '200,150,50' : '230,186,84', a: 1, taper: [0, 0], min: 1 });
    line([A.pol(p1, 53, 3.4), A.pol(p1, -127, 3.4)], 1.3, 0.9, '90,60,20');
  }
  B([[18, 94], [28, 82]], 5.6, { color: '120,70,36', a: 1, taper: [0, 0] });
  circ(28, 82, 4.2, mat('gold', 24, 78, 32, 86));
  tassel(17, 94, 12);
}
// 落宝金钱：生翅的金钱
function luobao() {
  glow(50, 50, 42, '255,220,120', 0.5);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const pts = spl([[50 + sx * 20, 48], [50 + sx * (30 + k * 3), 36 - k * 6], [50 + sx * (40 + k * 2), 40 - k * 5], [50 + sx * 24, 54]], 4);
      fill(pts, `rgba(250,244,226,${0.95 - k * 0.12})`);
      outline(pts, 0.8, 0.55);
    }
  }
  circ(50, 54, 20, mat('gold', 30, 34, 70, 74));
  outline(ell(50, 54, 20, 20), 1.4, 0.85);
  outline(ell(50, 54, 15, 15), 0.8, 0.6);
  fill([[45, 49], [55, 49], [55, 59], [45, 59]], 'rgba(60,36,10,.95)');
  for (const [dx, dy] of [[0, -10], [10, 0], [0, 10], [-10, 0]]) circ(50 + dx, 54 + dy, 1.5, 'rgba(110,70,20,.85)');
}
// 芭蕉扇：一片大叶，叶脉分明
function bajiao() {
  const leaf = spl([[50, 64], [30, 52], [22, 30], [34, 14], [50, 10], [66, 14], [78, 30], [70, 52]], 6);
  fill(leaf, mat('jade', 22, 10, 78, 64));
  outline(leaf, 1.3, 0.8);
  line([[50, 62], [50, 14]], 1.4, 0.7, '30,70,40');
  for (let i = 0; i < 6; i++) {
    const y = 54 - i * 7;
    line([[50, y], [36 - i, y - 8]], 0.9, 0.55, '30,70,40');
    line([[50, y], [64 + i, y - 8]], 0.9, 0.55, '30,70,40');
  }
  B([[50, 62], [50, 92]], [4, 3.4], { color: '140,96,50', a: 1, taper: [0, 0] });
  tassel(50, 92, 8);
}
// 剑穗：长剑配红穗
function jiansui() {
  useMotif(A, 'water', 'sword', { x: 54, y: 46, a: -55, l: 84 });
  tassel(30, 76, 22);
}
// 风火蒲团：草编蒲团，底下一圈火
function putuan() {
  glow(50, 62, 40, '255,150,60', 0.4);
  useMotif(A, 'fire', 'flame', { x: 50, y: 92, s: 0.7, n: 5 });
  const top = ell(50, 58, 32, 14);
  fill(top, mat('gold', 18, 44, 82, 72));
  outline(top, 1.3, 0.8);
  for (let r = 4; r < 30; r += 4) outline(ell(50, 58, r, r * 0.44, 0, 360, 22), 0.7, 0.45, '110,70,20');
  fill(ell(50, 64, 32, 10, 0, 180), 'rgba(140,90,30,.6)');
}
// 息壤：一抔会生长的土，冒出新芽
function xirang() {
  glow(50, 60, 38, '220,190,120', 0.35);
  const mound = spl([[18, 78], [26, 62], [40, 52], [56, 50], [72, 58], [82, 76], [50, 82]], 5);
  fill(mound, mat('wood', 18, 50, 82, 82));
  outline(mound, 1.2, 0.75);
  for (let i = 0; i < 14; i++) circ(rr(28, 74), rr(60, 78), rr(0.8, 1.8), 'rgba(60,36,16,.6)');
  useMotif(A, 'wood', 'sprout', { x: 50, y: 54, s: 0.7 });
}
// 三足金乌：红日里一只三足乌
function jinwu() {
  glow(50, 50, 46, '255,160,60', 0.6);
  circ(50, 50, 30, 'rgba(208,56,32,1)');
  circ(50, 50, 30, mat('red', 20, 20, 80, 80));
  g.globalAlpha = 0.6;
  circ(44, 42, 14, 'rgba(255,200,120,1)');
  g.globalAlpha = 1;
  const body = spl([[34, 54], [42, 46], [54, 44], [64, 48], [70, 44], [66, 52], [58, 58], [44, 60]], 4);
  fill(body, 'rgba(24,16,12,.95)');
  fill(spl([[46, 48], [52, 30], [62, 26], [58, 40], [54, 48]], 4), 'rgba(24,16,12,.95)');
  for (const dx of [-4, 0, 4]) line([[50 + dx, 59], [49 + dx, 68]], 1.2, 0.95, '24,16,12');
  circ(66, 47, 0.9, 'rgba(255,220,140,1)');
}
// 青鸟：西王母的信使
function qingniao() {
  glow(46, 50, 40, '140,200,230', 0.4);
  const body = spl([[30, 56], [38, 46], [52, 42], [62, 36], [70, 38], [66, 44], [58, 50], [48, 60], [36, 62]], 5);
  fill(body, mat('jade', 30, 36, 70, 62));
  fill(body, 'rgba(40,110,160,.55)');
  outline(body, 1.1, 0.75);
  fill(spl([[42, 50], [36, 30], [46, 18], [54, 34], [52, 46]], 4), 'rgba(52,128,180,.95)');
  outline(spl([[42, 50], [36, 30], [46, 18], [54, 34], [52, 46]], 4), 0.9, 0.6);
  for (let k = 0; k < 3; k++) B(spl([[34, 60], [24 - k * 2, 72 + k * 4], [14 - k * 3, 76 + k * 6], [10 - k * 2, 86 + k * 2]], 4), [2.6 - k * 0.4, 0.6], { color: k === 1 ? '200,60,40' : '52,128,180', a: 0.9, taper: [0, 0.4] });
  fill([[70, 38], [78, 39], [70, 41]], 'rgba(230,170,60,1)');
  circ(65, 38, 1, 'rgba(20,14,10,1)');
}
// 玄龟甲：六角纹龟甲
function xuangui() {
  const shell = ell(50, 52, 36, 30);
  fill(shell, mat('stone', 14, 22, 86, 82));
  fill(shell, 'rgba(30,70,56,.55)');
  outline(shell, 1.6, 0.85);
  const hex = (x, y, r) => {
    const pts = Array.from({ length: 6 }, (_, i) => A.pol([x, y], i * 60 + 30, r));
    fill(pts, 'rgba(20,40,32,.35)');
    outline(pts, 1, 0.75, '230,220,190');
  };
  hex(50, 52, 9);
  for (let k = 0; k < 6; k++) hex(...A.pol([50, 52], k * 60, 17), 8);
  glow(40, 38, 16, '255,255,240', 0.25);
}
// 夸父杖：桃木长杖，杖头开桃花
function kuafu() {
  B([[28, 94], [66, 12]], [5, 4], { color: '120,76,40', a: 1, taper: [0, 0], min: 1 });
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    line([A.pol([28 + 38 * t, 94 - 82 * t], 115, 3), A.pol([28 + 38 * t, 94 - 82 * t], -65, 3)], 1.2, 0.7, '60,36,18');
  }
  B(spl([[64, 18], [74, 14], [82, 20]], 3), 1.4, { color: '90,60,30', a: 0.9, taper: [0, 0.4] });
  for (const [x, y, r] of [[70, 12, 5], [80, 20, 4.4], [60, 22, 4]]) {
    for (let k = 0; k < 5; k++) circ(...A.pol([x, y], k * 72, r * 0.55), r * 0.5, 'rgba(240,150,170,.95)');
    circ(x, y, r * 0.25, 'rgba(200,60,60,1)');
  }
}
// 精卫石：衔石之鸟，下有海浪
function jingwei() {
  useMotif(A, 'water', 'wave', { x: 50, y: 82, s: 0.55 });
  const body = spl([[30, 44], [40, 36], [54, 36], [64, 30], [70, 32], [64, 40], [52, 48], [38, 50]], 5);
  fill(body, 'rgba(60,56,52,.95)');
  fill(spl([[40, 42], [34, 24], [44, 16], [52, 30], [50, 40]], 4), 'rgba(80,74,68,.95)');
  circ(66, 33, 1.6, 'rgba(250,250,250,1)');
  fill([[70, 32], [76, 34], [70, 35]], 'rgba(220,180,60,1)');
  const st = spl([[72, 38], [78, 37], [80, 42], [74, 45]], 3);
  fill(st, mat('stone', 70, 36, 80, 46));
  outline(st, 0.8, 0.7);
  for (const [x, l] of [[44, 50], [50, 49]]) line([[x, l], [x - 1, l + 6]], 1, 0.9, '200,60,40');
}

const RELIC = {
  benming: swordbox,
  zijin: () => useMotif(A, 'fire', 'ding', { x: 50, y: 80, s: 1.35, fire: 1, lid: 1, smoke: 0 }),
  qingmu: vase,
  zhaoyao: () => mirror({ eye: 1, face: '226,214,170' }),
  pingan: () => useMotif(A, 'wood', 'fu', { x: 50, y: 50, s: 1.05, a: -8 }),
  hulu: () => gourd({ m: 'gold', c: '200,130,40' }),
  tongqian: coins,
  yupei: () => useMotif(A, 'wood', 'bi', { x: 50, y: 42, r: 26 }),
  fenghuo: wheel,
  wuse: stones,
  muyu,
  jinchan: toad,
  bishui: () => pearl({ c: '96,160,220' }),
  huoshu: fur,
  taomu: peachSword,
  taijitu: () => {
    glow(50, 50, 44, '255,245,220', 0.4);
    useMotif(A, 'none', 'taiji', { x: 50, y: 50, r: 32 });
  },
  bagua: () => mirror({ bagua: 1, face: '210,200,170' }),
  hetu: () => scroll({ draw: 'dots' }),
  luoshu: () => {
    const sh = spl([[50, 16], [74, 26], [84, 50], [74, 76], [50, 86], [26, 76], [16, 50], [26, 26]], 6);
    fill(sh, mat('stone', 16, 16, 84, 86));
    outline(sh, 1.3, 0.85);
    const M = [4, 9, 2, 3, 5, 7, 8, 1, 6];
    for (let i = 0; i < 9; i++) {
      const cx = 32 + (i % 3) * 18,
        cy = 32 + Math.floor(i / 3) * 18;
      const n = M[i];
      for (let k = 0; k < n; k++) circ(cx + (k % 3 - 1) * 3.6 * (n > 1 ? 1 : 0), cy + (Math.floor(k / 3) - 1) * 3.6 * (n > 3 ? 1 : 0), 1.3, n % 2 ? 'rgba(255,250,235,1)' : 'rgba(20,16,12,1)');
    }
  },
  linglong: () => pagoda({ s: 1.05, m: 'gold' }),
  zijinling: () => bell({ m: 'purple', s: 1.3 }),
  kunxian: rope,
  jubao: basin,
  qiankun: () => bag({ c: '110,70,150' }),
  yeming: () => pearl({ c: '200,240,210', r: 18 }),
  jiujie: staff,
  huntian: ribbon,
  qixing: () => lamp({ stars: 1, y: 82 }),
  jiulong: zhao,
  baize: () => scroll({ draw: 'beast' }),
  buzhou: pillar,
  hunyuan: dou,
  longlin: scale,
  ruyi,
  yuqing: () => useMotif(A, 'water', 'fu', { x: 50, y: 50, s: 1.05, a: 6 }),
  nuwa,
  donghuang: () => bell({ big: 1, m: 'bronze', s: 1.2 }),
  kunlunjing: () => mirror({ mount: 1, face: '210,236,226' }),
  pangufu: axe,
  fuxiqin: qin,
  shennong: () => useMotif(A, 'wood', 'ding', { x: 50, y: 80, s: 1.35, fire: 0, lid: 1, smoke: 1 }),
  sheji: () => scroll({ draw: 'mount' }),
  haotian: () => pagoda({ s: 1.05, m: 'stone', tiers: 7 }),
  zhaocai: () => useMotif(A, 'metal', 'fu', { x: 50, y: 50, s: 1.05, a: -4 }),
  zhanyuan: scissors,
  chuwu: ring,
  danfang: page,
  gujian: () => sword({ el: 'metal' }),
  huxiang: pouch,
  baizedan: horn,
  xianglu,
  luopan,
  shougu: bone,
  hanyu,
  yaonang: () => bag({ c: '70,120,80', taiji: 0 }),
  dashen,
  luobao,
  yinyangjing: () => {
    mirror({ face: '226,226,220' });
    useMotif(A, 'none', 'taiji', { x: 50, y: 50, r: 13 });
  },
  bajiao,
  jiansui,
  putuan,
  xirang,
  jinwu,
  qingniao,
  xuangui,
  kuafu,
  jingwei,
};

const cache = new Map();
function paint(key, seed, px, fn) {
  if (cache.has(key)) return cache.get(key);
  const c = inkCanvas(px, px, seed, (api) => {
    A = api;
    g = api.g;
    K = api.K;
    fn();
  });
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}
export function hasRelicArt(id) {
  return id in RELIC;
}
export function relicArt(id, px = 128) {
  if (!RELIC[id]) return null;
  return paint('r_' + id + px, hashStr('relic' + id), px, RELIC[id]);
}
// 丹药：葫芦（丹）或一道符（符、散），颜色按药性
export function potionArt(id, color, px = 112) {
  const c = color.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)).join(',');
  return paint('p_' + id + px, hashStr('pot' + id), px, () => {
    if (/fu|符/.test(id) || id === 'leihuo' || id === 'dundi') {
      glow(50, 50, 40, rgb, 0.4);
      useMotif(A, 'none', 'fu', { x: 50, y: 52, s: 1, a: -6 });
    } else if (id === 'huodu' || id === 'huadie' || id === 'liliang') {
      // 散：一只小纸包，开口洒出药粉
      glow(50, 56, 36, rgb, 0.4);
      const pk = spl([[26, 62], [40, 34], [62, 30], [76, 58], [62, 80], [38, 82]], 6);
      fill(pk, 'rgba(232,214,170,1)');
      outline(pk, 1.2, 0.75);
      line(spl([[40, 34], [52, 48], [62, 30]], 3), 1, 0.6);
      for (let i = 0; i < 30; i++) circ(rr(40, 64), rr(14, 34), rr(0.8, 2), `rgba(${rgb},${rr(0.5, 1)})`);
      B([[30, 70], [70, 70]], 2.4, { color: '181,48,31', a: 0.9, taper: [0, 0] });
    } else {
      // 丹：瓷瓶，瓶口一颗丹
      glow(50, 56, 40, rgb, 0.45);
      const bt = spl([[42, 30], [40, 38], [28, 50], [26, 66], [34, 80], [50, 84], [66, 80], [74, 66], [72, 50], [60, 38], [58, 30]], 6);
      const gr = g.createLinearGradient(P(26), 0, P(74), 0);
      gr.addColorStop(0, `rgba(${rgb.split(',').map((v) => Math.round(v * 0.55)).join(',')},1)`);
      gr.addColorStop(0.38, `rgba(${rgb},1)`);
      gr.addColorStop(0.5, 'rgba(255,252,240,1)');
      gr.addColorStop(0.62, `rgba(${rgb},1)`);
      gr.addColorStop(1, `rgba(${rgb.split(',').map((v) => Math.round(v * 0.5)).join(',')},1)`);
      fill(bt, gr);
      outline(bt, 1.3, 0.8);
      fill([[36, 54], [64, 54], [64, 70], [36, 70]], 'rgba(244,232,200,.95)');
      outline([[36, 54], [64, 54], [64, 70], [36, 70]], 0.8, 0.6);
      line([[50, 57], [50, 67]], 2, 0.85, '181,48,31');
      fill([[44, 22], [56, 22], [58, 31], [42, 31]], 'rgba(150,40,24,1)');
      B([[42, 31], [58, 31]], 2, { color: '220,170,70', a: 1, taper: [0, 0] });
      tassel(57, 31, 14);
    }
  });
}

// 卡牌奖励：一卷系着红绳的符箓卷轴
export function scrollArt(px = 112) {
  return paint('scroll' + px, 77, px, () => {
    glow(50, 54, 40, '255,230,170', 0.35);
    const body = [[22, 34], [78, 34], [78, 70], [22, 70]];
    fill(body, mat('ivory', 22, 34, 78, 70));
    for (let i = 0; i < 4; i++) line([[30 + i * 3, 40 + i * 8], [70 - i * 2, 40 + i * 8]], 0.7, 0.3, '120,90,50');
    outline(body, 1, 0.6);
    for (const sx of [22, 78]) {
      fill(ell(sx, 52, 5, 19, 0, 360, 20), mat('wood', sx - 5, 0, sx + 5, 0));
      outline(ell(sx, 52, 5, 19, 0, 360, 20), 1, 0.7);
      circ(sx, 31, 3.2, 'rgba(200,160,70,1)');
      circ(sx, 73, 3.2, 'rgba(200,160,70,1)');
    }
    B([[50, 33], [50, 71]], 3.4, { color: '181,48,31', a: 1, taper: [0, 0] });
    fill([[44, 46], [56, 46], [56, 58], [44, 58]], 'rgba(168,38,24,1)');
    outline([[45.5, 47.5], [54.5, 47.5], [54.5, 56.5], [45.5, 56.5]], 0.6, 0.9, '250,236,214');
    tassel(52, 70, 18);
  });
}
