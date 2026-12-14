// 本地存档：一局进度（run）、长期进度（meta）、设置（settings）
const KEY = { run: 'shanhai.run.v1', meta: 'shanhai.meta.v1', settings: 'shanhai.settings.v1' };
const mem = {}; // localStorage 不可用时（如隐私模式）退回内存
let frozen = false; // 导入或清除之后、刷新之前不再写入，免得关页时把旧进度存回去

function read(k) {
  try {
    const s = globalThis.localStorage?.getItem(k);
    return s ? JSON.parse(s) : mem[k] ?? null;
  } catch (e) {
    return mem[k] ?? null;
  }
}
function write(k, v) {
  if (frozen) return;
  try {
    if (v == null) {
      globalThis.localStorage?.removeItem(k);
      delete mem[k];
    } else {
      const s = JSON.stringify(v);
      mem[k] = v;
      globalThis.localStorage?.setItem(k, s);
    }
  } catch (e) {
    mem[k] = v;
  }
}

export const loadRun = () => read(KEY.run);
export const saveRun = (run) => write(KEY.run, run);
export const clearRun = () => write(KEY.run, null);

export const DEFAULT_SETTINGS = {
  music: 0.55,
  sfx: 0.8,
  speed: 1, // 动画速度倍率 1 / 1.5 / 2
  shake: true,
  confirmEnd: false, // 还有可出的牌时结束回合是否确认
  tutorial: true,
  haptics: true,
  lowPower: false, // 省电模式：粒子减半、循环动效只播一遍、更快进入闲置
  cardTip: false, // 选中 / 悬停手牌时自动浮出释义框（默认关：挡操作；长按或右键随时可看详情）
};
export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...(read(KEY.settings) || {}) };
}
export const saveSettings = (s) => write(KEY.settings, s);

export function defaultMeta() {
  return {
    v: 1,
    chars: {}, // charId -> { runs, wins, maxAsc, bestFloor }
    seen: { cards: {}, relics: {}, enemies: {}, potions: {} },
    history: [], // 最近的对局记录
    totals: { runs: 0, wins: 0, unity: 0, kills: 0, playMs: 0 },
    tutorialDone: false,
    daily: {}, // 每日一卷：日期 -> 当日最好成绩
  };
}
export function loadMeta() {
  const m = read(KEY.meta);
  if (!m) return defaultMeta();
  const d = defaultMeta();
  return { ...d, ...m, seen: { ...d.seen, ...(m.seen || {}) }, totals: { ...d.totals, ...(m.totals || {}) } };
}
export const saveMeta = (m) => write(KEY.meta, m);
export function wipeAll() {
  write(KEY.run, null);
  write(KEY.meta, null);
  write(KEY.settings, null);
  frozen = true;
}

// —— 导出 / 导入 ——
// 存档码：SHMJ1 + 方式（z 压缩 / j 未压缩）+ ':' + base64。三份存档一起打包，换设备时整体搬过去。
const TAG = 'SHMJ1';
export const SAVE_FORMAT = 1;
export function snapshot() {
  return { g: 'shanhai', f: SAVE_FORMAT, t: Date.now(), meta: read(KEY.meta), run: read(KEY.run), settings: read(KEY.settings) };
}
function toB64(u) {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(s) {
  const b = atob(s);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}
async function pipe(u, stream) {
  return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(stream)).arrayBuffer());
}
export async function encodeSave(o) {
  let u = new TextEncoder().encode(JSON.stringify(o));
  let mode = 'j';
  if (globalThis.CompressionStream) {
    try {
      u = await pipe(u, new CompressionStream('deflate'));
      mode = 'z';
    } catch (e) {}
  }
  return `${TAG}${mode}:${toB64(u)}`;
}
// 允许前后夹着别的文字（聊天记录、文件说明），也容忍中间的换行与空格
export async function decodeSave(text) {
  const m = /SHMJ1([zj]):([A-Za-z0-9+/]+={0,2})/.exec(String(text || '').replace(/\s+/g, ''));
  if (!m) throw new Error('没有找到存档码');
  let u;
  try {
    u = fromB64(m[2]);
  } catch (e) {
    throw new Error('存档码不完整');
  }
  if (m[1] === 'z') {
    if (!globalThis.DecompressionStream) throw new Error('这台设备的浏览器版本太旧，读不了这份存档');
    try {
      u = await pipe(u, new DecompressionStream('deflate'));
    } catch (e) {
      throw new Error('存档码不完整或已损坏');
    }
  }
  let o;
  try {
    o = JSON.parse(new TextDecoder().decode(u));
  } catch (e) {
    throw new Error('存档码已损坏');
  }
  if (o?.g !== 'shanhai' || !o.meta || typeof o.meta !== 'object' || !o.meta.chars) throw new Error('这不是山海墨卷的存档');
  if ((o.f || 1) > SAVE_FORMAT) throw new Error('这份存档来自更新的版本，请先更新游戏');
  return o;
}
// 整体覆盖本机存档；之后应立即刷新页面
export function restoreSave(o) {
  write(KEY.meta, o.meta);
  write(KEY.run, o.run || null);
  write(KEY.settings, o.settings || null);
  frozen = true;
}
