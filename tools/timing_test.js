// 时序回归测试：「效果在生效之前就被回合流程清掉 / 衰减 / 跳过」这一类问题
// 用法：jsc -m tools/timing_test.js
import { newRun, startCombat } from '../js/engine/run.js';
import { Combat, NOFX } from '../js/engine/combat.js';
import { ENEMIES } from '../js/data/enemies.js';

let fails = 0;
const log = [];
function ok(cond, msg) {
  log.push(`${cond ? '  ✓' : '  ✗'} ${msg}`);
  if (!cond) fails++;
}
// 一场只有一只妖兽的战斗；relics 额外带入的法宝
async function fight(enemy, relics = [], o = {}) {
  const run = newRun('sword', 0, 4242);
  for (const id of relics) run.relics.push({ id });
  if (o.hp) run.hp = o.hp;
  startCombat(run, 'normal', [enemy]);
  const c = new Combat(run, run.combat, NOFX);
  await c.start();
  return { run, c, s: c.s, p: c.s.p, e: c.s.enemies[0] };
}
// 指定妖兽下一招
function intent(c, e, key) {
  const m = ENEMIES[e.id].moves[key];
  e.intent = { key, i: m.i, name: m.name };
  if (m.dmg != null) e.intent.dmg = Math.round((typeof m.dmg === 'function' ? m.dmg(c, e) : m.dmg) * c.am.enemyDmg);
  e.intent.hits = m.hits || 1;
}
// 回合结束前清掉手牌里会自动生效的牌，避免干扰
const quiet = (s) => (s.hand = []);

log.push('平安符：战斗开始时的护体挡住第一轮攻击，第二回合清零');
{
  const { c, s, p, e } = await fight('xiaoyang', ['pingan']);
  ok(p.block === 10, `第一回合护体 ${p.block}（应为 10）`);
  intent(c, e, 'zhua');
  const hp = p.hp;
  quiet(s);
  await c.endTurn();
  ok(p.hp === hp, `妖兽攻击后生命 ${hp}→${p.hp}（应不变）`);
  ok(p.block === 0, `第二回合护体 ${p.block}（应为 0）`);
}

log.push('玲珑塔：妖兽回合里触发的护体留到你的下一回合');
{
  const { c, s, p, e } = await fight('xiaoyang', ['linglong'], { hp: 39 });
  intent(c, e, 'zhua');
  quiet(s);
  await c.endTurn();
  ok(p.hp < p.maxHp / 2, `生命降到一半以下（${p.hp}/${p.maxHp}）`);
  ok(p.block === 16, `你的下一回合护体 ${p.block}（应为 16）`);
  intent(c, e, 'zhua');
  quiet(s);
  await c.endTurn();
  ok(p.block === 0, `再下一回合护体 ${p.block}（应为 0）`);
}

log.push('酒葫芦 + 狐仙香囊：战斗胜利后都回复生命');
{
  const { run, c, p, e } = await fight('xiaoyang', ['hulu', 'huxiang'], { hp: 50 });
  await c.dealDamage(p, e, 999);
  ok(c.s.over && c.s.result === 'win', '战斗胜利');
  await c.finish();
  ok(run.hp === 59, `战后生命 ${run.hp}（应为 50+6+3=59）`);
}

log.push('赤焰护体：撑过妖兽回合，攻击者被灼烧，你下回合开始时消失');
{
  const { c, s, p, e } = await fight('xiaoyang');
  const card = (await c.addCards('chiyan', 'hand', 1))[0];
  p.energy = 3;
  await c.playCard(card.uid);
  ok(p.st.fireShield > 0, `打出后赤焰护体 ${p.st.fireShield}`);
  intent(c, e, 'zhua');
  quiet(s);
  await c.endTurn();
  ok((e.st.burn || 0) > 0, `攻击者灼烧 ${e.st.burn || 0}（应 > 0）`);
  ok(!p.st.fireShield, `你下回合开始时赤焰护体已清除（${p.st.fireShield || 0}）`);
}

log.push('妖兽施加的破绽：在它们下一轮攻击时生效，之后消失');
{
  const { c, s, p, e } = await fight('xiaoyang');
  intent(c, e, 'xiao');
  quiet(s);
  await c.endTurn();
  ok(p.st.vuln === 1, `你的回合里破绽 ${p.st.vuln || 0}（应为 1）`);
  intent(c, e, 'zhua');
  const base = e.intent.dmg;
  const shown = c.calcAttack(e, p, base, e.el, {}).d;
  const hp = p.hp;
  p.block = 0;
  quiet(s);
  await c.endTurn();
  ok(hp - p.hp === shown && shown > base, `妖兽实际伤害 ${hp - p.hp} = 意图显示 ${shown}（基础 ${base}，含破绽）`);
  ok(!p.st.vuln, `再下一回合破绽已消失（${p.st.vuln || 0}）`);
}

log.push('寒毒：回合结束时给的寒霜在你下回合生效');
{
  const { c, s, p, e } = await fight('xiaoyang');
  quiet(s);
  await c.addCards('handu', 'hand', 1);
  intent(c, e, 'zhua');
  await c.endTurn();
  ok(p.st.weak === 1, `下回合寒霜 ${p.st.weak || 0}（应为 1）`);
  intent(c, e, 'zhua');
  quiet(s);
  await c.endTurn();
  ok(!p.st.weak, `再下一回合寒霜已消失（${p.st.weak || 0}）`);
}

log.push('保留的牌：「本回合费用为0」不带进下回合');
{
  const { c, s, e } = await fight('xiaoyang');
  quiet(s);
  const [card] = await c.addCards('jingshui', 'hand', 1, { costT: 0 });
  ok(c.costOf(card) === 0, `本回合费用 ${c.costOf(card)}`);
  intent(c, e, 'zhua');
  await c.endTurn();
  ok(s.hand.includes(card), '静水被保留在手中');
  ok(c.costOf(card) === 1, `下回合费用 ${c.costOf(card)}（应恢复为 1）`);
}

log.push('不变的部分：你施加的破绽、寒霜照旧只管当前这一轮');
{
  const { c, s, p, e } = await fight('xiaoyang');
  await c.applyStatus(e, 'vuln', 1, p);
  await c.applyStatus(e, 'weak', 1, p);
  intent(c, e, 'zhua');
  const base = e.intent.dmg;
  const shown = c.calcAttack(e, p, base, e.el, {}).d;
  const hp = p.hp;
  p.block = 0;
  quiet(s);
  await c.endTurn();
  ok(hp - p.hp === shown && shown < base, `带寒霜的妖兽伤害 ${hp - p.hp}（基础 ${base}）`);
  ok(!e.st.vuln && !e.st.weak, `下回合妖兽的破绽、寒霜已消失（${JSON.stringify(e.st)}）`);
}

log.push('不变的部分：锋芒只管本回合；妖兽自己的护体撑过你的回合');
{
  const { c, s, p, e } = await fight('xiaoyang');
  await c.applyStatus(p, 'edge', 3);
  quiet(s);
  intent(c, e, 'zhua');
  await c.endTurn();
  ok(!p.st.edge, `锋芒在回合结束时清除（${p.st.edge || 0}）`);
  await c.gainBlock(e, 7);
  ok(e.block === 7, `妖兽护体 ${e.block} 在你的回合里还在`);
  intent(c, e, 'zhua');
  quiet(s);
  await c.endTurn();
  ok(e.block === 0, `妖兽回合开始时清零（${e.block}）`);
}

print(log.join('\n'));
print(fails ? `\n失败 ${fails} 项` : '\n全部通过');
