// 修为与藏经阁：跨局的成长
// · 修为：每位主角各自修炼。每局结束把本局功德（score）记作修为，攒满升一级，
//   境界自炼气至渡劫，每级解锁一项开局加成；满级之后每级仍有起始生命 +1，修行没有尽头。
// · 藏经阁：每局结束时，牌组里的非起始牌各收录一次；收录过的牌可在开局时带入（带牌位随修为增加），
//   同一张牌收录满 MASTER 次即「参悟」，带入时已是升级版。
import { CARDS } from '../data/cards.js';
import { cnNum } from '../core/util.js';

export const REALMS = ['炼气', '筑基', '结丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'];
const STAGES = ['初期', '中期', '后期'];
export const MASTER = 3;

export function realmName(lv) {
  const i = Math.floor((lv - 1) / 3);
  if (i < REALMS.length) return `${REALMS[i]}·${STAGES[(lv - 1) % 3]}`;
  return `渡劫·${cnNum(lv - REALMS.length * 3 + 3)}重`;
}
// 从 lv 升到 lv+1 需要的修为
export const xpNeed = (lv) => 100 + 40 * (lv - 1);

// 等级 → 加成（同一张表三位主角共用）
export const PERKS = [
  { lv: 2, k: 'hp', n: 4 },
  { lv: 3, k: 'shi', n: 1 },
  { lv: 4, k: 'slot', n: 1 },
  { lv: 5, k: 'gold', n: 30 },
  { lv: 6, k: 'potion', n: 1 },
  { lv: 7, k: 'hp', n: 4 },
  { lv: 8, k: 'slot', n: 1 },
  { lv: 9, k: 'choice', n: 1 },
  { lv: 10, k: 'unityDmg', n: 5 },
  { lv: 11, k: 'upStart', n: 2 },
  { lv: 12, k: 'slot', n: 1 },
  { lv: 13, k: 'gold', n: 40 },
  { lv: 14, k: 'relic', n: 1 },
  { lv: 15, k: 'hp', n: 6 },
  { lv: 16, k: 'unityDraw', n: 1 },
  { lv: 17, k: 'slot', n: 1 },
  { lv: 18, k: 'rest', n: 10 },
  { lv: 19, k: 'upStart', n: 2 },
  { lv: 20, k: 'relicU', n: 1 },
  { lv: 21, k: 'slot', n: 1 },
];
export const PERK_MAX = PERKS[PERKS.length - 1].lv;
export const PERK_TEXT = {
  hp: (n) => `起始生命 +${n}`,
  shi: (n) => `每场战斗开局即有 ${n} 点势`,
  slot: () => '藏经阁多一个带牌位',
  gold: (n) => `起始金币 +${n}`,
  potion: (n) => `开局获得 ${n} 枚随机丹药`,
  choice: (n) => `战后卡牌奖励多 ${n} 个选项`,
  unityDmg: (n) => `五行归一伤害 +${n}`,
  upStart: (n) => `起始牌组随机 ${n} 张已升级`,
  relic: () => '开局获得一件随机法宝',
  unityDraw: (n) => `五行归一多抽 ${n} 张牌`,
  rest: (n) => `洞府打坐多回复 ${n}% 生命`,
  relicU: () => '开局法宝至少是灵品',
};
export const perkText = (p) => PERK_TEXT[p.k](p.n);
// 某一级解锁的加成（满级后每级起始生命 +1）
export function perksOf(lv) {
  if (lv > PERK_MAX) return [{ lv, k: 'hp', n: 1 }];
  return PERKS.filter((p) => p.lv === lv);
}

// ---------- 存档 ----------
// 旧存档没有修为：按已有的对局记录补上（之前的修行也算数），并把见过的牌收入藏经阁
export function ensureGrowth(meta) {
  if (meta.grow) return;
  meta.grow = {};
  meta.coll = {};
  meta.loadout = {};
  for (const h of meta.history || []) addXp(growthOf(meta, h.char), h.score || 0);
  for (const id of Object.keys(meta.seen?.cards || {})) if (collectable(id)) meta.coll[id] = 1;
}
export function growthOf(meta, charId) {
  meta.grow ||= {};
  return (meta.grow[charId] ||= { lv: 1, xp: 0 });
}
// 加修为；返回这次升上的各级及其加成
export function addXp(g, n) {
  g.xp += Math.max(0, Math.round(n));
  const ups = [];
  while (g.xp >= xpNeed(g.lv)) {
    g.xp -= xpNeed(g.lv);
    g.lv++;
    ups.push({ lv: g.lv, perks: perksOf(g.lv) });
  }
  return ups;
}

// ---------- 藏经阁 ----------
const collectable = (id) => {
  const d = CARDS[id];
  return d && d.rar !== 'S' && d.rar !== 'X' && d.type !== 'sts' && d.type !== 'cur';
};
// 一局结束：牌组里的非起始牌各收录一次（同名只算一次）。返回第一次收录的牌
export function collectRun(meta, run) {
  meta.coll ||= {};
  const fresh = [];
  for (const id of new Set(run.deck.map((c) => c.id))) {
    if (!collectable(id)) continue;
    if (!meta.coll[id]) fresh.push(id);
    meta.coll[id] = (meta.coll[id] || 0) + 1;
  }
  return fresh;
}
// 这位主角能带入的收录牌（专属牌只能本人带）
export function loadoutPool(meta, charId) {
  return Object.keys(meta.coll || {}).filter((id) => collectable(id) && (!CARDS[id].char || CARDS[id].char === charId));
}
export const mastered = (meta, id) => (meta.coll?.[id] || 0) >= MASTER;
// 当前的带牌（去掉已不可带的）
export function loadoutOf(meta, charId, slots) {
  const pool = new Set(loadoutPool(meta, charId));
  return (meta.loadout?.[charId] || []).filter((id) => pool.has(id)).slice(0, slots);
}

// ---------- 开局加成 ----------
export function boonsFor(meta, charId) {
  const g = growthOf(meta, charId);
  const b = { lv: g.lv, hp: 0, gold: 0, potions: 0, relic: null, shi: 0, upStart: 0, slots: 0, mods: {}, rmods: {}, loadout: [] };
  for (let lv = 2; lv <= g.lv; lv++)
    for (const p of perksOf(lv)) {
      if (p.k === 'hp') b.hp += p.n;
      else if (p.k === 'gold') b.gold += p.n;
      else if (p.k === 'potion') b.potions += p.n;
      else if (p.k === 'shi') b.shi += p.n;
      else if (p.k === 'upStart') b.upStart += p.n;
      else if (p.k === 'slot') b.slots += p.n;
      else if (p.k === 'relic') b.relic ||= 'C';
      else if (p.k === 'relicU') b.relic = 'U';
      else if (p.k === 'choice') b.rmods.cardChoices = (b.rmods.cardChoices || 0) + p.n;
      else if (p.k === 'rest') b.rmods.restHeal = (b.rmods.restHeal || 0) + p.n / 100;
      else if (p.k === 'unityDmg' || p.k === 'unityDraw') b.mods[p.k] = (b.mods[p.k] || 0) + p.n;
    }
  b.loadout = loadoutOf(meta, charId, b.slots).map((id) => ({ id, up: mastered(meta, id) }));
  return b;
}
