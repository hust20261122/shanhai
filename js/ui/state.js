// 界面层共享状态：设置、长期进度、当前一局
import { loadSettings, saveSettings, loadMeta, saveMeta, loadRun, saveRun, clearRun } from '../core/save.js';
import { ensureGrowth } from '../engine/growth.js';

export const settings = loadSettings();
export const meta = loadMeta();
if (!meta.grow) {
  ensureGrowth(meta); // 旧存档补上修为与藏经阁
  saveMeta(meta);
}
export const app = { run: loadRun(), screen: null, version: '1.0.0' };

export function persistSettings() {
  saveSettings(settings);
}
export function persistMeta() {
  saveMeta(meta);
}
export function persistRun() {
  if (app.run) {
    const now = Date.now();
    if (app.lastTick) app.run.stats.playMs += Math.min(now - app.lastTick, 60000);
    app.lastTick = now;
    scanSeen();
    saveRun(app.run);
  }
}
// 把本局见过的卡牌 / 法宝 / 丹药记入图录
export function scanSeen() {
  const r = app.run;
  if (!r) return;
  let ch = false;
  const mark = (kind, id) => {
    if (id && !meta.seen[kind][id]) {
      meta.seen[kind][id] = 1;
      ch = true;
    }
  };
  for (const c of r.deck) mark('cards', c.id);
  for (const x of r.relics) mark('relics', x.id);
  for (const p of r.potions) mark('potions', p);
  if (ch) persistMeta();
}
export function dropRun() {
  app.run = null;
  clearRun();
}
export function markSeen(kind, id) {
  if (!meta.seen[kind][id]) {
    meta.seen[kind][id] = 1;
    persistMeta();
  }
}
