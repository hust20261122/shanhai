// 通用小工具（引擎与界面共用，不依赖 DOM）
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const deepClone = (o) => JSON.parse(JSON.stringify(o));
export const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + f(x), 0);

export function groupBy(arr, f) {
  const m = {};
  for (const x of arr) (m[f(x)] ||= []).push(x);
  return m;
}

export function fmtTime(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}时${m % 60}分` : `${m}分${s % 60}秒`;
}

export const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function cnNum(n) {
  if (n <= 10) return CN_NUM[n];
  if (n < 20) return '十' + (n % 10 ? CN_NUM[n % 10] : '');
  if (n < 100) return CN_NUM[Math.floor(n / 10)] + '十' + (n % 10 ? CN_NUM[n % 10] : '');
  return String(n);
}
