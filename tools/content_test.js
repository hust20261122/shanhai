// 扩展卡牌与法宝的逐张检查：每张新牌打出一次、每件新法宝触发一次，核对效果
// 用法：jsc -m tools/content_test.js
import { newRun, startCombat } from '../js/engine/run.js';
import { Combat, NOFX } from '../js/engine/combat.js';
import { CARDS, PILLS } from '../js/data/cards.js';

let fails = 0;
const log = [];
function ok(cond, msg) {
  log.push(`${cond ? '  ✓' : '  ✗'} ${msg}`);
  if (!cond) fails++;
}
async function fight(char = 'sword', o = {}) {
  const run = newRun(char, 0, o.seed ?? 4242);
  for (const id of o.relics || []) run.relics.push({ id });
  startCombat(run, 'normal', o.enemies || ['xiaoyang', 'xiaoyang']);
  const c = new Combat(run, run.combat, NOFX);
  await c.start();
  const s = c.s;
  s.hand = [];
  for (const e of s.enemies) e.hp = e.maxHp = 200;
  s.p.energy = 9;
  return { run, c, s, p: s.p, e: s.enemies[0], e2: s.enemies[1] };
}
async function play(c, id, target, o = {}) {
  const [card] = await c.addCards(id, 'hand', 1, { up: !!o.up });
  c.s.p.energy = Math.max(c.s.p.energy, 9);
  const okPlay = await c.playCard(card.uid, target?.uid);
  if (!okPlay) throw new Error('打不出 ' + id);
  return card;
}
const hp = (e) => e.hp;
async function section(name, fn) {
  log.push(name);
  try {
    await fn();
  } catch (err) {
    ok(false, `出错：${err.message}`);
  }
}

// ---------- 通用牌 ----------
await section('断金：目标有破绽时多斩一次', async () => {
  const { c, e, e2 } = await fight();
  const one = c.calcAttack(c.s.p, e, 5, 'metal', {}).d;
  let h = hp(e2);
  await play(c, 'duanjin', e2);
  ok(h - hp(e2) === 2 * one, `无破绽：${h - hp(e2)} = 2×${one}`);
  e.st.vuln = 2;
  const vd = c.calcAttack(c.s.p, e, 5, 'metal', {}).d;
  h = hp(e);
  await play(c, 'duanjin', e);
  ok(h - hp(e) === 3 * vd, `有破绽：${h - hp(e)} = 3×${vd}`);
});
await section('藏锋：保留回合越多伤害越高，打出后重置', async () => {
  const { c, s, e } = await fight();
  const [card] = await c.addCards('cangfeng', 'hand', 1);
  await c.endTurn();
  await c.endTurn();
  ok(s.hand.includes(card) && card.m.held === 2, `保留两回合 held=${card.m.held}`);
  s.p.energy = 9;
  const want = c.calcAttack(s.p, e, 14, 'metal', {}).d;
  const h = hp(e);
  await c.playCard(card.uid, e.uid);
  ok(h - hp(e) === want, `伤害 ${h - hp(e)}（应 ${want}，基础 6+4×2）`);
  ok(card.m.held === 0, '打出后重置');
});
await section('折柳 + 枯荣：回血，枯荣把回复量打出去', async () => {
  const { c, p, e, e2 } = await fight();
  p.hp = 40;
  await play(c, 'zheliu', e);
  ok(p.hp === 42, `折柳回复 2（${p.hp}）`);
  await play(c, 'kurong');
  const tot = () => hp(e) + hp(e2);
  const t = tot();
  await c.heal(p, 5);
  ok(t - tot() === 5, `回复 5 → 敌人共掉 ${t - tot()}`);
});
await section('寒潭：目标寒霜越多伤害越高', async () => {
  const { c, e } = await fight();
  e.st.weak = 2;
  const want = c.calcAttack(c.s.p, e, 12, 'water', {}).d;
  const h = hp(e);
  await play(c, 'hantan', e);
  ok(h - hp(e) === want, `伤害 ${h - hp(e)}（基础 6+3×2，应 ${want}）`);
});
await section('洗心：消耗杂念并抽牌', async () => {
  const { c, s } = await fight();
  await c.addCards('zanian', 'hand', 2);
  const ex0 = s.exhaust.length;
  await play(c, 'xixin');
  ok(!s.hand.some((x) => x.id === 'zanian'), '杂念已离手');
  ok(s.exhaust.length - ex0 === 2 + 0, `消耗 ${s.exhaust.length - ex0} 张`);
  ok(s.hand.length === 4, `抽 4 张（手牌 ${s.hand.length}）`);
});
await section('涅槃：消耗一张牌，所有敌人受伤', async () => {
  const { c, s, e, e2 } = await fight();
  await play(c, 'niepan');
  const [x] = await c.addCards('zanian', 'hand', 1);
  const h1 = hp(e),
    h2 = hp(e2);
  await c.exhaustCard(x);
  ok(h1 - hp(e) === 3 && h2 - hp(e2) === 3, `两只各掉 ${h1 - hp(e)} / ${h2 - hp(e2)}`);
});
await section('燧火：目标已灼烧才抽牌', async () => {
  const { c, s, e } = await fight();
  await play(c, 'suihuo', e);
  ok(e.st.burn === 2 && s.hand.length === 0, `第一张：灼烧 ${e.st.burn}，不抽`);
  await play(c, 'suihuo', e);
  ok(e.st.burn === 4 && s.hand.length === 1, `第二张：灼烧 ${e.st.burn}，抽 ${s.hand.length}`);
});
await section('垒石 / 固本：磐石留到下回合', async () => {
  const { c, s, p } = await fight();
  for (const e of s.enemies) e.intent = { key: 'xiao', i: 'buff', name: '' };
  await play(c, 'leishi');
  ok(p.block === 5 && p.st.nextBlock === 5, `护体 ${p.block}，磐石 ${p.st.nextBlock}`);
  p.block = 10;
  await play(c, 'guben');
  ok(p.block === 16 && p.st.nextBlock === 13, `固本后护体 ${p.block}，磐石 ${p.st.nextBlock}`);
});
await section('灵光一现：三选一，0 费入手', async () => {
  const { c, s } = await fight();
  await play(c, 'linguang');
  const got = s.hand[0];
  ok(s.hand.length === 1 && c.costOf(got) === 0 && got.id !== 'linguang', `得到「${got && CARDS[got.id].name}」费用 ${got && c.costOf(got)}`);
});
await section('卜卦：二十次都正常结算', async () => {
  const { c, s, p } = await fight();
  for (let i = 0; i < 20; i++) {
    s.hand = [];
    await play(c, 'bugua', null, { up: i % 2 === 1 });
  }
  ok(!s.over, '无异常');
});
await section('周天：五行归一后抽牌堆里一张牌 0 费', async () => {
  const { c, s } = await fight();
  await play(c, 'zhoutian');
  await c.unity();
  const free = s.draw.filter((x) => x.costC === 0);
  ok(free.length === 1, `0 费牌 ${free.length} 张`);
});

// ---------- 剑修 ----------
await section('剑雨：飞剑数+1 次随机伤害', async () => {
  const { c, p, e, e2 } = await fight();
  p.swords = 2;
  const t = hp(e) + hp(e2);
  await play(c, 'jian_yu');
  const one = c.calcAttack(p, e, 3, 'metal', {}).d;
  ok(t - hp(e) - hp(e2) === 3 * one, `共 ${t - hp(e) - hp(e2)}（3×${one}）`);
});
await section('养剑 / 蓄剑', async () => {
  const { c, s, p, e } = await fight();
  await c.addCards('jian_zhan', 'draw', 3);
  await play(c, 'jian_yang');
  ok(p.st.swordInt === 1 && s.hand.length === 1, `剑意 ${p.st.swordInt}，抽 ${s.hand.length}`);
  s.hand = [];
  const sw = p.swords;
  await play(c, 'jian_zhan', e);
  await play(c, 'jian_zhan', e);
  await play(c, 'jian_xu');
  ok(p.swords - sw === 3, `打过 2 张攻击后召唤 ${p.swords - sw} 柄（2+1）`);
});
await section('剑舞：几率 100% 时每斩追加一斩，不连锁', async () => {
  const { c, p, e } = await fight();
  p.st.p_jianwu = 100;
  p.swords = 2;
  let n = 0;
  const orig = c.swordStrike.bind(c);
  c.swordStrike = async (...a) => { n++; return orig(...a); };
  await c.swordVolley(e);
  ok(n === 4, `2 柄飞剑共斩 ${n} 次`);
});
await section('天外飞仙：击杀得飞剑与灵力', async () => {
  const { c, p, e } = await fight();
  e.hp = 5;
  const sw = p.swords;
  p.energy = 9;
  const [card] = await c.addCards('jian_feixian', 'hand', 1);
  await c.playCard(card.uid, e.uid);
  ok(!e.alive && p.swords - sw === 3 && p.energy === 9 - 2 + 1, `飞剑 +${p.swords - sw}，灵力 ${p.energy}`);
});
await section('剑冢：消耗手中攻击牌换飞剑', async () => {
  const { c, s, p } = await fight();
  await c.addCards('jian_zhan', 'hand', 2);
  await c.addCards('liu_yun', 'hand', 1);
  const sw = p.swords;
  await play(c, 'jian_zhong');
  ok(p.swords - sw === 4 && s.hand.length === 1, `飞剑 +${p.swords - sw}，手牌剩 ${s.hand.length}`);
});

// ---------- 丹修 ----------
await section('丹砂 / 试药 / 药王 / 淬火', async () => {
  const { c, s, p, e } = await fight('alchemy');
  p.heat = 6;
  await play(c, 'dan_sha', e);
  ok(e.st.burn === 3, `炉温 6 → 灼烧 ${e.st.burn}`);
  const hp0 = p.hp;
  s.hand = [];
  await play(c, 'dan_shiyao');
  ok(p.hp === hp0 - 2 && s.hand.length === 1 && PILLS.includes(s.hand[0].id), `失去 2 生命，得灵丹「${s.hand[0] && CARDS[s.hand[0].id].name}」`);
  await play(c, 'dan_yaowang');
  const b = p.block,
    h = p.heat;
  const pill = s.hand.find((x) => PILLS.includes(x.id));
  await c.playCard(pill.uid, e.uid);
  ok(p.block - b >= 3 && p.heat - h >= 1, `打出灵丹：护体 +${p.block - b}，炉温 +${p.heat - h}`);
  p.heat = 5;
  const b2 = p.block;
  await play(c, 'dan_cuihuo', e);
  ok(p.block - b2 === 9 && p.heat === 3, `淬火：护体 +${p.block - b2}，炉温 ${p.heat}（降 3 后紫金丹炉 +1）`);
});
await section('炸鼎 / 丹海 / 风火蒲团', async () => {
  const { c, s, p, e, e2 } = await fight('alchemy', { relics: ['putuan'] });
  const h = hp(e),
    hp0 = p.hp;
  await play(c, 'dan_zhading');
  ok(h - hp(e) === 20 && p.hp === hp0 - 5, `炸鼎：敌 -${h - hp(e)}，自己 -${hp0 - p.hp}`);
  ok(s.hand.filter((x) => PILLS.includes(x.id)).length === 2, '风火蒲团：炸炉后得 2 颗灵丹');
  s.hand = [];
  await play(c, 'dan_danhai');
  await c.endTurn();
  ok(s.hand.some((x) => PILLS.includes(x.id)), '丹海：回合开始得灵丹');
});

// ---------- 灵修 ----------
await section('藤索 / 分株 / 异种', async () => {
  const { c, p, e } = await fight('spirit');
  const sd = p.seeds[0];
  const t = sd.t;
  await play(c, 'ling_tengsuo', e);
  ok(sd.t === t - 1 || !p.seeds.includes(sd), `最早灵种成长 1（${t}→${sd.t}）`);
  p.seeds = [p.seeds[0] || { uid: 'sx', id: 'tiehua', t: 2, max: 2 }];
  const id0 = p.seeds[0].id;
  await play(c, 'ling_fenzhu');
  ok(p.seeds.length === 2 && p.seeds[1].id === id0, `分株：种下同种「${p.seeds[1]?.id}」`);
  p.seeds = [];
  await play(c, 'ling_yizhong');
  ok(p.seeds.length === 2, `异种：种下 ${p.seeds.length} 颗`);
});
await section('落红 / 并蒂 / 森罗', async () => {
  const { c, p, e, e2 } = await fight('spirit');
  p.seeds = [];
  await play(c, 'ling_luohong');
  await play(c, 'ling_bingdi');
  await c.plantSeed('tiehua');
  const h = hp(e),
    b = p.block;
  await c.growAll(2);
  ok(p.block - b === 24, `并蒂：铁桦开花护体 +${p.block - b}（两次 12）`);
  ok(h - hp(e) === 3, `落红：开花对敌 -${h - hp(e)}`);
  await c.plantSeed('tiehua');
  const b2 = p.block;
  await c.growAll(2);
  ok(p.block - b2 === 12, `同回合第二颗只结算一次（+${p.block - b2}）`);
  p.seeds = [];
  await c.plantSeed('jingji');
  await c.plantSeed('jingji');
  const want = c.calcAttack(p, e, 12, 'wood', {}).d;
  const h2 = hp(e2);
  await play(c, 'ling_senluo');
  ok(h2 - hp(e2) === want, `森罗：2 颗灵种 → ${h2 - hp(e2)}（应 ${want}）`);
});

// ---------- 法宝 ----------
await section('焚香炉 / 罗盘 / 药囊', async () => {
  const { c, s, p } = await fight('sword', { relics: ['xianglu', 'luopan', 'yaonang'] });
  p.block = 0;
  const [x] = await c.addCards('zanian', 'hand', 1);
  await c.exhaustCard(x);
  ok(p.block === 3, `消耗一张 → 护体 ${p.block}`);
  s.draw = [];
  await c.addCards('jian_zhan', 'discard', 3);
  await c.drawCards(1);
  ok(p.block === 9, `洗牌 → 护体 ${p.block}`);
  c.run.potions[0] = 'qingxin';
  await c.usePotion(0);
  ok(p.block === 15, `用丹药 → 护体 ${p.block}`);
});
await section('兽骨 / 落宝金钱', async () => {
  let healed = 0,
    potions = 0;
  for (let i = 0; i < 12; i++) {
    const { c, p, e } = await fight('sword', { relics: ['shougu', 'luobao'], seed: 100 + i });
    p.hp = 40;
    c.run.potions = [null, null, null];
    await c.kill(e);
    if (p.hp === 43) healed++;
    if (c.run.potions.some(Boolean)) potions++;
  }
  ok(healed === 12, `兽骨：12 次击杀都回复 3（${healed}）`);
  ok(potions > 0 && potions < 12, `落宝金钱：12 次击杀掉落 ${potions} 次`);
});
await section('寒玉 / 打神鞭', async () => {
  const { c, p, e } = await fight('sword', { relics: ['hanyu', 'dashen'] });
  const h = hp(e);
  await c.applyStatus(e, 'weak', 1, p);
  ok(e.st.weak === 2, `寒玉：施加 1 层 → ${e.st.weak} 层`);
  ok(h - hp(e) === 2, `打神鞭：施加负面状态 → 敌 -${h - hp(e)}`);
});
await section('阴阳镜：攻击后下一张术法 -1 费，每回合一次', async () => {
  const { c, s, e } = await fight('sword', { relics: ['yinyangjing'] });
  const [k1, k2] = await c.addCards('liu_yun', 'hand', 2);
  ok(c.costOf(k1) === 1, '攻击前：术法 1 费');
  await play(c, 'jian_zhan', e);
  ok(c.costOf(k1) === 0, `攻击后：术法 ${c.costOf(k1)} 费`);
  s.p.energy = 9;
  await c.playCard(k1.uid);
  ok(c.costOf(k2) === 1, `用过一次后：下一张 ${c.costOf(k2)} 费`);
});
await section('芭蕉扇：回合结束时有灼烧的敌人 +1 层', async () => {
  const { c, s, e, e2 } = await fight('sword', { relics: ['bajiao'] });
  await c.applyStatus(e, 'burn', 3, s.p);
  await c.endTurn();
  ok(e.st.burn === 3 && !e2.st.burn, `妖兽回合结算后灼烧 ${e.st.burn}（3+1-1），另一只 ${e2.st.burn || 0}`);
});
await section('剑穗：每回合第一次召唤多 1 柄', async () => {
  const { c, p } = await fight('sword', { relics: ['jiansui'] });
  const sw = p.swords;
  await c.addSwords(1);
  await c.addSwords(1);
  ok(p.swords - sw === 3, `两次召唤各 1 柄 → +${p.swords - sw}`);
});
await section('息壤：开花后有几率补种', async () => {
  let re = 0;
  for (let i = 0; i < 12; i++) {
    const { c, p } = await fight('spirit', { relics: ['xirang'], seed: 300 + i });
    p.seeds = [];
    await c.plantSeed('tiehua');
    await c.growAll(2);
    if (p.seeds.length) re++;
  }
  ok(re > 0 && re < 12, `12 次开花补种 ${re} 次`);
});
await section('三足金乌 / 精卫石 / 夸父杖', async () => {
  const { c, s, p, e, e2 } = await fight('sword', { relics: ['jinwu', 'jingwei', 'kuafu'] });
  ok(e.st.burn === 1 && e2.st.burn === 1, `第一回合开始：两只灼烧 ${e.st.burn}/${e2.st.burn}`);
  ok(e.st.str === 1, `精卫石：敌人锋锐 ${e.st.str}`);
  ok(c.maxEnergy() === 5, `两件首领法宝各 +1：灵力上限 ${c.maxEnergy()}`);
  ok(p.hp === p.maxHp - 2, `夸父杖：战斗开始失去 2 点生命（${p.hp}/${p.maxHp}）`);
});
await section('青鸟：第 5 张牌抽 2 得 1 灵力', async () => {
  const { c, s, p, e } = await fight('sword', { relics: ['qingniao'] });
  await c.addCards('jian_zhan', 'draw', 4);
  for (let i = 0; i < 4; i++) await play(c, 'liu_yun');
  s.hand = [];
  p.energy = 5;
  const [k] = await c.addCards('liu_yun', 'hand', 1);
  await c.playCard(k.uid);
  ok(s.hand.length >= 2 && p.energy === 5, `第 5 张后手牌 ${s.hand.length}，灵力 ${p.energy}（付 1 得 1）`);
});
await section('玄龟甲：回合开始至多保留 10 点护体', async () => {
  const { c, s, p } = await fight('sword', { relics: ['xuangui'] });
  for (const x of s.enemies) x.intent = { key: 'xiao', i: 'buff', name: '' };
  p.block = 25;
  await c.endTurn();
  ok(p.block === 10, `25 → ${p.block}`);
});

print(log.join('\n'));
print(fails ? `\n失败 ${fails} 项` : '\n全部通过');
