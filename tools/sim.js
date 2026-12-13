// 无界面模拟：用 macOS 自带的 JavaScriptCore 运行
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tools/sim.js -- [runs] [char|all] [asc] [修为等级]
// 机器人策略比较朴素，用来查崩溃、看数值大致走向。
const out = (...a) => print(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
globalThis.console = { log: out, warn: out, error: out, info: out };

import { newRun, enterNode, reachable, afterCombat, takeReward, leaveReward, restHeal, restOptions, upgradeCard, eventChoices, chooseEvent, finishEventPick, finishEventCards, eventFight, leaveEvent, pickable, shopBuy, score } from '../js/engine/run.js';
import { Combat, NOFX } from '../js/engine/combat.js';
import { CARDS, canUpgrade } from '../js/data/cards.js';
import { ENEMIES } from '../js/data/enemies.js';
import { RNG } from '../js/core/rng.js';
import { boonsFor } from '../js/engine/growth.js';

const args = (globalThis.arguments || []).filter((a) => a !== '--');
const RUNS = +(args[0] || 30);
const CHAR = args[1] || 'all';
const ASC = +(args[2] || 0);
const LV = +(args[3] || 1); // 修为等级（藏经阁为空）

function hasEff(def, t) {
  return [...(def.fx || []), ...(def.sheng || [])].some((e) => e.t === t);
}
function incoming(c) {
  let n = 0;
  for (const e of c.alive()) {
    if (e.intent?.dmg != null) n += c.previewEnemyDmg(e) * (e.intent.hits || 1);
  }
  return n;
}
function scoreCard(c, card, t) {
  const def = CARDS[card.id];
  const need = Math.max(0, incoming(c) - c.s.p.block);
  let sc = 0;
  if (def.type === 'pow') sc += c.s.turn <= 3 ? 60 : 22;
  if (def.type === 'atk') {
    sc += 22;
    if (t) {
      sc += Math.max(0, 30 - t.hp) * 0.6;
      if (t.intent?.dmg) sc += 4;
    }
  }
  if (hasEff(def, 'blk')) sc += need > 0 ? 28 + Math.min(need, 20) : 3;
  if (hasEff(def, 'draw')) sc += 10;
  if (hasEff(def, 'energy')) sc += 12;
  if (hasEff(def, 'lose') && c.s.p.hp < 20) sc -= 40;
  if (c.wouldSheng(card)) sc += 14;
  if (c.costOf(card) === 0) sc += 4;
  if (def.pill) sc += 25;
  return sc;
}
async function botTurn(c) {
  for (let guard = 0; guard < 40; guard++) {
    if (c.s.over || c.s.phase !== 'player') return;
    let best = null,
      bestT = null,
      bestS = -1e9;
    for (const card of c.s.hand) {
      if (!c.canPlay(card).ok) continue;
      const targets = CARDS[card.id].target === 'enemy' ? c.alive() : [null];
      for (const t of targets) {
        const s = scoreCard(c, card, t) + Math.random() * 3;
        if (s > bestS) {
          bestS = s;
          best = card;
          bestT = t;
        }
      }
    }
    if (!best || bestS < 0) break;
    const ok = await c.playCard(best.uid, bestT?.uid);
    if (!ok) break;
  }
  if (c.s.over) return;
  // 丹药：危险时或首领战使用
  for (let i = 0; i < c.run.potions.length; i++) {
    if (c.run.potions[i] && (c.s.p.hp < c.s.p.maxHp * 0.35 || c.s.kind === 'boss') && c.canUsePotion(i)) {
      await c.usePotion(i, c.alive()[0]?.uid);
      if (c.s.over) return;
    }
  }
  await c.endTurn();
}

async function playCombat(run, stats) {
  const c = new Combat(run, run.combat, NOFX);
  const enc = run.combat.enemies.map((e) => e.id).join('+');
  const hp0 = run.hp;
  const s0 = { sheng: run.stats.sheng, unity: run.stats.unity, played: run.stats.cardsPlayed };
  const act = run.act;
  await c.start();
  let turns = 0;
  while (!c.s.over && turns < 80) {
    await botTurn(c);
    turns++;
  }
  if (!c.s.over) {
    stats.stalls[enc] = (stats.stalls[enc] || 0) + 1;
    c.end('lose');
  }
  await c.finish();
  const rec = (stats.enc[enc] ||= { n: 0, lost: 0, deaths: 0, turns: 0 });
  rec.n++;
  rec.turns += turns;
  rec.lost += hp0 - run.hp;
  if (c.s.result === 'lose') rec.deaths++;
  // 五行统计：每卷每场战斗的相生、归一次数
  const w = (stats.wx[act] ||= { fights: 0, sheng: 0, unity: 0, played: 0, turns: 0, unityFights: 0 });
  w.fights++;
  w.turns += turns;
  w.sheng += run.stats.sheng - s0.sheng;
  w.unity += run.stats.unity - s0.unity;
  w.played += run.stats.cardsPlayed - s0.played;
  if (run.stats.unity > s0.unity) w.unityFights++;
  afterCombat(run);
}

async function simRun(charId, seed, stats) {
  const run = newRun(charId, ASC, seed, LV > 1 ? boonsFor({ grow: { [charId]: { lv: LV, xp: 0 } }, coll: {} }, charId) : null);
  const rng = new RNG({ s: seed }, 's');
  for (let step = 0; step < 800; step++) {
    const sc = run.screen;
    if (sc === 'map') {
      const opts = reachable(run);
      const typed = opts.map((id) => [id, id === 'boss' ? 'boss' : run.map.nodes[id].type]);
      const w = typed.map(([id, t]) => [id, t === 'rest' ? (run.hp < run.maxHp * 0.6 ? 6 : 1) : t === 'elite' ? (run.hp > run.maxHp * 0.7 ? 2 : 0.3) : t === 'shop' ? (run.gold > 150 ? 3 : 0.5) : 2]);
      enterNode(run, rng.weighted(w));
    } else if (sc === 'combat') await playCombat(run, stats);
    else if (sc === 'reward' || sc === 'treasure') {
      run.reward.items.forEach((it, i) => {
        if (it.type === 'card') {
          // 偏好：稀有 > 专属 > 其它；牌组超过 22 张后只拿稀有
          const opts = it.options.map((o, j) => [j, (CARDS[o.id].rar === 'R' ? 5 : CARDS[o.id].rar === 'U' ? 2 : 1) * (CARDS[o.id].char ? 1.5 : 1)]);
          if (run.deck.length < 22 || it.options.some((o) => CARDS[o.id].rar === 'R')) takeReward(run, i, rng.weighted(opts));
          else it.taken = true;
        } else if (it.type === 'bossRelic') takeReward(run, i, 0);
        else takeReward(run, i);
      });
      leaveReward(run);
    } else if (sc === 'event') {
      const chs = eventChoices(run).map((c, i) => [i, c.disabled ? 0 : 1]);
      const out = chooseEvent(run, rng.weighted(chs));
      if (!out) {
        leaveEvent(run);
        continue;
      }
      if (run.event.stage === 'pick') {
        const cands = pickable(run, out.pick.mode);
        const uids = rng.sample(cands, out.pick.count || 1).map((c) => c.uid);
        finishEventPick(run, uids, 'fire');
      }
      if (run.event.stage === 'cards') finishEventCards(run, 0);
      if (run.event.stage === 'fight') {
        eventFight(run);
        continue;
      }
      leaveEvent(run);
    } else if (sc === 'shop') {
      for (let k = 0; k < 4; k++) {
        const kinds = ['cards', 'relics', 'potions'];
        const kind = rng.pick(kinds);
        const idx = rng.int(run.shop[kind].length);
        shopBuy(run, kind, idx);
      }
      run.shop = null;
      run.screen = 'map';
    } else if (sc === 'rest') {
      const o = restOptions(run);
      if (o.heal && run.hp < run.maxHp * 0.6) restHeal(run);
      else if (o.upgrade) {
        const c = rng.pick(run.deck.filter(canUpgrade));
        upgradeCard(run, c.uid);
      }
      run.screen = 'map';
    } else if (sc === 'actIntro') run.screen = 'map';
    else if (sc === 'victory' || sc === 'defeat') break;
    else throw new Error('未知界面 ' + sc);
  }
  return run;
}

async function main() {
  const chars = CHAR === 'all' ? ['sword', 'alchemy', 'spirit'] : [CHAR];
  for (const ch of chars) {
    const stats = { enc: {}, stalls: {}, wx: {} };
    let wins = 0,
      floorSum = 0,
      actReach = { 1: 0, 2: 0, 3: 0 },
      deaths = {},
      errors = 0,
      deckSum = 0;
    for (let i = 0; i < RUNS; i++) {
      const seed = (i * 2654435761 + ch.length * 97) >>> 0;
      try {
        const run = await simRun(ch, seed, stats);
        if (run.screen === 'victory') wins++;
        floorSum += run.floor;
        actReach[run.act]++;
        deckSum += run.deck.length;
        if (run.screen === 'defeat') {
          const k = run.lastEnc || 'unknown';
          deaths[run.act] = (deaths[run.act] || 0) + 1;
        }
      } catch (e) {
        errors++;
        out(`!! ${ch} seed=${seed}: ${e.message}`);
        out(e.stack?.split('\n').slice(0, 6).join('\n'));
      }
    }
    out(`\n=== ${ch} asc${ASC}${LV > 1 ? ' 修为' + LV + '级' : ''}: 胜 ${wins}/${RUNS}  平均层数 ${(floorSum / RUNS).toFixed(1)}  止步卷数 ${JSON.stringify(actReach)}  平均牌组 ${(deckSum / RUNS).toFixed(1)}  报错 ${errors}`);
    for (const [a, w] of Object.entries(stats.wx))
      out(`  五行 卷${a}: ${w.fights} 战  每战相生 ${(w.sheng / w.fights).toFixed(1)}（占出牌 ${((w.sheng / Math.max(1, w.played)) * 100).toFixed(0)}%）  每战归一 ${(w.unity / w.fights).toFixed(2)}  有归一的战斗 ${((w.unityFights / w.fights) * 100).toFixed(0)}%  每战回合 ${(w.turns / w.fights).toFixed(1)}`);
    const rows = Object.entries(stats.enc).sort((a, b) => b[1].deaths / b[1].n - a[1].deaths / a[1].n);
    for (const [k, r] of rows) {
      const tier = ENEMIES[k.split('+')[0]]?.tier || 'normal';
      out(`  ${k.padEnd(30)} ${tier.padEnd(6)} n=${String(r.n).padStart(3)} 死亡=${String(r.deaths).padStart(2)} 平均掉血=${(r.lost / r.n).toFixed(1).padStart(5)} 平均回合=${(r.turns / r.n).toFixed(1)}`);
    }
    if (Object.keys(stats.stalls).length) out('  僵局: ' + JSON.stringify(stats.stalls));
  }
}
main().catch((e) => {
  out('FATAL', e.message);
  out(e.stack);
});
