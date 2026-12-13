// 本地存档：一局进度（run）、长期进度（meta）、设置（settings）
const KEY = { run: 'shanhai.run.v1', meta: 'shanhai.meta.v1', settings: 'shanhai.settings.v1' };
const mem = {}; // localStorage 不可用时（如隐私模式）退回内存

function read(k) {
  try {
    const s = globalThis.localStorage?.getItem(k);
    return s ? JSON.parse(s) : mem[k] ?? null;
  } catch (e) {
    return mem[k] ?? null;
  }
}
function write(k, v) {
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
}
