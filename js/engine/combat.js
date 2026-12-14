// 战斗引擎：纯逻辑。状态 s 可直接 JSON 序列化；表现层通过 fx 接口按顺序播放动画。
import { RNG } from '../core/rng.js';
import { GEN, OVER, isEl } from '../core/elements.js';
import { clamp } from '../core/util.js';
import { STATUS } from './statuses.js';
import { CARDS, SEEDS, PILLS, cardKw } from '../data/cards.js';
import { RELICS } from '../data/relics.js';
import { ENEMIES } from '../data/enemies.js';
import { POTIONS } from '../data/potions.js';
import { ascMods } from './asc.js';
import { AFFIX } from '../data/omens.js';

const noop = async () => {};
// 无界面时的 fx：全部空操作；选择类操作随机选
// 势满几点触发五行归一
export const UNITY = 5;
export const NOFX = new Proxy(
  {},
  {
    get(t, k) {
      if (k === 'choose') return async (o) => (o.optional && o.rng.chance(0.2) ? [] : o.rng.sample(o.cards, o.count));
      if (k === 'chooseElement') return async (o) => o.rng.pick(o.options);
      if (k === 'sync') return () => {};
      return noop;
    },
  },
);

const MAX_HAND = 10;
const MAX_SWORDS = 10;
const MAX_SEEDS = 4;

// ---------- 创建战斗状态 ----------
export function createCombatState(run, enemyIds, kind, vars = null) {
  const s = {
    kind, // normal | elite | boss
    turn: 0,
    phase: 'init',
    over: false,
    result: null,
    rng: (run.rng.combat = (Math.imul(run.rng.combat | 0, 1103515245) + 12345) >>> 0),
    p: { uid: 'p', isP: true, hp: run.hp, maxHp: run.maxHp, block: 0, energy: 0, st: {}, swords: 0, heat: 0, seeds: [] },
    enemies: [],
    draw: run.deck.map((c) => ({ uid: c.uid, id: c.id, up: c.up, el: c.el, m: {} })),
    hand: [],
    discard: [],
    exhaust: [],
    chain: { last: null, n: run.boons?.shi || 0, streak: 0 }, // last：相生链的上一属性；n：势（相生累积，满 UNITY 归一）；streak：当前连续相生次数
    tc: {},
    cc: { played: 0, exhausted: 0, unity: 0, attacks: 0 },
    uid: 1,
    goldBonus: 0,
  };
  const rng = new RNG(s, 'rng');
  enemyIds.forEach((id, i) => s.enemies.push(makeEnemy(s, run, id, rng, { v: vars?.[i] || null })));
  return s;
}

export function makeEnemy(s, run, id, rng, o = {}) {
  const def = ENEMIES[id];
  if (!def) throw new Error('未知敌人 ' + id);
  const am = ascMods(run.asc);
  const hpDef = typeof def.hp === 'function' ? def.hp(run) : def.hp;
  let hp = Array.isArray(hpDef) ? rng.range(hpDef[0], hpDef[1]) : hpDef;
  const tier = def.tier || 'normal';
  hp = Math.round(hp * (tier === 'boss' ? am.bossHp : tier === 'elite' ? am.eliteHp : am.normalHp));
  if (o.hp) hp = o.hp;
  const v = o.v;
  if (v?.af && AFFIX[v.af]?.hp) hp = Math.round(hp * (tier === 'boss' ? 1 + (AFFIX[v.af].hp - 1) * 0.6 : AFFIX[v.af].hp));
  const e = { uid: 'e' + s.uid++, id, hp, maxHp: hp, block: 0, st: {}, el: v?.el || def.el, intent: null, hist: [], alive: true, m: {} };
  if (v) e.v = v;
  if (def.init) def.init(e, rng, run);
  // 词缀带来的状态（按卷递增）
  const st = v?.af && AFFIX[v.af]?.st;
  if (st) for (const [k, arr] of Object.entries(st)) e.st[k] = (e.st[k] || 0) + arr[Math.min(arr.length, Math.max(1, run.act)) - 1];
  return e;
}

// ---------- 战斗类 ----------
export class Combat {
  constructor(run, s, fx = NOFX) {
    this.run = run;
    this.s = s;
    this.fx = fx;
    this.rng = new RNG(s, 'rng');
    this.am = ascMods(run.asc);
  }

  // ===== 查询 =====
  get p() {
    return this.s.p;
  }
  alive() {
    return this.s.enemies.filter((e) => e.alive);
  }
  isAlive(u) {
    return u.isP ? u.hp > 0 : u.alive;
  }
  randomEnemy() {
    return this.rng.pick(this.alive());
  }
  enemyBy(uid) {
    return this.s.enemies.find((e) => e.uid === uid);
  }
  hasPower(k) {
    return !!this.s.p.st[k];
  }
  hasRelic(id) {
    return this.run.relics.some((r) => r.id === id);
  }
  relic(id) {
    return this.run.relics.find((r) => r.id === id);
  }
  elOf(card) {
    return card.el || CARDS[card.id].el;
  }
  kwOf(card) {
    const k = cardKw(card);
    if (card.m?.retain) k.retain = true;
    return k;
  }
  costOf(card) {
    const def = CARDS[card.id];
    if (def.cost === 'X') return 0;
    if (def.cost == null) return 0;
    let c = card.up && def.costU != null ? def.costU : def.cost;
    if (card.costC != null) c = card.costC;
    if (card.costT != null) c = card.costT;
    c = this.mod('cardCost', c, card);
    return Math.max(0, c);
  }
  maxEnergy() {
    return this.mod('maxEnergy', 3);
  }
  // 同步修正：遍历法宝与玩家状态的 mods[name]
  mod(name, v, ...args) {
    const b = this.run.boons?.mods?.[name];
    if (b) v += b;
    for (const r of this.run.relics) {
      const f = RELICS[r.id]?.mods?.[name];
      if (f) v = f(v, this, r, ...args);
    }
    const st = this.s.p.st;
    for (const k in st) {
      const f = STATUS[k]?.mods?.[name];
      if (f) v = f(v, this, st[k], ...args);
    }
    return v;
  }
  // 异步事件：单位身上的状态 → 玩家法宝 → 敌人自身定义
  // 战斗一结束就停下后面的钩子；但收尾（finish）时 s.over 早已为真，那时要让「战斗胜利后」类钩子全部跑完
  async trigger(ev, u, ...args) {
    const halt = () => this.s.over && !this.s.finishing;
    if (u) {
      for (const k of Object.keys(u.st)) {
        const h = STATUS[k]?.hooks?.[ev];
        if (h && u.st[k]) await h(this, u, u.st[k], ...args);
        if (halt()) return;
      }
    }
    if (!u || u.isP) {
      for (const r of this.run.relics) {
        const h = RELICS[r.id]?.hooks?.[ev];
        if (h) await h(this, r, ...args);
        if (halt()) return;
      }
    } else {
      const h = ENEMIES[u.id]?.hooks?.[ev];
      if (h) await h(this, u, ...args);
    }
  }
  async broadcast(ev, ...args) {
    for (const e of this.alive()) {
      await this.trigger(ev, e, ...args);
      if (this.s.over) return;
    }
  }

  // ===== 流程 =====
  async start() {
    const s = this.s;
    s.phase = 'start';
    // 洗牌，固有牌置顶（数组末尾为牌堆顶）
    const innate = s.draw.filter((c) => this.kwOf(c).innate);
    const rest = this.rng.shuffle(s.draw.filter((c) => !this.kwOf(c).innate));
    s.draw = [...rest, ...innate];
    for (const e of s.enemies) this.decideIntent(e);
    this.fx.sync();
    await this.fx.combatIntro?.();
    await this.trigger('combatStart', s.p);
    if (s.over) return;
    await this.broadcast('combatStart');
    await this.startTurn();
  }

  async startTurn() {
    const s = this.s,
      p = s.p;
    if (s.over) return;
    s.turn++;
    s.phase = 'turnStart';
    s.tc = { played: 0, atk: 0, skl: 0, pow: 0, drawn: 0, sheng: 0, els: {}, firstAtkDone: false };
    // 护体清零。在你的回合之外得到的护体（战斗开始时的平安符、昊天塔，妖兽回合里触发的玲珑塔）
    // 还没挡过一轮攻击，这一次不清，留到下回合开始
    const carry = p.blockCarry || 0;
    p.blockCarry = 0;
    if (!this.hasPower('p_budong')) {
      const keep = Math.max(this.mod('blockKeep', 0, p.block), carry);
      p.block = Math.min(p.block, keep);
    }
    this.fx.sync();
    await this.fx.banner('player', s.turn);
    await this.tickBurn(p);
    if (s.over) return;
    let en = this.maxEnergy();
    if (p.st.shackle) en -= 1;
    p.energy = Math.max(0, en);
    await this.trigger('turnStart', p);
    if (s.over) return;
    let n = this.mod('handSize', 5, s.turn);
    if (p.st.nextDraw) {
      n += p.st.nextDraw;
      delete p.st.nextDraw;
    }
    if (p.st.p_shangshan) n += p.st.p_shangshan;
    await this.drawCards(n);
    if (s.over) return;
    await this.trigger('afterDraw', p);
    s.phase = 'player';
    this.fx.sync();
  }

  async endTurn() {
    const s = this.s,
      p = s.p;
    if (s.phase !== 'player' || s.over) return;
    s.phase = 'turnEnd';
    this.fx.sync();
    await this.trigger('turnEnd', p);
    if (s.over) return;
    // 手牌回合末效果（杂念、心魔等）
    for (const card of [...s.hand]) {
      const d = CARDS[card.id];
      if (d.onTurnEnd) await d.onTurnEnd(this, card);
      if (s.over) return;
    }
    // 弃牌
    const toDiscard = [],
      toExhaust = [],
      keep = [];
    for (const card of s.hand) {
      const k = this.kwOf(card);
      if (k.ethereal) toExhaust.push(card);
      else if (k.retain) keep.push(card);
      else toDiscard.push(card);
    }
    for (const c of [...toDiscard, ...toExhaust, ...keep]) c.costT = undefined; // 「本回合费用为0」不跟着保留的牌进下回合
    s.hand = keep;
    s.discard.push(...toDiscard);
    s.exhaust.push(...toExhaust);
    s.cc.exhausted += toExhaust.length;
    await this.fx.discardHand(toDiscard, toExhaust);
    for (const c of toExhaust) await this.trigger('exhaust', p, c);
    this.tickTurnEnd(p);
    if (s.over) return;
    await this.enemyTurn();
  }

  async enemyTurn() {
    const s = this.s;
    s.phase = 'enemy';
    this.fx.sync();
    await this.fx.banner('enemy', s.turn);
    for (const e of s.enemies) if (e.alive && !e.fresh && !e.st.keepBlock) e.block = 0;
    this.fx.sync();
    for (const e of [...s.enemies]) {
      if (!e.alive || e.fresh) continue;
      await this.tickBurn(e);
      if (s.over) return;
      if (!e.alive) continue;
      await this.trigger('turnStart', e);
      if (s.over) return;
      if (!e.alive) continue;
      if (e.st.frozen) {
        delete e.st.frozen;
        await this.fx.frozenSkip?.(e);
      } else {
        await this.enemyAct(e);
      }
      if (s.over) return;
      if (e.alive) {
        await this.trigger('turnEnd', e);
        this.tickTurnEnd(e);
      }
      if (s.over) return;
    }
    this.tickRound();
    for (const e of s.enemies) {
      delete e.fresh;
      if (e.alive) this.decideIntent(e);
    }
    this.fx.sync();
    await this.startTurn();
  }

  // 持有者回合结束：清掉「本回合」类（temp）
  tickTurnEnd(u) {
    for (const k of Object.keys(u.st)) if (STATUS[k]?.kind === 'temp') delete u.st[k];
    this.fx.sync();
  }
  // 一整轮（你的回合 + 妖兽回合）结束：持续回合类（dur）-1，「直到你下回合开始」类（round）清除。
  // 刚在这一轮的末段（你的回合结束时、妖兽回合里）挂上的 dur 这次不减：
  // 妖兽施加给你的破绽要在它们下一轮攻击时才生效，寒毒回合末给的寒霜要在你下回合才生效
  tickRound() {
    for (const u of [this.s.p, ...this.s.enemies.filter((e) => e.alive)]) {
      const jst = u.jst || {};
      for (const k of Object.keys(u.st)) {
        const d = STATUS[k];
        if (d?.kind === 'round') delete u.st[k];
        else if (d?.kind === 'dur' && !jst[k]) {
          u.st[k]--;
          if (u.st[k] <= 0) delete u.st[k];
        }
      }
      delete u.jst;
    }
    this.fx.sync();
  }

  async tickBurn(u) {
    const n = u.st.burn;
    if (!n) return;
    await this.dealDamage(null, u, n, { el: 'fire', burn: true, pierce: true });
    if (u.st.burn && !(!u.isP && this.hasPower('p_sanmei'))) this.addStatusRaw(u, 'burn', -1);
  }

  // ===== 敌人意图与行动 =====
  decideIntent(e) {
    const def = ENEMIES[e.id];
    const key = def.ai(this, e, this.rng);
    const m = def.moves[key];
    if (!m) throw new Error(`${e.id} 没有招式 ${key}`);
    e.hist.push(key);
    const intent = { key, i: m.i, name: m.name };
    if (m.dmg != null) {
      const d = typeof m.dmg === 'function' ? m.dmg(this, e) : m.dmg;
      intent.dmg = Math.round(d * this.am.enemyDmg);
      intent.hits = typeof m.hits === 'function' ? m.hits(this, e) : m.hits || 1;
    }
    e.intent = intent;
  }
  previewEnemyDmg(e) {
    if (!e.intent || e.intent.dmg == null) return null;
    return this.calcAttack(e, this.s.p, e.intent.dmg, e.el, {}).d;
  }
  async enemyAct(e) {
    const def = ENEMIES[e.id];
    const it = e.intent;
    const m = def.moves[it.key];
    await this.fx.enemyAct(e, it);
    if (m.pre) await m.pre(this, e, m);
    if (this.s.over || !e.alive) return;
    if (it.dmg != null) await this.eAttack(e, it.dmg, it.hits);
    if (this.s.over || !e.alive) return;
    if (m.block) await this.gainBlock(e, Math.round((typeof m.block === 'function' ? m.block(this, e) : m.block) * this.am.enemyBlock));
    if (m.allyBlock) for (const a of this.alive()) if (a !== e) await this.gainBlock(a, m.allyBlock);
    if (m.debuff) for (const [k, n] of Object.entries(m.debuff)) await this.applyStatus(this.s.p, k, n, e);
    if (m.self) for (const [k, n] of Object.entries(m.self)) await this.applyStatus(e, k, n, e);
    if (m.allies) for (const a of this.alive()) for (const [k, n] of Object.entries(m.allies)) await this.applyStatus(a, k, n, e);
    if (m.heal) await this.heal(e, typeof m.heal === 'function' ? m.heal(this, e) : m.heal);
    if (m.cards) for (const [id, where, n] of m.cards) await this.addCards(id, where, n);
    if (m.run) await m.run(this, e, m);
  }
  async eAttack(e, base, hits = 1) {
    for (let i = 0; i < hits; i++) {
      if (!e.alive || this.s.over) return;
      const { d } = this.calcAttack(e, this.s.p, base, e.el, {});
      if (i > 0) await this.fx.enemyHit?.(e, i);
      await this.dealDamage(e, this.s.p, d, { attack: true, el: e.el, quick: hits > 2 });
    }
  }

  // ===== 出牌 =====
  canPlay(card) {
    const s = this.s;
    if (s.over || s.phase !== 'player') return { ok: false, why: '' };
    const def = CARDS[card.id];
    const k = this.kwOf(card);
    if (def.type === 'sts' || def.type === 'cur' || k.unplayable) return { ok: false, why: '此牌不能打出' };
    if (this.costOf(card) > s.p.energy) return { ok: false, why: '灵力不足' };
    if (def.canPlay) {
      const r = def.canPlay(this, card);
      if (r !== true) return { ok: false, why: r || '条件未满足' };
    }
    return { ok: true };
  }
  needsTarget(card) {
    return CARDS[card.id].target === 'enemy';
  }
  // 预测本张牌是否触发相生（用于界面提示）
  wouldSheng(card) {
    const el = this.playEl(card);
    if (!isEl(el)) return false;
    if (this.s.chain.last && GEN[this.s.chain.last] === el) return true;
    return this.forcedSheng(card, el);
  }
  playEl(card) {
    const def = CARDS[card.id];
    if (def.wild) return this.s.chain.last ? GEN[this.s.chain.last] : 'wood';
    return this.elOf(card);
  }
  forcedSheng(card, el) {
    const s = this.s;
    if (s.tc.allSheng) return true;
    if (el === 'wood' && this.hasPower('p_jianmu')) return true;
    if (s.cc.played === 0 && this.hasRelic('taijitu')) return true;
    return false;
  }

  async playCard(uid, targetUid, o = {}) {
    const s = this.s,
      p = s.p;
    const idx = s.hand.findIndex((c) => c.uid === uid);
    if (idx < 0) return false;
    const card = s.hand[idx];
    const def = CARDS[card.id];
    if (!o.free && !this.canPlay(card).ok) return false;
    let target = targetUid ? this.enemyBy(targetUid) : null;
    if (target && !target.alive) target = null;
    if (def.target === 'enemy' && !target) {
      const al = this.alive();
      if (al.length === 1) target = al[0];
      else return false;
    }
    s.phase = 'playing';
    let X = 0;
    if (def.cost === 'X') {
      X = p.energy + this.mod('xBonus', 0);
      if (!o.free) p.energy = 0;
    } else if (!o.free) p.energy -= this.costOf(card);
    s.hand.splice(idx, 1);
    s.limbo = card;
    const el = this.playEl(card);
    const ch = this.advanceChain(card, el);
    s.tc.played++;
    s.cc.played++;
    s.tc[def.type] = (s.tc[def.type] || 0) + 1;
    if (def.type === 'atk') s.cc.attacks++;
    if (isEl(el)) s.tc.els[el] = (s.tc.els[el] || 0) + 1;
    this.run.stats.cardsPlayed++;
    await this.fx.playCard(card, target, ch);
    const x = { c: this, card, def, up: !!card.up, target, sheng: ch.sheng, n: ch.n, X, el, cards: CARDS, seeds: SEEDS };
    if (ch.broke) await this.trigger('chainBreak', p);
    for (const eff of def.fx || []) {
      if (s.over) break;
      await eff.run(x);
    }
    if (ch.sheng && !s.over) {
      s.tc.sheng++;
      this.run.stats.sheng++;
      if (def.sheng) {
        await this.fx.sheng(card);
        for (const eff of def.sheng) {
          if (s.over) break;
          await eff.run(x);
        }
      }
      if (!s.over) await this.trigger('sheng', p, card);
    }
    if (def.type === 'atk') s.tc.firstAtkDone = true;
    if (!s.over) await this.trigger('cardPlayed', p, card, def, x);
    if (!s.over) await this.broadcast('playerCard', card, def);
    if (!s.over && p.st.hex && def.type !== 'atk') await this.addCards('zanian', 'draw', p.st.hex);
    // 去向
    s.limbo = null;
    card.costT = undefined;
    const k = this.kwOf(card);
    if (def.type === 'pow') {
      await this.fx.cardGone(card, 'power');
    } else if (k.exhaust || card.m.exhaustOnce) {
      s.exhaust.push(card);
      s.cc.exhausted++;
      await this.fx.cardGone(card, 'exhaust');
      await this.trigger('exhaust', p, card);
    } else {
      s.discard.push(card);
      await this.fx.cardGone(card, 'discard');
    }
    if (s.chain.n >= UNITY && !s.over) await this.unity();
    this.checkEnd();
    if (!s.over) s.phase = 'player';
    this.fx.sync();
    return true;
  }

  // 相生：势+1（不相生不扣势，只是换了链头）；势满 UNITY 即五行归一
  advanceChain(card, el) {
    const ch = this.s.chain;
    if (!isEl(el)) return { sheng: false, n: ch.n, neutral: true, el };
    let sheng = !!(ch.last && GEN[ch.last] === el);
    if (!sheng && this.forcedSheng(card, el)) sheng = true;
    const broke = !sheng && ch.streak >= 1; // 一段连续相生被打断（「川流不息」等据此触发）
    const prev = ch.last;
    if (sheng) {
      ch.streak++;
      ch.n++;
    } else ch.streak = 0;
    ch.last = el;
    return { sheng, n: ch.n, broke, el, prev, streak: ch.streak };
  }

  async unity() {
    const s = this.s,
      p = s.p;
    s.chain.n = 0;
    s.cc.unity++;
    this.run.stats.unity++;
    await this.fx.unity();
    p.energy += 1 + this.mod('unityEnergy', 0);
    this.fx.sync();
    await this.drawCards(1 + this.mod('unityDraw', 0));
    const d = this.mod('unityDmg', 10);
    for (const e of this.alive()) {
      await this.dealDamage(p, e, d, { el: 'none', unity: true, quick: true });
      if (s.over) return;
    }
    await this.trigger('unity', p);
  }

  // ===== 伤害 =====
  calcAttack(src, tgt, base, el, o = {}) {
    const p = this.s.p;
    let d = base;
    if (src) d += (src.st.str || 0) * (o.strMult || 1) + (src.st.edge || 0);
    if (src === p) d = this.mod('atkAdd', d, tgt, o);
    if (src && src.st.weak) d *= 0.75;
    let over = false;
    if (tgt) {
      if (tgt.st.vuln) d *= tgt.isP ? 1.5 : this.mod('vulnMult', 1.5);
      if (src === p && isEl(el) && !tgt.isP && OVER[el] === tgt.el) {
        d *= this.mod('overMult', 1.5);
        over = true;
      }
    }
    if (tgt && tgt.isP && src) d = this.mod('incomingAtk', d, src);
    return { d: Math.max(0, Math.floor(d)), over };
  }
  previewAttack(x, base, o = {}) {
    const tgt = o.all || o.rand ? (this.alive().length === 1 ? this.alive()[0] : null) : x.target || (this.alive().length === 1 ? this.alive()[0] : null);
    return this.calcAttack(this.s.p, tgt, base, o.el || x.el || this.playElPreview(x), o).d;
  }
  playElPreview(x) {
    return x.card ? this.playEl(x.card) : 'none';
  }
  previewBlock(base) {
    const p = this.s.p;
    let b = base + (p.st.dex || 0);
    if (p.st.frail) b *= 0.75;
    return Math.max(0, Math.floor(b));
  }
  async attack(x, target, base, o = {}) {
    if (!target || !target.alive || this.s.over) return 0;
    const el = o.el || x.el;
    const { d, over } = this.calcAttack(this.s.p, target, base, el, o);
    return this.dealDamage(this.s.p, target, d, { attack: true, el, over, pierce: o.pierce, quick: o.quick, card: x.card });
  }
  async attackAll(x, base, o = {}) {
    for (const e of this.alive()) {
      await this.attack(x, e, base, { ...o, quick: true });
      if (this.s.over) return;
    }
  }
  async attackRandom(x, base, o = {}) {
    const e = this.randomEnemy();
    if (e) await this.attack(x, e, base, { ...o, quick: true });
  }

  async dealDamage(src, tgt, amount, o = {}) {
    const s = this.s,
      p = s.p;
    if (!tgt || !this.isAlive(tgt) || s.over) return 0;
    let dmg = Math.max(0, Math.floor(amount));
    if (tgt.isP) dmg = this.mod('dmgTaken', dmg, o);
    let blocked = 0;
    if (!o.pierce && tgt.block > 0) {
      blocked = Math.min(tgt.block, dmg);
      tgt.block -= blocked;
    }
    let loss = dmg - blocked;
    if (tgt.isP && loss > 0) loss = this.mod('hpLoss', loss, o);
    tgt.hp -= loss;
    if (src === p) this.run.stats.dmgDealt += loss;
    else if (tgt.isP) this.run.stats.dmgTaken += loss;
    await this.fx.hit(tgt, { dmg, blocked, loss, el: o.el, over: o.over, attack: o.attack, burn: o.burn, unity: o.unity, sword: o.sword, src, quick: o.quick });
    if (o.attack && src && src !== tgt) {
      if (tgt.st.thorns && this.isAlive(src)) await this.dealDamage(tgt, src, tgt.st.thorns, { el: 'wood', thorns: true, quick: true });
      if (!s.over && this.isAlive(tgt)) await this.trigger('attacked', tgt, src, loss, o);
    }
    if (loss > 0 && !s.over && tgt.hp > 0) await this.trigger('hpLost', tgt, loss, o);
    if (tgt.hp <= 0) {
      if (tgt.isP) await this.playerDying();
      else await this.kill(tgt);
    }
    return loss;
  }
  async loseHp(u, n) {
    if (n <= 0) return;
    u.hp -= n;
    await this.fx.hit(u, { dmg: n, blocked: 0, loss: n, el: 'none', self: true });
    if (u.isP) this.run.stats.dmgTaken += n;
    if (u.hp > 0) await this.trigger('hpLost', u, n, { self: true });
    if (u.hp <= 0) {
      if (u.isP) await this.playerDying();
      else await this.kill(u);
    }
  }
  async kill(e) {
    if (!e.alive) return;
    e.alive = false;
    e.hp = 0;
    e.block = 0;
    if (!e.minion) this.run.stats.kills++;
    await this.fx.death(e);
    const h = ENEMIES[e.id]?.hooks?.death;
    if (h) await h(this, e);
    await this.trigger('enemyDied', this.s.p, e);
    this.checkEnd();
  }
  async escape(e) {
    if (!e.alive) return;
    e.alive = false;
    e.fled = true;
    await this.fx.flee?.(e);
    this.checkEnd();
  }
  async playerDying() {
    const p = this.s.p;
    const r = this.run.relics.find((r) => RELICS[r.id]?.revive && !r.used);
    if (r) {
      r.used = true;
      p.hp = 0;
      await this.fx.relic(r.id);
      await this.heal(p, Math.floor(p.maxHp * RELICS[r.id].revive));
      return;
    }
    p.hp = 0;
    this.end('lose');
  }
  checkEnd() {
    if (!this.s.over && this.s.enemies.every((e) => !e.alive)) this.end('win');
  }
  end(result) {
    if (this.s.over) return;
    this.s.over = true;
    this.s.result = result;
    this.s.phase = 'over';
  }
  // 战斗结束后的收尾（法宝结算等），由外层在 s.over 后调用一次
  async finish() {
    const s = this.s;
    if (s.finished) return;
    s.finished = true;
    if (s.result === 'win') {
      s.finishing = true;
      await this.trigger('combatEnd', s.p);
      delete s.finishing;
    }
    this.run.hp = Math.max(0, Math.min(s.p.hp, s.p.maxHp));
    this.run.maxHp = s.p.maxHp;
  }

  // ===== 护体 / 状态 / 治疗 =====
  async gainBlock(u, amount, o = {}) {
    if (!this.isAlive(u)) return 0;
    let b = amount;
    if (u.isP && o.card) b += u.st.dex || 0;
    if (u.st.frail) b *= 0.75;
    b = Math.max(0, Math.floor(b));
    if (b <= 0) return 0;
    u.block = Math.min(999, u.block + b);
    if (u.isP && (this.s.phase === 'start' || this.s.phase === 'enemy')) u.blockCarry = (u.blockCarry || 0) + b;
    await this.fx.block(u, b);
    if (u.isP && o.card) await this.trigger('blockGained', u, b);
    if (u.st.spikes) await this.loseHp(u, u.st.spikes);
    return b;
  }
  async applyStatus(u, key, n, src) {
    if (!n || !this.isAlive(u) || this.s.over) return;
    const d = STATUS[key];
    if (!d) throw new Error('未知状态 ' + key);
    if (d.debuff && n > 0) {
      if (u.st.artifact) {
        this.addStatusRaw(u, 'artifact', -1);
        await this.fx.status(u, 'artifact', -1, { negated: key });
        return;
      }
      if (u.isP && this.mod('immune', false, key)) {
        await this.fx.status(u, key, 0, { immune: true });
        return;
      }
      if (!u.isP && src && src.isP && key === 'burn') n = this.mod('burnApply', n);
    }
    if (key === 'frozen' && u.st.frozen) return;
    u.st[key] = (u.st[key] || 0) + n;
    const ph = this.s.phase;
    if (d.kind === 'dur' && n > 0 && (ph === 'enemy' || (u.isP && ph === 'turnEnd'))) (u.jst ||= {})[key] = true;
    if (u.st[key] === 0 || (u.st[key] < 0 && !d.canNeg)) delete u.st[key];
    await this.fx.status(u, key, n);
    if (!u.isP && src && src.isP && d.debuff) await this.trigger('debuffApplied', src, u, key, n);
  }
  addStatusRaw(u, key, delta) {
    u.st[key] = (u.st[key] || 0) + delta;
    if (u.st[key] === 0 || (u.st[key] < 0 && !STATUS[key]?.canNeg)) delete u.st[key];
    this.fx.sync();
  }
  async heal(u, n) {
    if (u.isP) n = this.mod('heal', n);
    const before = Math.max(0, u.hp);
    u.hp = Math.min(u.maxHp, before + Math.max(0, Math.floor(n)));
    const got = u.hp - before;
    if (got > 0) await this.fx.heal(u, got);
    if (got > 0 && u.isP && !this.s.over) await this.trigger('healed', u, got);
    return got;
  }

  // ===== 牌堆 =====
  async drawCards(n) {
    const s = this.s;
    let batch = [];
    const all = [];
    for (let i = 0; i < n; i++) {
      if (s.hand.length >= MAX_HAND) break;
      if (!s.draw.length) {
        if (batch.length) {
          await this.fx.draw(batch);
          batch = [];
        }
        if (!s.discard.length) break;
        await this.shuffleDiscard();
      }
      const c = s.draw.pop();
      s.hand.push(c);
      batch.push(c);
      all.push(c);
      s.tc.drawn = (s.tc.drawn || 0) + 1;
    }
    if (batch.length) await this.fx.draw(batch);
    for (const c of all) {
      const d = CARDS[c.id];
      if (d.onDraw && s.hand.includes(c)) await d.onDraw(this, c);
      if (s.over) break;
    }
    return all;
  }
  async shuffleDiscard() {
    const s = this.s;
    s.draw = this.rng.shuffle(s.discard.splice(0)).concat(s.draw);
    await this.fx.shuffle();
    await this.trigger('shuffle', s.p);
  }
  async addCards(id, where = 'hand', n = 1, o = {}) {
    const s = this.s;
    if (!CARDS[id]) throw new Error('未知卡牌 ' + id);
    const made = [];
    for (let i = 0; i < n; i++) {
      const c = { uid: 'g' + s.uid++, id, up: !!o.up, m: {} };
      if (o.costT != null) c.costT = o.costT;
      if (o.el) c.el = o.el;
      let w = where;
      if (w === 'hand' && s.hand.length >= MAX_HAND) w = 'discard';
      if (w === 'hand') s.hand.push(c);
      else if (w === 'draw') s.draw.splice(this.rng.int(s.draw.length + 1), 0, c);
      else s.discard.push(c);
      made.push([c, w]);
    }
    await this.fx.addCards(made);
    return made.map((m) => m[0]);
  }
  async exhaustCard(card) {
    const s = this.s;
    for (const pile of [s.hand, s.draw, s.discard]) {
      const i = pile.indexOf(card);
      if (i >= 0) {
        pile.splice(i, 1);
        s.exhaust.push(card);
        s.cc.exhausted++;
        await this.fx.cardGone(card, 'exhaust');
        await this.trigger('exhaust', s.p, card);
        return true;
      }
    }
    return false;
  }
  async discardCard(card) {
    const s = this.s;
    const i = s.hand.indexOf(card);
    if (i < 0) return false;
    s.hand.splice(i, 1);
    card.costT = undefined;
    s.discard.push(card);
    await this.fx.cardGone(card, 'discard');
    await this.trigger('discard', s.p, card);
    return true;
  }
  async moveToHand(card, from) {
    const s = this.s;
    if (s.hand.length >= MAX_HAND) return false;
    const i = from.indexOf(card);
    if (i < 0) return false;
    from.splice(i, 1);
    s.hand.push(card);
    await this.fx.draw([card], { from: from === s.discard ? 'discard' : from === s.exhaust ? 'exhaust' : 'draw' });
    return true;
  }
  // 让玩家从一组牌里选择
  async choose(cards, o = {}) {
    if (!cards.length) return [];
    const count = o.count || 1;
    if (cards.length <= count && !o.optional && !o.alwaysAsk) return cards.slice();
    const res = await this.fx.choose({ cards, count, prompt: o.prompt || '选择一张牌', optional: !!o.optional, rng: this.rng, show: o.show });
    return res || [];
  }
  async chooseElement(prompt, options = ['wood', 'fire', 'earth', 'metal', 'water']) {
    return this.fx.chooseElement({ prompt, options, rng: this.rng });
  }

  // ===== 剑修：飞剑 =====
  async addSwords(n) {
    const p = this.s.p;
    const before = p.swords;
    if (n > 0) n = this.mod('swordAdd', n);
    p.swords = clamp(p.swords + n, 0, MAX_SWORDS);
    if (p.swords !== before) await this.fx.swords(p.swords - before);
  }
  swordDmg() {
    return 3 + (this.s.p.st.swordInt || 0) + this.mod('swordDmg', 0);
  }
  async swordStrike(target, bonus = 0) {
    const p = this.s.p;
    target = target && target.alive ? target : this.randomEnemy();
    if (!target) return;
    let d = this.swordDmg() + bonus;
    if (target.st.vuln) d *= this.mod('vulnMult', 1.5);
    let over = false;
    if (OVER.metal === target.el) {
      d *= this.mod('overMult', 1.5);
      over = true;
    }
    await this.fx.swordStrike(target);
    await this.dealDamage(p, target, Math.floor(d), { el: 'metal', sword: true, over, quick: true });
    if (!this.s.over) await this.trigger('swordStrike', p, target);
  }
  async swordVolley(target) {
    const n = this.s.p.swords;
    for (let i = 0; i < n; i++) {
      if (this.s.over) return;
      await this.swordStrike(target);
    }
  }

  // ===== 丹修：丹炉 =====
  async addHeat(n) {
    const p = this.s.p;
    const before = p.heat;
    p.heat = clamp(p.heat + n, 0, 10);
    if (p.heat !== before) {
      await this.fx.heat(p.heat - before);
      if (p.heat > before) await this.trigger('heatUp', p, p.heat - before);
    }
  }
  async explode(o = {}) {
    const p = this.s.p;
    const danxin = this.hasPower('p_danxin');
    const dmg = (o.dmg ?? 20 + this.mod('explodeDmg', 0)) + (danxin ? 10 : 0);
    await this.fx.explode();
    p.heat = 0;
    this.fx.sync();
    for (const e of this.alive()) {
      await this.dealDamage(p, e, dmg, { el: 'fire', quick: true });
      if (this.s.over) return;
    }
    if (!danxin && !o.safe) await this.dealDamage(null, p, 5, { el: 'fire' });
    await this.trigger('explode', p);
  }

  // 炼成随机灵丹放入手牌
  async brewPill(n = 1) {
    for (let i = 0; i < n && !this.s.over; i++) await this.addCards(this.rng.pick(PILLS), 'hand', 1);
  }

  // ===== 灵修：灵种 =====
  // 只结算开花效果（并蒂等「再开一次」用），不移除灵种、不再触发 seedBloom
  async bloomEffect(seed) {
    await SEEDS[seed.id].bloom(this);
  }
  async plantSeed(id) {
    const s = this.s,
      p = s.p;
    if (id === 'random') id = this.rng.pick(Object.keys(SEEDS).filter((k) => SEEDS[k].common));
    if (p.seeds.length >= MAX_SEEDS) await this.bloomSeed(p.seeds[0]);
    if (s.over) return;
    const def = SEEDS[id];
    const seed = { uid: 's' + s.uid++, id, t: def.grow, max: def.grow };
    p.seeds.push(seed);
    await this.fx.seed(seed, 'plant');
  }
  async growSeed(seed, n = 1) {
    const p = this.s.p;
    if (!p.seeds.includes(seed) || n <= 0) return;
    seed.t -= n;
    await this.fx.seed(seed, 'grow');
    await this.trigger('seedGrow', p, seed);
    if (seed.t <= 0) await this.bloomSeed(seed);
  }
  async growAll(n = 1) {
    for (const seed of [...this.s.p.seeds]) {
      if (this.s.over) return;
      await this.growSeed(seed, n);
    }
  }
  async bloomSeed(seed) {
    const p = this.s.p;
    const i = p.seeds.indexOf(seed);
    if (i < 0) return;
    p.seeds.splice(i, 1);
    await this.fx.seed(seed, 'bloom');
    await SEEDS[seed.id].bloom(this);
    if (!this.s.over) await this.trigger('seedBloom', p, seed);
  }

  // ===== 丹药 =====
  canUsePotion(slot) {
    const id = this.run.potions[slot];
    if (!id) return false;
    const s = this.s;
    if (s.over || s.phase !== 'player') return false;
    const d = POTIONS[id];
    if (d.canUse && !d.canUse(this)) return false;
    return true;
  }
  async usePotion(slot, targetUid) {
    const s = this.s;
    const id = this.run.potions[slot];
    if (!this.canUsePotion(slot)) return false;
    const d = POTIONS[id];
    let target = targetUid ? this.enemyBy(targetUid) : null;
    if (d.target === 'enemy' && (!target || !target.alive)) {
      const al = this.alive();
      if (al.length === 1) target = al[0];
      else return false;
    }
    s.phase = 'playing';
    this.run.potions[slot] = null;
    this.run.stats.potions++;
    await this.fx.potion(id, target);
    await d.use(this, target);
    await this.trigger('potionUsed', s.p, id);
    this.checkEnd();
    if (!s.over) s.phase = 'player';
    this.fx.sync();
    return true;
  }

  // ===== 敌人辅助 =====
  async spawn(id, o = {}) {
    const s = this.s;
    if (this.alive().length >= 5) return null;
    const e = makeEnemy(s, this.run, id, this.rng, o);
    e.fresh = true;
    if (o.minion) e.minion = true;
    if (o.pos != null) s.enemies.splice(o.pos, 0, e);
    else s.enemies.push(e);
    this.decideIntent(e);
    await this.fx.spawn(e);
    return e;
  }
}
