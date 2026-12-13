// 程序化美术：宣纸纹理、水墨山水、卡面晕染、圆相笔触
import { EL } from '../core/elements.js';
import { hashStr } from '../core/rng.js';

// 生成结果缓存（LRU）：山水大图约 300KB/张只留 6 张，其余小图留 160 张，避免长局内存无限增长
const LIMIT = { ls: 6, other: 160 };
const lru = { ls: new Map(), other: new Map() };
const bucket = (k) => (k.startsWith('ls_') ? 'ls' : 'other');
const cache = {
  has: (k) => lru[bucket(k)].has(k),
  get(k) {
    const m = lru[bucket(k)];
    const v = m.get(k);
    m.delete(k);
    m.set(k, v);
    return v;
  },
  set(k, v) {
    const b = bucket(k);
    const m = lru[b];
    m.set(k, v);
    while (m.size > LIMIT[b]) m.delete(m.keys().next().value);
  },
};
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
// 1D 分形噪声
function noise1(seed) {
  const r = rand(seed);
  const pts = Array.from({ length: 512 }, () => r());
  const v = (x) => {
    const i = Math.floor(x),
      f = x - i;
    const a = pts[((i % 512) + 512) % 512],
      b = pts[(((i + 1) % 512) + 512) % 512];
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
  return (x, oct = 5) => {
    let s = 0,
      amp = 1,
      fr = 1,
      norm = 0;
    for (let o = 0; o < oct; o++) {
      s += v(x * fr) * amp;
      norm += amp;
      amp *= 0.5;
      fr *= 2.03;
    }
    return s / norm;
  };
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- 宣纸纹理（可平铺） ----------
export function paperTexture(dark = false) {
  const key = 'paper' + dark;
  if (cache.has(key)) return cache.get(key);
  const S = 256;
  const c = canvas(S, S),
    g = c.getContext('2d');
  const r = rand(dark ? 77 : 7);
  g.fillStyle = dark ? '#1d1c1a' : '#efe5cf';
  g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S),
    d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * (dark ? 10 : 14);
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n * 0.9;
  }
  g.putImageData(img, 0, 0);
  // 纤维
  for (let i = 0; i < 160; i++) {
    const x = r() * S,
      y = r() * S,
      len = 6 + r() * 26,
      ang = r() * Math.PI;
    g.strokeStyle = dark ? `rgba(255,240,210,${0.02 + r() * 0.04})` : `rgba(120,95,60,${0.03 + r() * 0.06})`;
    g.lineWidth = 0.4 + r() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + (r() - 0.5) * 6, y + Math.sin(ang) * len * 0.5 + (r() - 0.5) * 6, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  // 斑点
  for (let i = 0; i < 40; i++) {
    g.fillStyle = dark ? `rgba(255,255,255,${r() * 0.03})` : `rgba(140,110,70,${r() * 0.05})`;
    g.beginPath();
    g.arc(r() * S, r() * S, r() * 2.2, 0, 7);
    g.fill();
  }
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

// ---------- 水墨山水 ----------
const THEMES = {
  title: { sky: ['#f3ead6', '#e9dcc0'], ink: '#23201c', sun: '#b8301f', sunY: 0.22, sunX: 0.72, layers: 5, mist: '#f1e7d1', base: 0.42, tint: null, pines: true, birds: true },
  qingqiu: { sky: ['#eef0e2', '#e3e2c8'], ink: '#24382c', sun: '#c2452a', sunY: 0.16, sunX: 0.2, layers: 5, mist: '#eef0e2', base: 0.34, pines: true, birds: true },
  kunlun: { sky: ['#e9ecee', '#d9dde0'], ink: '#26303a', sun: '#f5f2ea', sunRing: '#9fb0bd', sunY: 0.14, sunX: 0.78, layers: 6, mist: '#eef0f1', base: 0.3, snow: true, birds: false },
  guixu: { sky: ['#1c2027', '#0d0f13'], ink: '#9aa7b4', sun: '#e8e2cc', sunY: 0.15, sunX: 0.5, layers: 4, mist: '#1a1d23', base: 0.36, dark: true, sea: true },
  map: { sky: ['#efe5cf', '#e8dcc2'], ink: '#2c2822', layers: 3, mist: '#efe5cf', base: 0.55, faint: true },
  night: { sky: ['#272a33', '#15171c'], ink: '#8b95a1', sun: '#f2ecd8', sunY: 0.18, sunX: 0.25, layers: 4, mist: '#1d2027', base: 0.4, dark: true },
};
export function landscape(theme, W, H, seed = 1) {
  const key = `ls_${theme}_${W}x${H}_${seed}`;
  if (cache.has(key)) return cache.get(key);
  const T = THEMES[theme] || THEMES.title;
  const k = Math.min(1.5, window.devicePixelRatio || 1);
  const c = canvas(W * k, H * k),
    g = c.getContext('2d');
  g.scale(k, k);
  const r = rand(hashStr(theme) + seed * 131);
  // 天空
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, T.sky[0]);
  sky.addColorStop(1, T.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // 星
  if (T.dark) {
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(240,235,220,${0.15 + r() * 0.5})`;
      g.beginPath();
      g.arc(r() * W, r() * H * 0.45, r() * 1.3 + 0.3, 0, 7);
      g.fill();
    }
  }
  // 日 / 月
  if (T.sun) {
    const sx = W * T.sunX,
      sy = H * T.sunY,
      sr = Math.min(W, H) * (T.dark ? 0.07 : 0.06);
    const glow = g.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 4);
    glow.addColorStop(0, rgba(T.dark ? '#f5eed8' : T.sun, T.dark ? 0.18 : 0.12));
    glow.addColorStop(1, rgba(T.dark ? '#f5eed8' : T.sun, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.fillStyle = T.sun;
    g.globalAlpha = T.dark ? 0.9 : 0.85;
    g.beginPath();
    g.arc(sx, sy, sr, 0, 7);
    g.fill();
    g.globalAlpha = 1;
    if (T.sunRing) {
      g.strokeStyle = rgba(T.sunRing, 0.5);
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(sx, sy, sr * 1.25, 0, 7);
      g.stroke();
    }
  }
  // 山
  const n = T.layers;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1 || 1); // 0 远 → 1 近
    const nz = noise1(hashStr(theme + i) + seed * 977);
    const baseY = H * (T.base + t * (0.62 - T.base) * (T.faint ? 0.4 : 1) + (T.faint ? 0.25 : 0));
    const amp = H * (T.faint ? 0.08 : 0.17 - t * 0.05) * (theme === 'kunlun' ? 1.35 : 1);
    const freq = (0.0028 + t * 0.003) * (720 / Math.max(W, 600));
    const off = r() * 300;
    const alpha = T.faint ? 0.05 + t * 0.06 : T.dark ? 0.1 + t * 0.22 : 0.12 + t * 0.55;
    const ys = [];
    let minY = H;
    for (let x = 0; x <= W + 4; x += 4) {
      let v = nz(x * freq + off);
      v = Math.pow(v, theme === 'kunlun' ? 1.6 : 1.25);
      const y = baseY - v * amp * 1.9 + amp * 0.4;
      ys.push(y);
      if (y < minY) minY = y;
    }
    const grad = g.createLinearGradient(0, minY, 0, baseY + H * 0.22);
    grad.addColorStop(0, rgba(T.ink, alpha));
    grad.addColorStop(0.45, rgba(T.ink, alpha * 0.55));
    grad.addColorStop(1, rgba(T.ink, 0));
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, H);
    ys.forEach((y, j) => g.lineTo(j * 4, y));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    // 山脊描边（干笔）
    if (!T.faint) {
      g.strokeStyle = rgba(T.ink, alpha * 0.9);
      g.lineWidth = 0.8 + t * 1.6;
      g.beginPath();
      ys.forEach((y, j) => (j ? g.lineTo(j * 4, y + (r() - 0.5) * 0.8) : g.moveTo(0, y)));
      g.stroke();
    }
    // 雪顶
    if (T.snow && i < n - 1) {
      g.fillStyle = 'rgba(250,250,248,0.75)';
      ys.forEach((y, j) => {
        if (y < baseY - amp * 0.7 && r() < 0.6) g.fillRect(j * 4, y, 4, 2 + r() * 5 * (1 - t));
      });
    }
    // 皴擦与苔点
    if (!T.faint && t > 0.3) {
      for (let s = 0; s < 70 * t; s++) {
        const j = Math.floor(r() * ys.length);
        const x = j * 4,
          y = ys[j] + r() * amp * 0.9;
        g.strokeStyle = rgba(T.ink, alpha * (0.3 + r() * 0.5));
        g.lineWidth = 0.6 + r() * 1.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (r() - 0.3) * 10, y + 6 + r() * 14);
        g.stroke();
      }
      for (let s = 0; s < 40 * t; s++) {
        const j = Math.floor(r() * ys.length);
        g.fillStyle = rgba(T.ink, alpha * (0.6 + r() * 0.4));
        g.beginPath();
        g.ellipse(j * 4, ys[j] - 1, 1 + r() * 2.2, 0.8 + r() * 1.4, r(), 0, 7);
        g.fill();
      }
    }
    // 松树
    if (T.pines && i === n - 1) {
      for (let p = 0; p < 4; p++) {
        const j = Math.floor(r() * ys.length);
        pine(g, j * 4, ys[j] + 2, 26 + r() * 30, rgba(T.ink, 0.75), r);
      }
    }
    // 雾带
    if (i < n - 1) {
      const my = baseY + H * 0.02;
      const mg = g.createLinearGradient(0, my - H * 0.05, 0, my + H * 0.07);
      mg.addColorStop(0, rgba(T.mist, 0));
      mg.addColorStop(0.5, rgba(T.mist, T.faint ? 0.3 : 0.62));
      mg.addColorStop(1, rgba(T.mist, 0));
      g.fillStyle = mg;
      g.fillRect(0, my - H * 0.05, W, H * 0.12);
    }
  }
  // 海
  if (T.sea) {
    const sy = H * 0.7;
    const sg = g.createLinearGradient(0, sy, 0, H);
    sg.addColorStop(0, 'rgba(20,24,30,0.2)');
    sg.addColorStop(1, 'rgba(8,10,14,0.95)');
    g.fillStyle = sg;
    g.fillRect(0, sy, W, H - sy);
    for (let i = 0; i < 160; i++) {
      const y = sy + Math.pow(r(), 0.7) * (H - sy);
      const x = r() * W,
        len = 10 + r() * 50 * (y / H);
      g.strokeStyle = `rgba(200,210,220,${0.04 + r() * 0.1})`;
      g.lineWidth = 0.6 + r();
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y - 2, x + len, y);
      g.stroke();
    }
    // 月影
    g.fillStyle = 'rgba(240,232,210,0.12)';
    for (let i = 0; i < 18; i++) g.fillRect(W * T.sunX - 30 + (r() - 0.5) * 30, sy + i * 12, 60 * (1 - i / 22), 2);
  }
  // 飞鸟
  if (T.birds) {
    for (let b = 0; b < 5; b++) {
      const bx = W * (0.45 + r() * 0.35),
        by = H * (0.12 + r() * 0.12),
        bs = 3 + r() * 4;
      g.strokeStyle = rgba(T.ink, 0.55);
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(bx - bs, by - bs * 0.4);
      g.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.5, bx, by);
      g.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.5, bx + bs, by - bs * 0.4);
      g.stroke();
    }
  }
  // 暗角
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, T.dark ? 'rgba(0,0,0,0.55)' : 'rgba(90,70,40,0.22)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}
function pine(g, x, y, h, col, r) {
  g.strokeStyle = col;
  g.fillStyle = col;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + (r() - 0.5) * 8, y - h * 0.5, x + (r() - 0.5) * 6, y - h);
  g.stroke();
  for (let i = 0; i < 4; i++) {
    const yy = y - h * (0.35 + i * 0.17),
      w = h * (0.42 - i * 0.07);
    g.beginPath();
    g.ellipse(x + (r() - 0.5) * 6 + (i % 2 ? w * 0.3 : -w * 0.3), yy, w * 0.55, h * 0.06, (r() - 0.5) * 0.3, 0, 7);
    g.fill();
  }
}

// ---------- 卡面晕染 ----------
export function cardArt(el, variant = 0) {
  const key = `ca_${el}_${variant}`;
  if (cache.has(key)) return cache.get(key);
  const W = 240,
    H = 140;
  const c = canvas(W, H),
    g = c.getContext('2d');
  const E = EL[el] || EL.none;
  const r = rand(hashStr(el) + variant * 911);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#f6efdc');
  bg.addColorStop(1, '#eadfc4');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 墨晕
  for (let i = 0; i < 9; i++) {
    const x = r() * W,
      y = r() * H,
      rad = 20 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, rgba(E.color, 0.22 + r() * 0.2));
    gr.addColorStop(1, rgba(E.color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
  }
  // 笔触
  g.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const cx = r() * W,
      cy = r() * H,
      rad = 30 + r() * 80,
      a0 = r() * 7,
      span = 1 + r() * 2.2;
    for (let k = 0; k < 6; k++) {
      g.strokeStyle = rgba(k % 3 ? E.deep : E.color, 0.05 + r() * 0.08);
      g.lineWidth = 1 + r() * 6;
      g.beginPath();
      g.arc(cx + (r() - 0.5) * 6, cy + (r() - 0.5) * 6, rad + k * 2, a0, a0 + span);
      g.stroke();
    }
  }
  // 元素纹样
  g.strokeStyle = rgba(E.deep, 0.12);
  g.fillStyle = rgba(E.deep, 0.1);
  if (el === 'water') for (let i = 0; i < 6; i++) wave(g, 0, 20 + i * 22 + r() * 6, W, 6 + r() * 4, r);
  if (el === 'fire') for (let i = 0; i < 7; i++) flame(g, r() * W, H + 10, 30 + r() * 60, r);
  if (el === 'wood') for (let i = 0; i < 10; i++) leaf(g, r() * W, r() * H, 6 + r() * 10, r() * 7);
  if (el === 'earth') for (let i = 0; i < 5; i++) { g.lineWidth = 1.2; g.beginPath(); const y = 30 + i * 24; g.moveTo(0, y); for (let x = 0; x <= W; x += 20) g.lineTo(x, y + (r() - 0.5) * 8); g.stroke(); }
  if (el === 'metal') for (let i = 0; i < 6; i++) { g.lineWidth = 0.8 + r() * 1.5; g.beginPath(); const x = r() * W; g.moveTo(x, 0); g.lineTo(x + 40 - r() * 80, H); g.stroke(); }
  if (el === 'none') for (let i = 0; i < 4; i++) { g.lineWidth = 1; g.beginPath(); g.arc(W / 2, H / 2, 20 + i * 18, 0, 7); g.stroke(); }
  // 飞白点
  for (let i = 0; i < 30; i++) {
    g.fillStyle = rgba(E.deep, r() * 0.12);
    g.beginPath();
    g.arc(r() * W, r() * H, r() * 1.8, 0, 7);
    g.fill();
  }
  const url = c.toDataURL('image/jpeg', 0.85);
  cache.set(key, url);
  return url;
}
function wave(g, x0, y, W, a, r) {
  g.lineWidth = 1 + r() * 1.5;
  g.beginPath();
  g.moveTo(x0, y);
  for (let x = x0; x <= W; x += 10) g.quadraticCurveTo(x + 5, y - a, x + 10, y);
  g.stroke();
}
function flame(g, x, y, h, r) {
  g.beginPath();
  g.moveTo(x - h * 0.2, y);
  g.quadraticCurveTo(x - h * 0.3, y - h * 0.5, x + (r() - 0.5) * 10, y - h);
  g.quadraticCurveTo(x + h * 0.3, y - h * 0.5, x + h * 0.2, y);
  g.fill();
}
function leaf(g, x, y, s, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.6, 0, 0, s);
  g.quadraticCurveTo(-s * 0.6, 0, 0, -s);
  g.fill();
  g.restore();
}

// ---------- 圆相（enso） ----------
export function enso(size, color = '#1c1a17', seed = 1, opts = {}) {
  const key = `enso_${size}_${color}_${seed}_${opts.width || 0}`;
  if (cache.has(key)) return cache.get(key);
  const k = Math.min(2, window.devicePixelRatio || 1);
  const c = canvas(size * k, size * k),
    g = c.getContext('2d');
  g.scale(k, k);
  const r = rand(seed * 7919 + 13);
  const cx = size / 2,
    cy = size / 2,
    R = size * 0.42;
  const a0 = -Math.PI * 0.62 + (r() - 0.5) * 0.6;
  const span = Math.PI * (1.72 + r() * 0.18);
  const maxW = opts.width || size * 0.075;
  const steps = 160;
  for (let hair = 0; hair < 14; hair++) {
    const ho = (hair / 13 - 0.5) * maxW;
    g.strokeStyle = rgba(color, 0.12 + r() * 0.1);
    g.lineCap = 'round';
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w = maxW * (t < 0.08 ? 0.7 + t * 4 : 1.05 - t * 0.85);
      if (Math.abs(ho) > w / 2) {
        prev = null;
        continue;
      }
      if (t > 0.6 && r() < (t - 0.6) * 0.5) {
        prev = null;
        continue;
      } // 飞白
      const a = a0 + span * t;
      const rr = R + ho + Math.sin(t * 9 + seed) * size * 0.006;
      const x = cx + Math.cos(a) * rr,
        y = cy + Math.sin(a) * rr;
      if (prev) {
        g.lineWidth = 1.2 + r() * 1.4;
        g.beginPath();
        g.moveTo(prev[0], prev[1]);
        g.lineTo(x, y);
        g.stroke();
      }
      prev = [x, y];
    }
  }
  // 起笔墨团
  const sx = cx + Math.cos(a0) * R,
    sy = cy + Math.sin(a0) * R;
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, maxW * 0.9);
  gr.addColorStop(0, rgba(color, 0.55));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(sx, sy, maxW * 0.9, 0, 7);
  g.fill();
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

// ---------- 墨团（按钮/印章底） ----------
export function inkBlot(w, h, color = '#1c1a17', seed = 3) {
  const key = `blot_${w}_${h}_${color}_${seed}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(w * 2, h * 2),
    g = c.getContext('2d');
  g.scale(2, 2);
  const r = rand(seed);
  for (let i = 0; i < 26; i++) {
    const x = w * (0.08 + r() * 0.84),
      y = h * (0.2 + r() * 0.6);
    g.fillStyle = rgba(color, 0.08 + r() * 0.12);
    g.beginPath();
    g.ellipse(x, y, w * (0.1 + r() * 0.2), h * (0.2 + r() * 0.25), (r() - 0.5) * 0.4, 0, 7);
    g.fill();
  }
  g.strokeStyle = rgba(color, 0.5);
  g.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    g.lineWidth = h * (0.3 + r() * 0.35);
    g.globalAlpha = 0.08 + r() * 0.08;
    g.beginPath();
    g.moveTo(w * 0.08, h * (0.4 + r() * 0.2));
    g.quadraticCurveTo(w * 0.5, h * (0.3 + r() * 0.4), w * 0.92, h * (0.4 + r() * 0.2));
    g.stroke();
  }
  g.globalAlpha = 1;
  const url = c.toDataURL('image/png');
  cache.set(key, url);
  return url;
}
