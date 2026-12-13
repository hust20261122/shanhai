// 水墨山水背景（取代原来的噪声山脊）
// 画法照着传统山水来：远山淡、近山浓；墨积于脊，往下渐渐化进雾里（留白）；山体里有勾出来的结构线、
// 顺着山势的披麻皴、山脊上的苔点；近处有松和点叶树，中景山脊上一排远树；再配水、渔舟、日月、飞鸟。
// 软边晕染用「低分辨率画、放大贴回」来做，比 shadowBlur / ctx.filter 便宜得多，也不挑浏览器。

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function noise1(seed) {
  const r = rand(seed);
  const pts = Array.from({ length: 256 }, () => r());
  const v = (x) => {
    const i = Math.floor(x),
      f = x - i;
    const a = pts[i & 255],
      b = pts[(i + 1) & 255];
    return a + (b - a) * f * f * (3 - 2 * f);
  };
  return (x) => (v(x) * 4 + v(x * 2.1) * 2 + v(x * 4.3)) / 7;
}
const C = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a < 0 ? 0 : a > 1 ? 1 : a.toFixed(3)})`;
const lerp = (a, b, t) => a + (b - a) * t;
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// ---------- 主题 ----------
// paper: 纸色上下两端；ink: 墨色；mist: 雾色（深色主题里是夜色）；wash: 浅绛的两种颜色（山顶、山脚）
// L: 层数；base: 最远 / 最近一层的山脚（占画高）；hgt: 最远 / 最近一层的山高（占 min(W,H)）；a: 浓淡
// shape: tall 高峰（凹的山坡、尖顶），round 馒头山，sharp 雪峰（斧劈的明暗面）
const THEMES = {
  title: { paper: ['#f6efdd', '#e9dcc0'], ink: [30, 27, 23], mist: [246, 239, 222], wash: [[86, 116, 140], [178, 132, 78]], L: 4, base: [0.5, 0.8], hgt: [0.36, 0.3], a: [0.2, 0.86], shape: 'tall', sun: { x: 0.74, y: 0.2, r: 0.06, c: [184, 48, 31] }, water: 0.84, boat: 0.3, birds: 5, pines: 2, farTrees: true },
  qingqiu: { paper: ['#f1f0df', '#e4e2c6'], ink: [32, 42, 34], mist: [241, 240, 224], wash: [[96, 146, 112], [170, 140, 86]], L: 4, base: [0.46, 0.76], hgt: [0.28, 0.24], a: [0.2, 0.8], shape: 'round', sun: { x: 0.2, y: 0.15, r: 0.055, c: [196, 70, 42] }, water: 0.82, boat: 0.72, birds: 4, pines: 1, dotTrees: 3, farTrees: true },
  kunlun: { paper: ['#eef0f0', '#dde1e3'], ink: [34, 42, 52], mist: [240, 242, 243], wash: [[92, 118, 146], [140, 150, 160]], L: 4, base: [0.44, 0.78], hgt: [0.46, 0.34], a: [0.2, 0.84], shape: 'sharp', sun: { x: 0.78, y: 0.13, r: 0.05, c: [246, 243, 234], ring: [120, 140, 160] }, birds: 3, pines: 2 },
  guixu: { dark: true, paper: ['#1a1e26', '#0b0d11'], ink: [176, 190, 206], mist: [22, 26, 33], L: 3, base: [0.5, 0.62], hgt: [0.16, 0.2], a: [0.14, 0.34], shape: 'round', moon: { x: 0.5, y: 0.16, r: 0.06 }, sea: 0.62, stars: 70 },
  map: { paper: ['#f1e8d3', '#e8dcc2'], ink: [44, 40, 34], mist: [241, 232, 211], wash: [[96, 126, 140], [170, 136, 90]], L: 2, base: [0.4, 0.62], hgt: [0.22, 0.2], a: [0.07, 0.13], shape: 'round', faint: true, river: true },
  night: { dark: true, paper: ['#252a35', '#13151b'], ink: [150, 162, 178], mist: [30, 34, 43], L: 4, base: [0.5, 0.78], hgt: [0.3, 0.26], a: [0.14, 0.5], shape: 'tall', moon: { x: 0.25, y: 0.17, r: 0.055 }, stars: 60, pines: 2 },
};

// ---------- 画家 ----------
export function paintShanshui(theme, W, H, seed, k) {
  const T = THEMES[theme] || THEMES.title;
  const cv = canvas(W * k, H * k);
  const g = cv.getContext('2d');
  g.scale(k, k);
  const r = rand(seed * 7919 + theme.length * 131 + 17);
  const U = Math.min(W * 0.8, H); // 山高的单位：竖屏不至于把山画得顶天
  const INK = T.ink;

  // 低分辨率画、放大贴回 = 晕开的墨
  function soft(S, draw, comp = 'source-over') {
    const lc = canvas((W * k) / S, (H * k) / S);
    const lg = lc.getContext('2d');
    lg.scale(k / S, k / S);
    draw(lg);
    let src = lc;
    if (S >= 4) {
      // 分两步放大，斜边不起台阶
      const mc = canvas((W * k) / 2, (H * k) / 2);
      const mg = mc.getContext('2d');
      mg.imageSmoothingQuality = 'high';
      mg.drawImage(lc, 0, 0, mc.width, mc.height);
      src = mc;
    }
    g.save();
    g.globalCompositeOperation = comp;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, W, H);
    g.restore();
  }
  const poly = (c, pts, close = true) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (close) c.closePath();
  };
  // 两头尖的笔画（皴、草、松针）：沿二次曲线铺一条渐细的面
  function taper(c, x0, y0, cx, cy, x1, y1, w, col, a) {
    const n = 7,
      L = [],
      R = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        mt = 1 - t;
      const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
        y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx),
        dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
      const d = Math.hypot(dx, dy) || 1;
      const ww = w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) * 0.5;
      L.push([x - (dy / d) * ww, y + (dx / d) * ww]);
      R.push([x + (dy / d) * ww, y - (dx / d) * ww]);
    }
    c.fillStyle = C(col, a);
    poly(c, L.concat(R.reverse()));
    c.fill();
  }
  // 干笔线：主笔 + 两条断续的细线（飞白），粗细沿线起伏
  function dry(pts, w, a, col = INK) {
    if (pts.length < 2) return;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const seg = 9;
    for (let i = 0; i < pts.length - 1; i += seg - 1) {
      const part = pts.slice(i, i + seg);
      const ww = w * (0.55 + r() * 0.8);
      g.strokeStyle = C(col, a * (0.75 + r() * 0.25));
      g.lineWidth = ww;
      poly(g, part, false);
      g.stroke();
    }
    for (let j = 0; j < 2; j++) {
      g.setLineDash([3 + r() * 16, 2 + r() * 6]);
      g.lineWidth = Math.max(0.5, w * 0.35);
      g.strokeStyle = C(col, a * 0.55);
      const o = (j ? 1 : -1) * w * 0.6;
      poly(
        g,
        pts.map(([x, y]) => [x, y + o]),
        false
      );
      g.stroke();
    }
    g.setLineDash([]);
  }

  // ---------- 纸 / 天 ----------
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, T.paper[0]);
  sky.addColorStop(1, T.paper[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  // 纸面大块的明暗（旧纸的斑驳）
  soft(10, (c) => {
    for (let i = 0; i < 9; i++) {
      const x = r() * W,
        y = r() * H,
        rr = (0.15 + r() * 0.3) * Math.max(W, H);
      const gr = c.createRadialGradient(x, y, 0, x, y, rr);
      const col = T.dark ? [255, 255, 255] : [150, 120, 70];
      gr.addColorStop(0, C(col, T.dark ? 0.025 : 0.06));
      gr.addColorStop(1, C(col, 0));
      c.fillStyle = gr;
      c.fillRect(0, 0, W, H);
    }
  });
  if (T.stars) {
    for (let i = 0; i < T.stars; i++) {
      g.fillStyle = `rgba(240,236,222,${0.12 + r() * 0.5})`;
      g.beginPath();
      g.arc(r() * W, r() * H * 0.42, 0.3 + r() * 1.1, 0, 7);
      g.fill();
    }
  }

  // ---------- 日 / 月 ----------
  if (T.sun) {
    const s = T.sun,
      x = W * s.x,
      y = H * s.y,
      R = U * s.r;
    soft(6, (c) => {
      const gr = c.createRadialGradient(x, y, R * 0.8, x, y, R * 4);
      gr.addColorStop(0, C(s.ring ? [255, 255, 255] : s.c, 0.16));
      gr.addColorStop(1, C(s.c, 0));
      c.fillStyle = gr;
      c.fillRect(0, 0, W, H);
      c.fillStyle = C(s.c, 0.55);
      c.beginPath();
      c.arc(x, y, R * 1.06, 0, 7);
      c.fill();
    });
    g.fillStyle = C(s.c, s.ring ? 0.9 : 0.82);
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    // 朱砂日上的斑驳（像印泥）
    for (let i = 0; i < 60; i++) {
      const a = r() * 7,
        d = Math.sqrt(r()) * R * 0.95;
      g.fillStyle = s.ring ? `rgba(160,170,180,${r() * 0.12})` : `rgba(255,220,190,${r() * 0.14})`;
      g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + r() * 2.5, 1 + r() * 1.5);
    }
    if (s.ring) {
      g.strokeStyle = C(s.ring, 0.5);
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x, y, R * 1.28, 0, 7);
      g.stroke();
    }
  }
  if (T.moon) {
    const m = T.moon,
      x = W * m.x,
      y = H * m.y,
      R = U * m.r;
    soft(6, (c) => {
      const gr = c.createRadialGradient(x, y, R, x, y, R * 5);
      gr.addColorStop(0, 'rgba(240,234,214,.2)');
      gr.addColorStop(1, 'rgba(240,234,214,0)');
      c.fillStyle = gr;
      c.fillRect(0, 0, W, H);
    });
    const mg = g.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R);
    mg.addColorStop(0, '#fbf6e6');
    mg.addColorStop(1, '#ddd3b8');
    g.fillStyle = mg;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const a = r() * 7,
        d = r() * R * 0.6;
      g.fillStyle = 'rgba(150,140,120,.13)';
      g.beginPath();
      g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, R * (0.12 + r() * 0.2), R * (0.08 + r() * 0.14), r() * 3, 0, 7);
      g.fill();
    }
  }

  // ---------- 山 ----------
  const L = T.L;
  const layers = [];
  for (let i = 0; i < L; i++) {
    const t = L > 1 ? i / (L - 1) : 1; // 0 远 → 1 近
    const base = H * lerp(T.base[0], T.base[1], t);
    const hgt = U * lerp(T.hgt[0], T.hgt[1], t);
    const A = lerp(T.a[0], T.a[1], Math.pow(t, 0.9));
    // 一层山由 2~4 座山组成，留出缺口给雾
    const ms = [];
    const n = 2 + Math.floor(r() * (W > H ? 3 : 2));
    let cx = -W * 0.1 + r() * W * 0.2;
    for (let m = 0; m < n && cx < W * 1.1; m++) {
      const w = W * (0.38 + r() * 0.42) * (W > H ? 0.8 : 1.1);
      const x0 = cx,
        x1 = cx + w;
      const peaks = [];
      const main = x0 + w * (0.3 + r() * 0.4);
      const mh = hgt * (0.65 + r() * 0.45) * (m === 1 && i === 0 ? 1.15 : 1);
      const sh = T.shape;
      // 峰：左右坡宽度不同；a 越大峰顶越圆，b 越大山坡越凹
      const pk = (x, hh, ww) => {
        const skew = 0.65 + r() * 0.7;
        peaks.push({ x, h: hh, wl: ww * skew, wr: ww * (2 - skew), w: ww * 1.35, a: sh === 'round' ? 1.6 + r() * 0.9 : sh === 'sharp' ? 1.0 + r() * 0.15 : 1.2 + r() * 0.9, b: sh === 'round' ? 0.9 + r() * 0.5 : sh === 'sharp' ? 1.2 + r() * 0.35 : 1.3 + r() * 1.0 });
      };
      pk(main, mh, w * (sh === 'round' ? 0.42 : 0.3 + r() * 0.08));
      // 山肩：主峰两侧低一些的峰，一侧多一侧少，形成台阶
      const subs = 2 + Math.floor(r() * 4);
      for (let s = 0; s < subs; s++) {
        const side = r() < 0.6 ? (s % 2 ? 1 : -1) : -1;
        const d = 0.08 + r() * 0.34;
        pk(main + side * w * d, mh * (0.3 + r() * 0.5) * (1 - d * 0.6), w * (0.1 + r() * 0.2));
      }
      const lo = Math.min(...peaks.map((p) => p.x - p.wl)),
        hi = Math.max(...peaks.map((p) => p.x + p.wr));
      ms.push({ x0: lo, x1: hi, peaks, main, mh });
      cx = x1 - w * (0.15 + r() * 0.3) + (r() < 0.4 ? W * 0.06 : 0);
    }
    layers.push({ t, base, hgt, A, ms });
  }
  const ROUGH = T.shape === 'sharp' ? 1.4 : 1;
  const nzA = noise1(seed * 31 + 7),
    nzB = noise1(seed * 17 + 3);
  // 山轮廓：几座峰的「软最大值」，再加两层起伏
  function contour(m, base, scaleH = 1, step = 3) {
    const pts = [];
    for (let x = m.x0; x <= m.x1 + 0.1; x += step) {
      let s = 0;
      for (const p of m.peaks) {
        const u = (x - p.x) / (x < p.x ? p.wl : p.wr);
        if (u > -1 && u < 1) s += Math.pow(p.h * scaleH * Math.pow(1 - Math.pow(Math.abs(u), p.a), p.b), 4);
      }
      let y = Math.pow(s, 0.25);
      if (y > 0.5) y = Math.max(0, y * (1 + (nzA(x * 0.012) - 0.5) * 0.34) + (nzB(x * 0.09) - 0.5) * Math.min(12, y * 0.1) * ROUGH);
      pts.push([x, base - y]);
    }
    return pts;
  }

  for (const Ly of layers) {
    const { t, base, A } = Ly;
    const fade = H * (0.1 + t * 0.12); // 山脚往下化开的距离
    const shapes = Ly.ms.map((m) => {
      const pts = contour(m, base);
      pts.push([m.x1, base], [m.x0, base]);
      return { m, pts };
    });
    const top = (pts) => pts.reduce((v, p) => Math.min(v, p[1]), base);
    const ridge = (pts) => pts.slice(0, -2);
    // 0 留白：山体先填纸色，挡住后面的山（往下渐渐透出去，像雾里）
    for (const { pts } of shapes) {
      const y0 = top(pts);
      const kg = g.createLinearGradient(0, y0, 0, base);
      kg.addColorStop(0, C(T.dark ? T.mist : T.mist, 1));
      kg.addColorStop(0.75, C(T.mist, 0.92));
      kg.addColorStop(1, C(T.mist, 0.5));
      g.fillStyle = kg;
      poly(g, pts);
      g.fill();
    }

    // 1 浅绛：山顶石青、山脚赭石，正片叠底
    if (T.wash) {
      soft(5, (c) => {
        for (const { pts } of shapes) {
          const y0 = top(pts);
          const gr = c.createLinearGradient(0, y0, 0, base);
          gr.addColorStop(0, C(T.wash[0], (T.faint ? 0.12 : 0.36) * (1 - t * 0.3)));
          gr.addColorStop(0.55, C(T.wash[1], (T.faint ? 0.1 : 0.26) * (0.5 + t * 0.6)));
          gr.addColorStop(1, C(T.wash[1], 0));
          c.fillStyle = gr;
          poly(c, pts);
          c.fill();
        }
      }, 'multiply');
    }
    // 2 山体淡墨 + 墨积于脊
    soft(t < 0.5 ? 5 : 3, (c) => {
      for (const { pts } of shapes) {
        const y0 = top(pts);
        const gr = c.createLinearGradient(0, y0, 0, base);
        gr.addColorStop(0, C(INK, A * 0.5));
        gr.addColorStop(0.35, C(INK, A * 0.24));
        gr.addColorStop(0.75, C(INK, A * 0.06));
        gr.addColorStop(1, C(INK, 0));
        c.fillStyle = gr;
        poly(c, pts);
        c.fill();
        // 脊下一道浓墨，粗细随山势变化，晕开后上浓下淡
        const rg = ridge(pts);
        const band = (3 + t * 12 + (base - y0) * 0.04) * (T.dark ? 0.7 : 1);
        c.fillStyle = C(INK, A * 0.7);
        poly(c, [...rg, ...rg.map(([x, y]) => [x, Math.min(base, y + band * Math.max(0.1, (nzB(x * 0.035 + 9) - 0.25) * 2.2))]).reverse()]);
        c.fill();
      }
    });
    // 雪峰的阴面（斧劈）：主峰左坡一块冷灰
    if (T.shape === 'sharp') {
      soft(3, (c) => {
        for (const { m, pts } of shapes) {
          for (const p of m.peaks) {
            if (p.h < m.mh * 0.5) continue;
            const ax = p.x,
              ay = base - p.h * 0.98;
            const left = ridge(pts).filter(([x]) => x <= ax && x >= ax - p.wl);
            if (left.length < 3) continue;
            c.fillStyle = C(INK, A * 0.32);
            poly(c, [[ax, ay], ...left.reverse(), [ax - p.w * 0.2, base], [ax + p.w * 0.05, base - p.h * 0.4]]);
            c.fill();
          }
        }
      });
    }
    // 3 山脉：从各个峰顶往下分出去的脊线，近山多、远山少
    if (!T.faint) {
      for (const { m, pts } of shapes) {
        const yAt = (x) => pts[Math.max(0, Math.min(pts.length - 1, Math.round((x - m.x0) / 3)))][1];
        for (const p of m.peaks) {
          const ay = yAt(p.x);
          const hh = base - ay;
          if (hh < Ly.hgt * 0.22) continue;
          const nSp = t < 0.4 ? 1 : 2 + Math.floor(r() * 2);
          for (let q = 0; q < nSp; q++) {
            const side = q % 2 ? 1 : -1;
            const ex = p.x + side * (side < 0 ? p.wl : p.wr) * (0.12 + r() * 0.3);
            const ey = base - hh * (0.3 + r() * 0.4);
            const sx = p.x + side * 2,
              sy = ay + hh * (0.04 + r() * 0.1);
            const cx = lerp(sx, ex, 0.2) + side * hh * 0.12,
              cy = lerp(sy, ey, 0.55);
            const line = [];
            for (let u = 0; u <= 1.001; u += 0.08) {
              const mu = 1 - u;
              const x = mu * mu * sx + 2 * mu * u * cx + u * u * ex,
                y = mu * mu * sy + 2 * mu * u * cy + u * u * ey;
              if (y <= yAt(x) + 2) continue;
              line.push([x + (nzB(y * 0.08 + q) - 0.5) * 4, y]);
            }
            if (line.length > 3) {
              const [a0, a1] = [line[0], line[line.length - 1]];
              const mid = line[Math.floor(line.length / 2)];
              taper(g, a0[0], a0[1], mid[0] * 2 - (a0[0] + a1[0]) / 2, mid[1] * 2 - (a0[1] + a1[1]) / 2, a1[0], a1[1], 1 + t * 2.2, INK, A * (0.32 + r() * 0.22));
            }
          }
        }
      }
    }
    // 4 皴：顺山势往下的长短笔，近山多
    if (!T.faint && t > 0.2) {
      for (const { m, pts: pp } of shapes) {
        const pts = ridge(pp);
        const cnt = Math.round(((m.x1 - m.x0) / W) * (60 + 160 * t) * ROUGH);
        for (let s = 0; s < cnt; s++) {
          const j = 1 + Math.floor(r() * (pts.length - 2));
          const [x, y] = pts[j];
          if (base - y < Ly.hgt * 0.15) continue;
          const slope = pts[j + 1][1] - pts[j - 1][1]; // >0 往右下
          const dir = slope > 0 ? 1 : -1;
          const y0 = y + 2 + r() * (base - y) * 0.55;
          const len = (8 + r() * 26) * (0.6 + t * 0.6) * (T.shape === 'sharp' ? 1.3 : 1);
          const x1 = x + dir * len * (T.shape === 'sharp' ? 0.25 : 0.45) + (r() - 0.5) * 6;
          taper(g, x + (r() - 0.5) * 6, y0, x + dir * len * 0.1, y0 + len * 0.5, x1, y0 + len, 0.8 + t * 1.6, INK, A * (0.18 + r() * 0.3));
        }
      }
    }
    // 5 轮廓干笔
    if (!T.faint) for (const { pts } of shapes) dry(ridge(pts), 0.5 + t * 1.6, A * 0.85);
    else
      for (const { pts } of shapes) {
        g.strokeStyle = C(INK, A * 0.8);
        g.lineWidth = 1;
        poly(g, ridge(pts), false);
        g.stroke();
      }
    // 6 苔点：山脊上的几簇横点
    if (!T.faint && t > 0.3) {
      for (const { pts: pp } of shapes) {
        const pts = ridge(pp);
        const cl = 3 + Math.floor(r() * 5 * t);
        for (let q = 0; q < cl; q++) {
          const j = Math.floor(r() * pts.length);
          const [x, y] = pts[j];
          if (base - y < Ly.hgt * 0.2) continue;
          const nn = 2 + Math.floor(r() * 4);
          for (let d = 0; d < nn; d++) {
            g.fillStyle = C(INK, A * (0.7 + r() * 0.3));
            g.beginPath();
            g.ellipse(x + (r() - 0.5) * 12, y + 1 + r() * 6, 1.2 + r() * 1.8 * (0.5 + t), 0.7 + r() * 1.1, (r() - 0.5) * 0.6, 0, 7);
            g.fill();
          }
        }
      }
    }
    // 7 远树：中景山脊上一两丛点叶小树，疏密不匀
    if (T.farTrees && t > 0.2 && t < 0.8) {
      for (let grp = 0; grp < 2; grp++) {
        const pts = ridge(shapes[Math.floor(r() * shapes.length)].pts);
        let j = Math.floor(pts.length * (0.1 + r() * 0.6));
        const end = Math.min(pts.length - 2, j + 8 + Math.floor(r() * 16));
        while (j < end) {
          const [x, y] = pts[j];
          const hh = 3 + r() * 6;
          g.strokeStyle = C(INK, A * 0.7);
          g.lineWidth = 0.7;
          g.beginPath();
          g.moveTo(x, y + 2);
          g.lineTo(x + (r() - 0.5), y - hh * 0.6);
          g.stroke();
          for (let d = 0; d < 5; d++) {
            g.fillStyle = C(INK, A * (0.5 + r() * 0.4));
            g.beginPath();
            g.ellipse(x + (r() - 0.5) * hh * 0.7, y - hh * (0.6 + r() * 0.5), 0.9 + r() * 1.3, 0.7 + r(), r() * 3, 0, 7);
            g.fill();
          }
          j += 1 + Math.floor(r() * 3);
        }
      }
    }
    // 8 松 / 点叶树：最近一层
    if (t === 1) {
      const all = shapes.flatMap(({ pts }) => ridge(pts));
      const trees = [];
      for (let p = 0; p < (T.pines || 0); p++) {
        const cand = all.filter(([, y]) => y < base - Ly.hgt * 0.25);
        if (!cand.length) break;
        const [x, y] = cand[Math.floor(r() * cand.length)];
        const n = 1 + Math.floor(r() * 3);
        for (let q = 0; q < n; q++) trees.push([x + (q - n / 2) * U * 0.035 + r() * 8, y + 4 + r() * 6, U * (0.11 + r() * 0.07) * (q ? 0.75 : 1)]);
      }
      soft(3, (c) => trees.forEach(([x, y, h]) => pine(x, y, h, A, c)));
      trees.forEach(([x, y, h]) => pine(x, y, h, A, null));
      for (let p = 0; p < (T.dotTrees || 0); p++) {
        const cand = all.filter(([, y]) => y < base - Ly.hgt * 0.1);
        if (!cand.length) break;
        const [x, y] = cand[Math.floor(r() * cand.length)];
        dotTree(x, y + 3, U * (0.07 + r() * 0.05), A);
      }
    }
    // 9 雾：山脚化开，层与层之间留白
    soft(6, (c) => {
      const gr = c.createLinearGradient(0, base - fade * 0.4, 0, base + fade * 0.7);
      gr.addColorStop(0, C(T.mist, 0));
      gr.addColorStop(0.5, C(T.mist, T.faint ? 0.4 : 0.72));
      gr.addColorStop(1, C(T.mist, T.faint ? 0.15 : 0.45));
      c.fillStyle = gr;
      c.fillRect(0, base - fade * 0.4, W, H);
      for (let q = 0; q < 4; q++) {
        const x = r() * W,
          y = base - fade * (0.1 + r() * 0.5),
          rx = W * (0.15 + r() * 0.25),
          ry = fade * (0.18 + r() * 0.25);
        const eg = c.createRadialGradient(x, y, 0, x, y, rx);
        eg.addColorStop(0, C(T.mist, 0.55));
        eg.addColorStop(1, C(T.mist, 0));
        c.save();
        c.translate(x, y);
        c.scale(1, ry / rx);
        c.translate(-x, -y);
        c.fillStyle = eg;
        c.fillRect(x - rx, y - rx, rx * 2, rx * 2);
        c.restore();
      }
    });
  }

  // 松：先在 wash 上晕针团（低分辨率画布），再用笔画干、枝、针；两遍用同一个随机序列
  function pine(x, y, h, A, wash) {
    const col = INK;
    const r = rand(Math.round(x * 13 + y * 7));
    const lean = (r() - 0.5) * 0.6;
    const top = [x + lean * h, y - h];
    const mid = [x + lean * h * 0.15 + (r() - 0.5) * h * 0.15, y - h * 0.5];
    const at = (u) => {
      const mu = 1 - u;
      return [mu * mu * x + 2 * mu * u * mid[0] + u * u * top[0], mu * mu * y + 2 * mu * u * mid[1] + u * u * top[1]];
    };
    if (!wash) {
      taper(g, x - h * 0.03, y + 2, mid[0], mid[1], top[0], top[1], h * 0.1, col, A * 0.95);
      for (let i = 0; i < 6; i++) {
        const [bx, by] = at(0.1 + i * 0.12);
        g.strokeStyle = C(col, A * 0.35);
        g.lineWidth = 0.8;
        g.beginPath();
        g.arc(bx, by, h * 0.025, 0.2, 2.6);
        g.stroke();
      }
    }
    // 针团：从上往下越来越宽，左右错开；顶上一团
    const tiers = 4 + Math.floor(r() * 3);
    for (let i = 0; i < tiers; i++) {
      const u = 0.42 + (i / (tiers - 1)) * 0.58;
      const [bx, by] = at(u);
      const side = i === tiers - 1 ? 0 : i % 2 ? 1 : -1;
      const reach = side ? h * (0.12 + (1 - u) * 0.55) * (0.7 + r() * 0.5) : 0;
      const cx0 = bx + side * reach,
        cy0 = by - h * (0.02 + r() * 0.03);
      const cw = h * (0.1 + (1 - u) * 0.18) * (0.8 + r() * 0.4),
        chh = h * (0.045 + r() * 0.02);
      if (wash) {
        wash.fillStyle = C(col, A * 0.6);
        for (let q = 0; q < 3; q++) {
          wash.beginPath();
          wash.ellipse(cx0 + (q - 1) * cw * 0.5, cy0 - (q === 1 ? chh * 0.4 : 0), cw * 0.6, chh, 0, 0, 7);
          wash.fill();
        }
        continue;
      }
      if (side) taper(g, bx, by, bx + side * reach * 0.5, by - h * 0.05, cx0, cy0 + chh * 0.4, h * 0.035, col, A * 0.9);
      // 扇形松针：从团心往上、往两边散开
      const nN = 14 + Math.floor(cw / 3);
      for (let q = 0; q < nN; q++) {
        const v = (q / (nN - 1) - 0.5) * 2;
        const px = cx0 + v * cw * 0.85,
          py = cy0 + chh * 0.6;
        const ang = -Math.PI / 2 + v * 1.1 + (r() - 0.5) * 0.3;
        const len = chh * (1.6 + r() * 0.8);
        taper(g, px, py, px + Math.cos(ang) * len * 0.5, py + Math.sin(ang) * len * 0.5, px + Math.cos(ang) * len, py + Math.sin(ang) * len, 1.3, col, A * 0.8);
      }
    }
  }
  function dotTree(x, y, h, A) {
    taper(g, x, y, x + (r() - 0.5) * h * 0.3, y - h * 0.5, x + (r() - 0.5) * h * 0.2, y - h * 0.9, h * 0.07, INK, A * 0.9);
    for (let b = 0; b < 4; b++) {
      const cx0 = x + (r() - 0.5) * h * 0.8,
        cy0 = y - h * (0.65 + r() * 0.45);
      for (let d = 0; d < 26; d++) {
        const a = r() * 7,
          rr = Math.sqrt(r()) * h * 0.32;
        g.fillStyle = C(INK, A * (0.45 + r() * 0.5));
        g.beginPath();
        g.ellipse(cx0 + Math.cos(a) * rr, cy0 + Math.sin(a) * rr * 0.7, 1.6 + r() * 1.8, 1 + r() * 1.2, r() * 3, 0, 7);
        g.fill();
      }
    }
  }

  // ---------- 水 ----------
  if (T.water) {
    const wy = H * T.water;
    soft(6, (c) => {
      const gr = c.createLinearGradient(0, wy - H * 0.05, 0, H);
      gr.addColorStop(0, C(T.mist, 0));
      gr.addColorStop(0.25, C(T.mist, 0.85));
      gr.addColorStop(1, C(T.mist, 0.6));
      c.fillStyle = gr;
      c.fillRect(0, wy - H * 0.05, W, H);
    });
    for (let i = 0; i < 70; i++) {
      const y = wy + Math.pow(r(), 1.3) * (H - wy);
      const x = r() * W,
        len = 14 + r() * 60 * (0.5 + (y - wy) / (H - wy + 1));
      g.strokeStyle = C(INK, 0.05 + r() * 0.1);
      g.lineWidth = 0.6 + r() * 0.9;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y - 1.5 - r() * 1.5, x + len, y + (r() - 0.5));
      g.stroke();
    }
    // 日影
    if (T.sun && !T.sun.ring) {
      const sx = W * T.sun.x;
      for (let i = 0; i < 9; i++) {
        const y = wy + 8 + i * 9;
        if (y > H) break;
        const w = U * T.sun.r * (1.4 - i * 0.12) * (0.6 + r() * 0.6);
        g.fillStyle = C(T.sun.c, 0.16 - i * 0.012);
        g.fillRect(sx - w / 2 + (r() - 0.5) * 8, y, w, 1.6);
      }
    }
    // 芦苇
    for (let q = 0; q < 2; q++) {
      const x0 = q ? W * (0.04 + r() * 0.1) : W * (0.86 + r() * 0.1),
        y0 = wy + (H - wy) * (0.35 + r() * 0.3);
      for (let i = 0; i < 9; i++) {
        const x = x0 + (r() - 0.5) * 30,
          hh = 20 + r() * 40,
          bend = (r() - 0.3) * 18;
        taper(g, x, y0, x + bend * 0.3, y0 - hh * 0.5, x + bend, y0 - hh, 1.8, INK, 0.5);
      }
    }
    if (T.boat != null) boat(W * T.boat, wy + (H - wy) * 0.28, U * 0.05);
  }
  function boat(x, y, s) {
    // 一叶扁舟，一人撑篙
    g.fillStyle = C(INK, 0.82);
    g.beginPath();
    g.moveTo(x - s * 1.3, y - s * 0.12);
    g.quadraticCurveTo(x, y + s * 0.3, x + s * 1.3, y - s * 0.22);
    g.quadraticCurveTo(x, y + s * 0.05, x - s * 1.3, y - s * 0.12);
    g.fill();
    g.fillStyle = C(INK, 0.6);
    g.beginPath();
    g.moveTo(x - s * 0.5, y - s * 0.05);
    g.quadraticCurveTo(x - s * 0.1, y - s * 0.5, x + s * 0.4, y - s * 0.08);
    g.fill(); // 篷
    g.fillStyle = C(INK, 0.85);
    g.beginPath();
    g.arc(x + s * 0.75, y - s * 0.62, s * 0.09, 0, 7);
    g.fill();
    taper(g, x + s * 0.75, y - s * 0.55, x + s * 0.72, y - s * 0.3, x + s * 0.7, y - s * 0.08, s * 0.16, INK, 0.85);
    g.strokeStyle = C(INK, 0.75);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + s * 1.2, y - s * 1.15);
    g.lineTo(x + s * 0.55, y + s * 0.35);
    g.stroke();
    g.strokeStyle = C(INK, 0.12);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(x - s * (1.6 + i * 0.6), y + s * (0.2 + i * 0.12));
      g.lineTo(x + s * (1.4 + i * 0.5), y + s * (0.2 + i * 0.12));
      g.stroke();
    }
  }

  // ---------- 海（归墟）：江崖海水纹，远处一只大壑的漩涡 ----------
  if (T.sea) {
    const sy = H * T.sea;
    const gr = g.createLinearGradient(0, sy - 20, 0, H);
    gr.addColorStop(0, 'rgba(14,17,22,0)');
    gr.addColorStop(0.2, 'rgba(14,17,22,.75)');
    gr.addColorStop(1, 'rgba(6,8,11,.97)');
    g.fillStyle = gr;
    g.fillRect(0, sy - 20, W, H - sy + 20);
    // 大壑：远处一只缓缓旋入的漩涡（螺旋臂）
    const vx = W * 0.5,
      vy = sy + (H - sy) * 0.1;
    for (let arm = 0; arm < 4; arm++) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const a = arm * (Math.PI / 2) + u * Math.PI * 2.2;
        const rr = W * 0.32 * Math.pow(1 - u, 1.4) + 4;
        const px = vx + Math.cos(a) * rr,
          py = vy + Math.sin(a) * rr * 0.14;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.strokeStyle = 'rgba(170,190,210,.14)';
      g.lineWidth = 1.2;
      g.stroke();
    }
    // 海水：一层层起伏的长线（江崖海水纹），线上隔一段卷起一朵浪，越近越大、越亮
    const nzW = noise1(seed * 5 + 11);
    for (let row = 0; row < 9; row++) {
      const tt = row / 8;
      const y = sy + (H - sy) * (0.16 + Math.pow(tt, 1.3) * 0.86);
      const sz = 8 + tt * 40;
      const a = 0.08 + tt * 0.26;
      const ph = r() * 100;
      const wy = (x) => y + Math.sin(x / (sz * 1.6) + ph) * sz * 0.18 + (nzW(x * 0.01 + row * 7) - 0.5) * sz * 0.5;
      for (let l = 0; l < 3; l++) {
        g.strokeStyle = `rgba(190,206,222,${a * (l ? 0.4 : 0.8)})`;
        g.lineWidth = (0.6 + tt * 1.2) * (l ? 0.6 : 1);
        g.beginPath();
        for (let x = -10; x <= W + 10; x += 6) {
          const yy = wy(x) + l * sz * 0.22;
          x > -10 ? g.lineTo(x, yy) : g.moveTo(x, yy);
        }
        g.stroke();
      }
      let x = -r() * sz * 3;
      while (x < W + sz) {
        const yy = wy(x);
        const s2 = sz * (0.6 + r() * 0.7);
        const dir = r() < 0.75 ? 1 : -1;
        g.strokeStyle = `rgba(214,226,238,${a * (0.8 + r() * 0.4)})`;
        g.lineWidth = 0.8 + tt * 1.5;
        g.beginPath();
        g.moveTo(x - dir * s2, yy);
        g.quadraticCurveTo(x - dir * s2 * 0.1, yy - s2 * 0.95, x + dir * s2 * 0.55, yy - s2 * 0.6);
        g.quadraticCurveTo(x + dir * s2 * 0.85, yy - s2 * 0.3, x + dir * s2 * 0.4, yy - s2 * 0.14);
        g.stroke();
        for (let f = 0; f < 4; f++) {
          g.fillStyle = `rgba(230,236,244,${a})`;
          g.beginPath();
          g.arc(x + dir * s2 * (0.2 + r() * 0.6), yy - s2 * (0.7 + r() * 0.45), 0.5 + tt * 1.5 * r(), 0, 7);
          g.fill();
        }
        x += sz * (1.6 + r() * 2.6);
      }
    }
  }

  // ---------- 河（地图）：一条淡淡的水道 ----------
  if (T.river) {
    const pts = [];
    const x0 = W * (0.3 + r() * 0.4),
      ph = r() * 9;
    const nzR = noise1(seed * 3 + 1);
    for (let y = -20; y <= H + 20; y += 8) pts.push([x0 + Math.sin(y * 0.0045 + ph) * W * 0.16 + (nzR(y * 0.004) - 0.5) * W * 0.2, y]);
    soft(4, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (let i = 0; i < pts.length - 1; i++) {
        c.strokeStyle = C([90, 120, 140], 0.1);
        c.lineWidth = 22 + (pts[i][1] / H) * 26;
        poly(c, [pts[i], pts[i + 1]], false);
        c.stroke();
      }
    });
    for (const o of [-12, 12]) {
      g.strokeStyle = C(INK, 0.07);
      g.lineWidth = 1;
      poly(
        g,
        pts.map(([x, y]) => [x + o + (r() - 0.5) * 2, y]),
        false
      );
      g.stroke();
    }
  }

  // ---------- 祥云（昆仑） ----------
  for (let q = 0; q < (T.clouds || 0); q++) cloud(W * (0.15 + r() * 0.7), H * (0.3 + r() * 0.15), U * (0.05 + r() * 0.03));
  function cloud(x, y, s) {
    soft(3, (c) => {
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.beginPath();
      c.ellipse(x, y, s * 3.2, s * 0.8, 0, 0, 7);
      c.fill();
    });
    g.strokeStyle = C(INK, 0.3);
    g.lineWidth = 1.2;
    const curl = (cx, cy, R, dir) => {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2.4 * dir,
          rr = R * (1 - i / 52);
        const px = cx + Math.cos(a - Math.PI / 2) * rr,
          py = cy + Math.sin(a - Math.PI / 2) * rr;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.stroke();
    };
    curl(x - s, y - s * 0.1, s * 0.7, 1);
    curl(x + s * 0.4, y - s * 0.35, s * 0.85, -1);
    curl(x + s * 1.6, y, s * 0.55, 1);
    g.beginPath();
    g.moveTo(x - s * 2.8, y + s * 0.5);
    g.quadraticCurveTo(x, y + s * 0.9, x + s * 3, y + s * 0.45);
    g.stroke();
  }

  // ---------- 飞鸟 ----------
  for (let b = 0; b < (T.birds || 0); b++) {
    const bx = W * (0.45 + r() * 0.35),
      by = H * (0.1 + r() * 0.14),
      bs = 3 + r() * 4;
    taper(g, bx - bs, by - bs * 0.5, bx - bs * 0.45, by - bs * 0.55, bx, by, 1.6, INK, 0.6);
    taper(g, bx, by, bx + bs * 0.45, by - bs * 0.6, bx + bs * 1.1, by - bs * 0.45, 1.6, INK, 0.6);
  }

  // ---------- 纸纹与暗角 ----------
  for (let i = 0; i < (W * H) / 260; i++) {
    g.fillStyle = T.dark ? (i % 3 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.06)') : i % 3 ? 'rgba(255,252,240,.18)' : 'rgba(90,70,40,.045)';
    g.fillRect(r() * W, r() * H, 1 + r() * 1.5, 1 + r() * 1.5);
  }
  for (let i = 0; i < (W * H) / 9000; i++) {
    const x = r() * W,
      y = r() * H,
      len = 6 + r() * 20,
      a = r() * 3.14;
    g.strokeStyle = T.dark ? 'rgba(255,240,210,.03)' : 'rgba(120,95,60,.06)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (r() - 0.5) * 5, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  const vg = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.58);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, T.dark ? 'rgba(0,0,0,.6)' : 'rgba(110,80,40,.26)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
  return cv;
}
