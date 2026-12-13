// 一局游戏的进程：地图、遭遇、奖励、坊市、洞府、奇遇、换卷
import { RNG, randomSeed } from '../core/rng.js';
import { CARDS, cardPool, canUpgrade } from '../data/cards.js';
import { CHARACTERS } from '../data/characters.js';
import { RELICS, relicPool } from '../data/relics.js';
import { POTIONS, potionPool } from '../data/potions.js';
import { ENCOUNTERS, ENEMIES } from '../data/enemies.js';
import { EVENTS } from '../data/events.js';
import { genMap } from './mapgen.js';
import { ascMods } from './asc.js';
import { createCombatState } from './combat.js';
import { OMENS, AFFIX, AFFIX_GOLD } from '../data/omens.js';
import { ELS } from '../core/elements.js';

export const RUN_VERSION = 1;

// ---------- 创建 ----------
// boons：修为带来的开局加成（engine/growth.js 的 boonsFor），可省略
export function newRun(charId, asc = 0, seed = randomSeed(), boons = null) {
  const ch = CHARACTERS[charId];
  const am = ascMods(asc);
  const run = {
    v: RUN_VERSION,
    seed,
    char: charId,
    asc,
    act: 1,
    floor: 0,
    hp: ch.hp - am.startHpLoss,
    maxHp: ch.hp - am.startHpLoss,
    gold: ch.gold,
    deck: [],
    relics: [],
    potions: [null, null, null],
    potionSlots: 3,
    map: null,
    pos: null,
    path: [],
    rng: { map: seed ^ 0x1f2e3d, card: seed ^ 0x51ab, combat: seed ^ 0x77c3, event: seed ^ 0x9e1, shop: seed ^ 0x3b5, misc: seed ^ 0xa11 },
    screen: 'map',
    combat: null,
    reward: null,
    event: null,
    shop: null,
    rareBonus: -5,
    potionChance: 40,
    fights: 0,
    encHist: [],
    eliteHist: [],
    seenEvents: [],
    removes: 0,
    uidNext: 1,
    bossSeen: [],
    stats: { kills: 0, dmgDealt: 0, dmgTaken: 0, cardsPlayed: 0, sheng: 0, unity: 0, elites: 0, bosses: 0, potions: 0, goldEarned: 0, floors: 0, start: Date.now(), playMs: 0 },
    log: [],
  };
  for (const id of ch.deck) addCard(run, id, false, { silent: true });
  if (am.curse) addCard(run, 'xinmo', false, { silent: true });
  gainRelic(run, ch.relic);
  if (boons) applyBoons(run, boons);
  startAct(run, 1);
  return run;
}
function applyBoons(run, b) {
  run.boons = { lv: b.lv, shi: b.shi || 0, mods: b.mods || {}, rmods: b.rmods || {} };
  run.hp += b.hp || 0;
  run.maxHp += b.hp || 0;
  run.gold += b.gold || 0;
  if (b.upStart) upgradeRandom(run, b.upStart, (c) => CARDS[c.id].rar === 'S');
  for (const c of b.loadout || []) addCard(run, c.id, c.up, { silent: true });
  for (let i = 0; i < (b.potions || 0); i++) gainPotion(run, randomPotion(run));
  if (b.relic) {
    const id = randomRelic(run, b.relic);
    if (id) gainRelic(run, id);
  }
}

export function startAct(run, act) {
  run.act = act;
  run.map = genMap(run, act);
  const rng = new RNG(run.rng, 'map');
  run.map.boss = rng.pick(ENCOUNTERS[act].boss);
  run.map.bossVar = rollBossVariant(run, rng, run.map.boss[0]);
  run.pos = null;
  run.path = [];
  run.fights = 0;
  run.screen = 'map';
}

// ---------- 局外修正 ----------
export function rmod(run, name, v) {
  const b = run.boons?.rmods?.[name];
  if (b) v += b;
  const om = run.map?.omen && OMENS[run.map.omen]?.rmods?.[name];
  if (om) v = om(v, run);
  for (const r of run.relics) {
    const f = RELICS[r.id]?.rmods?.[name];
    if (f) v = f(v, run, r);
  }
  return v;
}
const hasFlag = (run, flag) => run.relics.some((r) => RELICS[r.id]?.[flag]);

// ---------- 牌组 ----------
export function addCard(run, id, up = false, o = {}) {
  if (!CARDS[id]) throw new Error('未知卡牌 ' + id);
  if (!up && rmod(run, 'autoUpgrade', false) && canUpgrade({ id, up: false })) up = true;
  const c = { uid: 'c' + run.uidNext++, id, up: !!up };
  if (o.el) c.el = o.el;
  run.deck.push(c);
  if (!o.silent) logRun(run, `获得卡牌「${CARDS[id].name}${up ? '+' : ''}」`);
  return c;
}
export function findCard(run, uid) {
  return run.deck.find((c) => c.uid === uid);
}
export function removeCard(run, uid) {
  const i = run.deck.findIndex((c) => c.uid === uid);
  if (i >= 0) {
    logRun(run, `移除卡牌「${CARDS[run.deck[i].id].name}」`);
    run.deck.splice(i, 1);
  }
}
export function upgradeCard(run, uid) {
  const c = findCard(run, uid);
  if (c && canUpgrade(c)) c.up = true;
}
export function upgradeRandom(run, n, filter = () => true) {
  const rng = new RNG(run.rng, 'misc');
  const cands = rng.shuffle(run.deck.filter((c) => canUpgrade(c) && filter(c)));
  const done = cands.slice(0, n);
  for (const c of done) c.up = true;
  return done;
}
export function transformCard(run, uid) {
  const c = findCard(run, uid);
  if (!c) return null;
  const rng = new RNG(run.rng, 'misc');
  const d = CARDS[c.id];
  const rar = ['C', 'U', 'R'].includes(d.rar) ? d.rar : 'C';
  const pool = cardPool(run.char).filter((x) => x.rar === rar && x.id !== c.id);
  const nid = rng.pick(pool).id;
  removeCard(run, uid);
  return addCard(run, nid, c.up && canUpgrade({ id: nid }));
}
export function duplicateCard(run, uid) {
  const c = findCard(run, uid);
  if (!c) return null;
  const copy = { uid: 'c' + run.uidNext++, id: c.id, up: c.up };
  if (c.el) copy.el = c.el;
  run.deck.push(copy);
  return copy;
}
export function setCardEl(run, uid, el) {
  const c = findCard(run, uid);
  if (c) c.el = el;
}
// 供事件 / 界面调用的牌组选择操作
export function applyPick(run, mode, uids, extra) {
  for (const uid of uids) {
    if (mode === 'remove') removeCard(run, uid);
    else if (mode === 'upgrade') upgradeCard(run, uid);
    else if (mode === 'transform') transformCard(run, uid);
    else if (mode === 'duplicate') duplicateCard(run, uid);
    else if (mode === 'element') setCardEl(run, uid, extra);
  }
}
export function pickable(run, mode) {
  if (mode === 'upgrade') return run.deck.filter(canUpgrade);
  if (mode === 'element') return run.deck.filter((c) => !['sts', 'cur'].includes(CARDS[c.id].type));
  if (mode === 'duplicate' || mode === 'transform') return run.deck.filter((c) => CARDS[c.id].type !== 'cur' || mode === 'transform');
  return run.deck.slice();
}

// ---------- 法宝 / 丹药 / 金币 / 生命 ----------
export function gainRelic(run, id) {
  if (!RELICS[id] || run.relics.some((r) => r.id === id)) return false;
  const r = { id };
  run.relics.push(r);
  RELICS[id].onPickup?.(run, r, API);
  logRun(run, `获得法宝「${RELICS[id].name}」`);
  return true;
}
export function randomRelic(run, rar, rngKey = 'misc') {
  const rng = new RNG(run.rng, rngKey);
  const owned = new Set(run.relics.map((r) => r.id));
  const order = { C: ['C', 'U', 'R'], U: ['U', 'C', 'R'], R: ['R', 'U', 'C'], B: ['B'], P: ['P', 'U', 'C'], E: ['E'] }[rar] || ['C'];
  for (const r of order) {
    const pool = relicPool(r, run.char).filter((id) => !owned.has(id) && !(hasFlag(run, 'noPotion') && id === 'danfang'));
    if (pool.length) return rng.pick(pool);
  }
  return null;
}
export function rollRelicRarity(run, rngKey = 'misc') {
  const rng = new RNG(run.rng, rngKey);
  return rng.weighted([['C', 50], ['U', 33], ['R', 17]]);
}
export function canGainPotion(run) {
  return !hasFlag(run, 'noPotion') && run.potions.includes(null);
}
export function gainPotion(run, id) {
  if (!canGainPotion(run)) return false;
  run.potions[run.potions.indexOf(null)] = id;
  return true;
}
export function randomPotion(run, rngKey = 'misc') {
  const rng = new RNG(run.rng, rngKey);
  const rar = rng.weighted([['C', 65], ['U', 30], ['R', 5]]);
  return rng.pick(potionPool(rar));
}
export function usePotionOutside(run, slot) {
  const id = run.potions[slot];
  const d = POTIONS[id];
  if (!d || !d.outside) return false;
  d.useOutside(run);
  run.potions[slot] = null;
  run.stats.potions++;
  return true;
}
export function discardPotion(run, slot) {
  run.potions[slot] = null;
}
export function gainGold(run, n) {
  n = Math.round(rmod(run, 'goldMult', n) * ascMods(run.asc).gold);
  run.gold += n;
  run.stats.goldEarned += n;
  return n;
}
export function loseGold(run, n) {
  run.gold = Math.max(0, run.gold - n);
}
export function healRun(run, n) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + Math.max(0, Math.floor(n)));
  return run.hp - before;
}
export function damageRun(run, n) {
  run.hp = Math.max(1, run.hp - n); // 奇遇中的伤害不会致死
}
export function gainMaxHp(run, n) {
  run.maxHp = Math.max(1, run.maxHp + n);
  if (n > 0) run.hp += n;
  run.hp = Math.min(run.hp, run.maxHp);
}

// ---------- 地图移动 ----------
export function reachable(run) {
  const m = run.map;
  if (!run.pos) return Object.values(m.nodes).filter((n) => n.r === 0).map((n) => n.id);
  if (run.pos === 'boss') return [];
  const cur = m.nodes[run.pos];
  if (cur.r === m.rows - 1) return ['boss'];
  return cur.next.slice();
}

export function enterNode(run, nodeId) {
  if (!reachable(run).includes(nodeId)) return false;
  run.pos = nodeId;
  run.path.push(nodeId);
  run.floor++;
  run.stats.floors++;
  let type = nodeId === 'boss' ? 'boss' : run.map.nodes[nodeId].type;
  if (type === 'mystery') {
    // 迷雾：踏入才知是什么。多为奇遇，也可能是妖兽、坊市、秘藏
    const rng = new RNG(run.rng, 'event');
    const w = [['event', 52], ['fight', 24], ['shop', 12], ['treasure', 12]];
    if (run.map.nodes[nodeId].r < 3) w[2][1] = 0;
    type = rng.weighted(w);
    run.map.nodes[nodeId].real = type;
  }
  run.nodeType = type;
  if (type === 'fight') startCombat(run, 'normal');
  else if (type === 'elite') startCombat(run, 'elite');
  else if (type === 'boss') startCombat(run, 'boss');
  else if (type === 'event') startEvent(run);
  else if (type === 'shop') {
    run.shop = genShop(run);
    run.screen = 'shop';
  } else if (type === 'rest') run.screen = 'rest';
  else if (type === 'treasure') {
    const rar = rollRelicRarity(run);
    const id = randomRelic(run, rar);
    run.reward = { kind: 'treasure', items: id ? [{ type: 'relic', id }] : [{ type: 'gold', n: 50 }], gold: 0 };
    const rng = new RNG(run.rng, 'misc');
    run.reward.items.push({ type: 'gold', n: rng.range(20, 40) });
    run.screen = 'treasure';
  }
  return true;
}

// ---------- 战斗 ----------
export function pickEncounter(run, kind) {
  const rng = new RNG(run.rng, 'combat');
  const E = ENCOUNTERS[run.act];
  if (kind === 'boss') return run.map.boss;
  if (kind === 'elite') {
    const opts = E.elite.filter((e) => e.join() !== run.eliteHist[run.eliteHist.length - 1]);
    const enc = rng.pick(opts);
    run.eliteHist.push(enc.join());
    return enc;
  }
  const weakCount = run.act === 1 ? 3 : 2;
  const pool = run.fights < weakCount ? E.weak : E.strong;
  const recent = run.encHist.slice(-2);
  let opts = pool.filter((e) => !recent.includes(e.join()));
  if (!opts.length) opts = pool;
  const enc = rng.pick(opts);
  run.encHist.push(enc.join());
  return enc;
}
// 妖兽异变：五行换属（画面与克制随之而变）、或带一个词缀。奇遇里写定的战斗不变
const EL_P = { normal: 0.2, elite: 0.3 };
const FIXED_EL = new Set(['zhulong', 'hundun']); // 自己会换属性的，不做五行异变
const canShift = (id) => !FIXED_EL.has(id) && ENEMIES[id].el !== 'none';
const AF_P = { normal: [0, 0.04, 0.08, 0.12], elite: [0, 0.2, 0.3, 0.4] };
function omenOf(run) {
  return run.map?.omen ? OMENS[run.map.omen] : null;
}
function rollVariant(run, rng, id, kind) {
  const def = ENEMIES[id];
  const om = omenOf(run);
  const boost = om?.variant || 1;
  const v = {};
  const others = ELS.filter((e) => e !== def.el);
  if (canShift(id)) {
    if (om?.bias && run.map.omenEl !== def.el && rng.chance(0.6)) v.el = run.map.omenEl;
    else if (rng.chance(Math.min(0.9, EL_P[kind] * boost))) v.el = rng.pick(others);
  }
  if (rng.chance(Math.min(0.9, AF_P[kind][run.act] * boost))) v.af = rng.pick(Object.keys(AFFIX));
  return v.el || v.af ? v : null;
}
// 首领：开卷时就定下（地图上看得见）。五行异变一半机会；卷二起才可能带词缀
function rollBossVariant(run, rng, id) {
  const def = ENEMIES[id];
  const om = omenOf(run);
  const v = {};
  if (canShift(id)) {
    if (om?.bias && run.map.omenEl !== def.el && rng.chance(0.6)) v.el = run.map.omenEl;
    else if (rng.chance(0.5)) v.el = rng.pick(ELS.filter((e) => e !== def.el));
  }
  if (run.act >= 2 && rng.chance(0.15)) v.af = rng.pick(Object.keys(AFFIX));
  return v.el || v.af ? v : null;
}
export function startCombat(run, kind, enemies) {
  const enc = enemies || pickEncounter(run, kind);
  if (kind === 'normal') run.fights++;
  let vars = null;
  if (!enemies) {
    if (kind === 'boss') vars = [run.map.bossVar || null];
    else {
      const rng = new RNG(run.rng, 'combat');
      vars = enc.map((id) => rollVariant(run, rng, id, kind));
    }
  }
  run.combat = createCombatState(run, enc, kind, vars);
  const nAf = (vars || []).filter((v) => v?.af).length;
  if (nAf) run.combat.goldBonus += nAf * (AFFIX_GOLD[run.act] || 10) * (kind === 'boss' ? 3 : 1);
  run.screen = 'combat';
  return run.combat;
}

// 战斗结束（combat.finish() 已调用后）
export function afterCombat(run) {
  const s = run.combat;
  if (s.result === 'lose') {
    run.screen = 'defeat';
    run.hp = 0;
    return;
  }
  if (s.result === 'escape') {
    run.combat = null;
    run.screen = 'map';
    return;
  }
  const kind = s.kind;
  if (kind === 'elite') run.stats.elites++;
  if (kind === 'boss') {
    run.stats.bosses++;
    run.bossSeen.push(run.map.boss.join());
  }
  run.reward = genCombatReward(run, kind, s.goldBonus || 0);
  run.combat = null;
  run.screen = 'reward';
}

export function genCombatReward(run, kind, goldBonus = 0) {
  const rng = new RNG(run.rng, 'misc');
  const items = [];
  const base = kind === 'boss' ? rng.range(95, 105) : kind === 'elite' ? rng.range(25, 35) : rng.range(10, 20);
  items.push({ type: 'gold', n: Math.round(rmod(run, 'goldMult', rmod(run, 'combatGold', base)) * ascMods(run.asc).gold) + goldBonus });
  if (kind !== 'boss') {
    const roll = rng.int(100);
    if (roll < run.potionChance && !hasFlag(run, 'noPotion')) {
      items.push({ type: 'potion', id: randomPotion(run) });
      run.potionChance -= 10;
    } else run.potionChance += 10;
  }
  if (kind === 'elite' && omenOf(run)?.eliteGold) items[0].n += omenOf(run).eliteGold;
  if (kind === 'elite') {
    const id = randomRelic(run, rollRelicRarity(run));
    if (id) items.push({ type: 'relic', id });
  }
  items.push({ type: 'card', options: rollCardChoices(run, kind) });
  if (kind === 'boss') items.push({ type: 'bossRelic', options: bossRelicChoices(run) });
  return { kind, items };
}

export function rollCardChoices(run, kind, n) {
  const rng = new RNG(run.rng, 'card');
  n = n || rmod(run, 'cardChoices', 3);
  const pool = cardPool(run.char);
  const aff = CHARACTERS[run.char].els;
  const out = [];
  for (let i = 0; i < n; i++) {
    let rar;
    if (kind === 'boss') rar = 'R';
    else {
      const roll = rng.int(100) + run.rareBonus;
      const rT = kind === 'elite' ? 10 : 3;
      const uT = kind === 'elite' ? 40 : 37;
      if (roll >= 100 - rT) {
        rar = 'R';
        run.rareBonus = -5;
      } else if (roll >= 100 - rT - uT) rar = 'U';
      else {
        rar = 'C';
        run.rareBonus = Math.min(run.rareBonus + 1, 40);
      }
    }
    const cands = pool.filter((d) => d.rar === rar && !out.some((o) => o.id === d.id));
    const id = rng.weighted(cands.map((d) => [d.id, d.char ? 2.2 : aff.includes(d.el) ? 1.7 : d.el === 'none' ? 0.6 : 1]));
    const upChance = run.act === 2 ? 0.12 : run.act === 3 ? 0.25 : 0;
    out.push({ id, up: rng.chance(upChance) || (rmod(run, 'autoUpgrade', false) && canUpgrade({ id })) });
  }
  return out;
}
export function bossRelicChoices(run) {
  const rng = new RNG(run.rng, 'misc');
  const owned = new Set(run.relics.map((r) => r.id));
  return rng.sample(relicPool('B', run.char).filter((id) => !owned.has(id)), 3);
}

// 领取奖励项
export function takeReward(run, idx, choice) {
  const it = run.reward?.items[idx];
  if (!it || it.taken) return false;
  if (it.type === 'gold') {
    run.gold += it.n;
    run.stats.goldEarned += it.n;
  } else if (it.type === 'potion') {
    if (!gainPotion(run, it.id)) return false;
  } else if (it.type === 'relic') gainRelic(run, it.id);
  else if (it.type === 'card') {
    if (choice == null) return false;
    const o = it.options[choice];
    addCard(run, o.id, o.up);
  } else if (it.type === 'bossRelic') {
    if (choice == null) return false;
    gainRelic(run, it.options[choice]);
  }
  it.taken = true;
  return true;
}
export function skipReward(run, idx) {
  const it = run.reward?.items[idx];
  if (it) it.taken = true;
}
// 离开奖励界面
export function leaveReward(run) {
  const kind = run.reward?.kind;
  run.reward = null;
  if (kind === 'boss') return nextAct(run);
  run.screen = 'map';
}
export function nextAct(run) {
  if (run.act >= 3) {
    run.screen = 'victory';
    return;
  }
  const am = ascMods(run.asc);
  healRun(run, Math.floor((run.maxHp - run.hp) * am.bossHeal));
  startAct(run, run.act + 1);
  run.screen = 'actIntro';
}

// ---------- 洞府 ----------
export function restOptions(run) {
  return {
    heal: !hasFlag(run, 'noRest'),
    upgrade: run.deck.some(canUpgrade),
    healAmount: Math.floor(run.maxHp * rmod(run, 'restHeal', ascMods(run.asc).restHeal)),
  };
}
export function restHeal(run) {
  const o = restOptions(run);
  if (!o.heal) return 0;
  return healRun(run, o.healAmount);
}

// ---------- 坊市 ----------
export function removeCost(run) {
  return Math.round(rmod(run, 'removeCost', 75 + 25 * run.removes));
}
export function genShop(run) {
  const rng = new RNG(run.rng, 'shop');
  const pool = cardPool(run.char);
  const aff = CHARACTERS[run.char].els;
  const price = (n) => Math.round(rmod(run, 'shopPrice', n) * (0.92 + rng.next() * 0.16));
  const cards = [];
  const pickCard = (filter, rar) => {
    const cands = pool.filter((d) => filter(d) && d.rar === rar && !cards.some((c) => c.id === d.id));
    return rng.weighted(cands.map((d) => [d.id, d.char ? 2 : aff.includes(d.el) ? 1.6 : 1]));
  };
  const rars = ['C', 'C', 'U', 'U', 'R'];
  for (const r of rars) {
    const id = pickCard((d) => d.el !== 'none', rng.chance(0.15) && r === 'C' ? 'U' : r);
    if (id) cards.push({ kind: 'card', id, up: false, price: price({ C: 50, U: 76, R: 150 }[CARDS[id].rar]) });
  }
  for (const r of ['U', 'R']) {
    const id = pickCard((d) => d.el === 'none', r);
    if (id) cards.push({ kind: 'card', id, up: false, price: price({ C: 60, U: 90, R: 175 }[CARDS[id].rar]) });
  }
  const sale = rng.int(5);
  cards[sale].price = Math.round(cards[sale].price / 2);
  cards[sale].sale = true;
  const relics = [];
  const owned = new Set(run.relics.map((r) => r.id));
  for (const rar of [rollRelicRarity(run, 'shop'), rollRelicRarity(run, 'shop'), 'P']) {
    const cands = relicPool(rar, run.char).filter((id) => !owned.has(id) && !relics.some((r) => r.id === id));
    const id = rng.pick(cands);
    if (id) relics.push({ kind: 'relic', id, price: price({ C: 150, U: 220, R: 290, P: 180 }[rar]) });
  }
  const potions = [];
  for (let i = 0; i < 3; i++) {
    const id = randomPotion(run, 'shop');
    potions.push({ kind: 'potion', id, price: price({ C: 50, U: 75, R: 110 }[POTIONS[id].rar]) });
  }
  return { cards, relics, potions, removed: false };
}
export function shopBuy(run, kind, idx) {
  const list = run.shop[kind];
  const it = list?.[idx];
  if (!it || it.sold || run.gold < it.price) return false;
  if (it.kind === 'potion' && !canGainPotion(run)) return false;
  run.gold -= it.price;
  it.sold = true;
  if (it.kind === 'card') addCard(run, it.id, it.up);
  else if (it.kind === 'relic') gainRelic(run, it.id);
  else if (it.kind === 'potion') gainPotion(run, it.id);
  return true;
}
export function shopRemove(run, uid) {
  const cost = removeCost(run);
  if (run.shop.removed || run.gold < cost) return false;
  run.gold -= cost;
  run.removes++;
  run.shop.removed = true;
  removeCard(run, uid);
  return true;
}

// ---------- 奇遇 ----------
export function startEvent(run) {
  const rng = new RNG(run.rng, 'event');
  const pool = Object.values(EVENTS).filter((e) => e.acts.includes(run.act) && !run.seenEvents.includes(e.id) && (!e.cond || e.cond(run)));
  // 少量概率改为遭遇战斗或坊市
  const roll = rng.int(100);
  if (roll < 10 || !pool.length) {
    startCombat(run, 'normal');
    run.combat.fromEvent = true;
    return;
  }
  const ev = rng.pick(pool);
  run.seenEvents.push(ev.id);
  run.event = { id: ev.id, stage: 'choose', data: ev.setup ? ev.setup(run, rng, API) : {} };
  run.screen = 'event';
}
export function eventChoices(run) {
  const ev = EVENTS[run.event.id];
  return ev.choices(run, run.event.data, API);
}
// 选择一个选项：返回 outcome（已写入 run.event）
export function chooseEvent(run, idx) {
  const ch = eventChoices(run)[idx];
  if (!ch || ch.disabled) return null;
  const rng = new RNG(run.rng, 'event');
  const out = ch.run(run, rng, API, run.event.data) || {};
  run.event.outcome = out;
  run.event.stage = out.pick ? 'pick' : out.cardChoice ? 'cards' : out.fight ? 'fight' : 'outcome';
  return out;
}
export function finishEventPick(run, uids, extra) {
  const out = run.event.outcome;
  applyPick(run, out.pick.mode, uids, extra);
  run.event.stage = 'outcome';
}
export function finishEventCards(run, choice) {
  const out = run.event.outcome;
  if (choice != null && out.cardChoice[choice]) addCard(run, out.cardChoice[choice].id, out.cardChoice[choice].up);
  run.event.stage = 'outcome';
}
export function eventFight(run) {
  const out = run.event.outcome;
  run.event = null;
  startCombat(run, out.fight.kind || 'elite', out.fight.enemies);
  if (out.fight.relic) run.combat.bonusRelic = true;
}
export function leaveEvent(run) {
  run.event = null;
  run.screen = 'map';
}

// ---------- 统计 ----------
export function logRun(run, text) {
  run.log.push({ f: run.floor, t: text });
  if (run.log.length > 120) run.log.shift();
}
export function score(run, won) {
  const s = run.stats;
  let sc = run.floor * 5 + s.elites * 25 + s.bosses * 60 + s.unity * 4 + Math.floor(s.kills * 1.5);
  if (won) sc += 300;
  sc = Math.round(sc * (1 + run.asc * 0.12));
  return sc;
}

// 供事件 / 法宝使用的接口集合
export const API = {
  addCard, removeCard, upgradeCard, upgradeRandom, transformCard, duplicateCard, setCardEl, gainRelic, randomRelic, rollRelicRarity,
  gainPotion, randomPotion, canGainPotion, gainGold, loseGold, healRun, damageRun, gainMaxHp, rollCardChoices, pickable, rmod,
};
export { ENEMIES };
