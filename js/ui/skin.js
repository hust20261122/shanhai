// 界面皮肤：启动时画好几张贴图，写进 CSS 变量，由 css/skin.css 使用
// --brush-ink / --brush-red：横扫的一笔（起笔圆重、行笔稳、收笔飞白），做按钮底
// --mount：绫绢装裱的边框（青灰绫上织回纹，内衬金线），做面板的 border-image
// --cn-*：小面板四角的回纹角花；--enso-1..3：地图节点的圆相；--seal：精英的朱砂印
import { enso } from './art.js';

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
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

// ---------- 一笔 ----------
// 由许多「毫」组成：每根毫沿笔路走，蘸墨多少不一；外侧的毫先干，收笔处断续成飞白
export function brushStroke(w, h, rgb, seed = 1, o = {}) {
  const k = 2;
  const c = canvas(w * k, h * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const r = rand(seed);
  const x0 = w * 0.035,
    x1 = w * (0.965 - r() * 0.02);
  const cy = h * 0.5,
    bow = (r() - 0.5) * h * 0.12,
    tilt = (r() - 0.5) * h * 0.08;
  const half = h * (o.thick || 0.36);
  const spine = (u) => [x0 + (x1 - x0) * u, cy + Math.sin(u * Math.PI) * bow + (u - 0.5) * tilt];
  // 笔宽：起笔圆而重，行笔略有起伏，收笔收窄
  const width = (u) => {
    const head = u < 0.07 ? Math.sqrt(Math.max(0, 1 - Math.pow((0.07 - u) / 0.07, 2))) : 1;
    const tail = u > 0.8 ? 1 - Math.pow((u - 0.8) / 0.2, 1.6) * 0.45 : 1;
    return half * head * tail * (0.94 + Math.sin(u * 9 + seed) * 0.04);
  };
  const [cr, cg, cb] = rgb;
  const col = (a) => `rgba(${cr},${cg},${cb},${a})`;
  // 墨芯：实心的一块，保证字压得住
  g.fillStyle = col(o.core ?? 0.92);
  g.beginPath();
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * 0.86;
    const [x, y] = spine(u);
    const ww = width(u) * 0.86;
    i ? g.lineTo(x, y - ww) : g.moveTo(x, y - ww);
  }
  for (let i = N; i >= 0; i--) {
    const u = (i / N) * 0.86;
    const [x, y] = spine(u);
    g.lineTo(x, y + width(u) * 0.86);
  }
  g.closePath();
  g.fill();
  // 毫
  const B = 64;
  g.lineCap = 'round';
  for (let b = 0; b < B; b++) {
    const off = (b / (B - 1)) * 2 - 1;
    const ink = 0.6 + r() * 0.4;
    const end = 1 - Math.pow(Math.abs(off), 1.6) * 0.16 - r() * 0.1;
    const dryAt = 0.62 + r() * 0.25 - Math.abs(off) * 0.15;
    const lw = ((half * 2) / B) * (1.5 + r());
    let prev = null;
    for (let u = 0; u <= end; u += 0.012) {
      const [x, y] = spine(u);
      const p = [x + (r() - 0.5) * 0.6, y + off * width(u) + (r() - 0.5) * 0.5];
      const dry = u > dryAt ? (u - dryAt) / (end - dryAt) : 0;
      if (prev && r() > dry * 0.85) {
        g.strokeStyle = col(ink * (1 - dry * 0.6));
        g.lineWidth = lw * (1 - dry * 0.4);
        g.beginPath();
        g.moveTo(prev[0], prev[1]);
        g.lineTo(p[0], p[1]);
        g.stroke();
      }
      prev = p;
    }
  }
  // 起笔处一点洇开的墨
  const [hx, hy] = spine(0.02);
  const hg = g.createRadialGradient(hx + half * 0.3, hy, 0, hx + half * 0.3, hy, half * 1.5);
  hg.addColorStop(0, col(0.35));
  hg.addColorStop(1, col(0));
  g.fillStyle = hg;
  g.fillRect(0, 0, w, h);
  // 墨里一点高光（朱砂、金这种颜料才有）
  if (o.sheen) {
    const sg = g.createLinearGradient(0, cy - half, 0, cy + half);
    sg.addColorStop(0, 'rgba(255,240,210,.22)');
    sg.addColorStop(0.45, 'rgba(255,240,210,0)');
    sg.addColorStop(1, 'rgba(0,0,0,.12)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = sg;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  return c.toDataURL('image/png');
}

// ---------- 装裱边框（border-image 用，9 宫格，每格 32 像素，CSS 里按 14px 宽贴） ----------
function mountFrame({ silk = '#2c3946', fret = 'rgba(150,175,200,.32)', gold = '#c9a24c', paper = '#f3ead6' } = {}) {
  const S = 32,
    Z = S * 3,
    k = 2;
  const c = canvas(Z * k, Z * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const band = 22; // 绫的宽度
  // 绫：四条边的底色带一点织纹
  g.fillStyle = silk;
  g.fillRect(0, 0, Z, band);
  g.fillRect(0, Z - band, Z, band);
  g.fillRect(0, 0, band, Z);
  g.fillRect(Z - band, 0, band, Z);
  g.strokeStyle = 'rgba(255,255,255,.035)';
  g.lineWidth = 0.5;
  for (let i = -Z; i < Z * 2; i += 2) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + Z, Z);
    g.stroke();
  }
  g.fillStyle = paper;
  g.fillRect(band, band, Z - band * 2, Z - band * 2);
  // 回纹：每 16 像素一个回，沿四边走（中间那一格会被重复铺开，所以周期要整除 32）
  g.strokeStyle = fret;
  g.lineWidth = 1.4;
  g.lineJoin = 'miter';
  const meander = (x, y, s) => {
    // 一个「回」：从左下进，绕一圈到右下出
    g.beginPath();
    g.moveTo(x, y + s);
    g.lineTo(x, y);
    g.lineTo(x + s * 0.75, y);
    g.lineTo(x + s * 0.75, y + s * 0.62);
    g.lineTo(x + s * 0.3, y + s * 0.62);
    g.lineTo(x + s * 0.3, y + s * 0.3);
    g.moveTo(x, y + s);
    g.lineTo(x + 16, y + s);
    g.stroke();
  };
  const top = 5,
    s = 11;
  for (let x = 0; x < Z; x += 16) {
    meander(x + 2, top, s);
    g.save();
    g.translate(Z, Z);
    g.rotate(Math.PI);
    meander(x + 2, top, s);
    g.restore();
  }
  for (let y = 0; y < Z; y += 16) {
    g.save();
    g.translate(0, Z);
    g.rotate(-Math.PI / 2);
    meander(y + 2, top, s);
    g.restore();
    g.save();
    g.translate(Z, 0);
    g.rotate(Math.PI / 2);
    meander(y + 2, top, s);
    g.restore();
  }
  // 四角：盖一块绫，压一枚金色方回纹
  for (const [cx, cy] of [
    [0, 0],
    [Z - band, 0],
    [0, Z - band],
    [Z - band, Z - band],
  ]) {
    g.fillStyle = silk;
    g.fillRect(cx, cy, band, band);
    g.strokeStyle = gold;
    g.lineWidth = 1.5;
    const m = 4,
      q = band - m * 2;
    g.strokeRect(cx + m, cy + m, q, q);
    g.beginPath();
    g.moveTo(cx + m + 3, cy + m + q);
    g.lineTo(cx + m + 3, cy + m + 3);
    g.lineTo(cx + m + q - 3, cy + m + 3);
    g.lineTo(cx + m + q - 3, cy + m + q - 4);
    g.lineTo(cx + m + 7, cy + m + q - 4);
    g.lineTo(cx + m + 7, cy + m + 7);
    g.lineTo(cx + m + q - 7, cy + m + 7);
    g.lineTo(cx + m + q - 7, cy + m + q - 8);
    g.stroke();
  }
  // 外缘一道深色、内缘金线 + 一道墨线
  g.strokeStyle = 'rgba(10,12,16,.85)';
  g.lineWidth = 1.5;
  g.strokeRect(0.75, 0.75, Z - 1.5, Z - 1.5);
  g.strokeStyle = gold;
  g.lineWidth = 2;
  g.strokeRect(band + 1, band + 1, Z - band * 2 - 2, Z - band * 2 - 2);
  g.strokeStyle = 'rgba(28,26,23,.55)';
  g.lineWidth = 1;
  g.strokeRect(band + 4.5, band + 4.5, Z - band * 2 - 9, Z - band * 2 - 9);
  return c.toDataURL('image/png');
}

// 朱砂印：方印，边缘不齐，印泥有斑驳
function sealStamp(w, h, rgb, seed) {
  const k = 2;
  const c = canvas(w * k, h * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  const r = rand(seed);
  const m = Math.min(w, h) * 0.06;
  const SW = w - m * 2,
    SH = h - m * 2;
  const pts = [];
  const side = (x0, y0, x1, y1) => {
    const n = Math.max(6, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push([x0 + (x1 - x0) * t + (r() - 0.5) * 1.6, y0 + (y1 - y0) * t + (r() - 0.5) * 1.6]);
    }
  };
  side(m, m, m + SW, m);
  side(m + SW, m, m + SW, m + SH);
  side(m + SW, m + SH, m, m + SH);
  side(m, m + SH, m, m);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, `rgb(${rgb.map((v) => Math.min(255, v + 18)).join(',')})`);
  gr.addColorStop(1, `rgb(${rgb.map((v) => Math.round(v * 0.82)).join(',')})`);
  g.fillStyle = gr;
  g.fill();
  // 内框一道留白
  const b = Math.min(w, h) * 0.075;
  g.strokeStyle = 'rgba(250,236,214,.85)';
  g.lineWidth = Math.max(1.4, Math.min(w, h) * 0.032);
  g.strokeRect(m + b, m + b, SW - b * 2, SH - b * 2);
  // 印泥斑驳：缺口、细点
  g.globalCompositeOperation = 'destination-out';
  const n = Math.round((w * h) / 90);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`;
    g.beginPath();
    g.arc(m + r() * SW, m + r() * SH, 0.3 + r() * 1.4, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.beginPath();
    const ex = r() < 0.5 ? m + r() * 3 : m + SW - r() * 3;
    g.arc(ex, m + r() * SH, 1 + r() * 2, 0, 7);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  return c.toDataURL('image/png');
}

// 小面板的角花：一枚 18×18 的回纹角，四个方向
function cornerSvg(rot, col) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 18 18'><g transform='rotate(${rot} 9 9)' fill='none' stroke='${col}' stroke-width='1.4' stroke-linecap='square'><path d='M1 17V1h16'/><path d='M4.5 14V4.5H14V11H8V8h3'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function applySkin(style) {
  const t0 = performance.now();
  style.setProperty('--brush-ink', `url(${brushStroke(360, 96, [26, 24, 21], 11)})`);
  style.setProperty('--brush-red', `url(${brushStroke(360, 96, [160, 36, 22], 5, { sheen: true })})`);
  style.setProperty('--brush-wash', `url(${brushStroke(420, 110, [40, 36, 30], 23, { core: 0.5, thick: 0.4 })})`);
  style.setProperty('--brush-band', `url(${brushStroke(400, 70, [0, 0, 0], 17, { core: 0.9 })})`);
  style.setProperty('--brush-paper', `url(${brushStroke(420, 110, [248, 242, 226], 31, { core: 0.82, thick: 0.4 })})`);
  style.setProperty('--mount', `url(${mountFrame()})`);
  style.setProperty('--mount-warm', `url(${mountFrame({ silk: '#4a2e22', fret: 'rgba(230,190,140,.26)' })})`);
  const gold = 'rgba(166,124,40,.85)';
  style.setProperty('--cn-tl', cornerSvg(0, gold));
  style.setProperty('--cn-tr', cornerSvg(90, gold));
  style.setProperty('--cn-br', cornerSvg(180, gold));
  style.setProperty('--cn-bl', cornerSvg(270, gold));
  for (let i = 1; i <= 3; i++) style.setProperty('--enso-' + i, `url(${enso(96, '#1c1a17', 40 + i * 7)})`);
  style.setProperty('--enso-red', `url(${enso(96, '#9b2414', 61)})`);
  style.setProperty('--enso-gold', `url(${enso(96, '#9a6c14', 67)})`);
  style.setProperty('--seal', `url(${sealStamp(80, 80, [168, 38, 24], 5)})`);
  style.setProperty('--seal-wide', `url(${sealStamp(164, 70, [172, 40, 24], 9)})`);
  style.setProperty('--seal-tall', `url(${sealStamp(112, 100, [172, 40, 24], 13)})`);
  return performance.now() - t0;
}
