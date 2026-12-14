// 卡牌数据。数值写作 (基础, 升级后)。描述文字由效果自动生成。
import { dmg, blk, apply, gain, draw, energy, heal, loseHp, addCard, swords, heat, plant, growAll, custom, val, num, kw, cardRef } from '../engine/effects.js';
import { EL, genBy } from '../core/elements.js';

export const CARDS = {};
export const SEEDS = {};

function inferTarget(d) {
  const all = [...(d.fx || []), ...(d.sheng || [])];
  return all.some((e) => e.target === 'enemy') ? 'enemy' : 'none';
}
function C(id, d) {
  d.id = id;
  d.fx ||= [];
  d.kw ||= {};
  if (!d.target) d.target = inferTarget(d);
  CARDS[id] = d;
  return d;
}
export function cardKw(card) {
  const d = CARDS[card.id];
  return card.up && d.kwU ? { ...d.kw, ...d.kwU } : { ...d.kw };
}
export const canUpgrade = (card) => !card.up && !['sts', 'cur'].includes(CARDS[card.id].type) && CARDS[card.id].rar !== 'X';

// ---------- 小工具 ----------
const handOthers = (x) => x.c.s.hand.filter((c) => c !== x.card);
const swordsN = (x) => (x.c ? x.c.s.p.swords : 0);
const heatN = (x) => (x.c ? x.c.s.p.heat : 0);
const seedsN = (x) => (x.c ? x.c.s.p.seeds.length : 0);
const drawnN = (x) => (x.c ? x.c.s.tc.drawn || 0 : 0);
const sheng = (text) => custom(text, async () => {}); // 仅文字，逻辑在主效果中判断 x.sheng
const heldN = (x) => x.card?.m?.held || 0;
const weakOf = (x) => x.target?.st?.weak || 0;
// 从卡池随机抽 n 张（凡品多、仙品少，本职牌更常见）让玩家选一张，本回合 0 费加入手牌
async function discover(x, n) {
  const c = x.c;
  const pool = cardPool(c.run.char).filter((d) => d.id !== 'linguang');
  const W = { C: 6, U: 3, R: 1 };
  const ids = [];
  for (let i = 0; i < n; i++) {
    const cands = pool.filter((d) => !ids.includes(d.id));
    if (!cands.length) break;
    ids.push(c.rng.weighted(cands.map((d) => [d.id, W[d.rar] * (d.char ? 2 : 1)])));
  }
  const opts = ids.map((id) => ({ uid: 'g' + c.s.uid++, id, up: false, m: {} }));
  const [pick] = await c.choose(opts, { prompt: '灵光一现：选择一张牌', alwaysAsk: true, show: 'row' });
  if (pick) await c.addCards(pick.id, 'hand', 1, { costT: 0 });
}

// =====================================================================
// 起始牌
// =====================================================================
C('jian_zhan', { name: '剑斩', el: 'metal', type: 'atk', rar: 'S', cost: 1, glyph: '斩', fx: [dmg(6, 9)], sheng: [dmg(3, 4)], flavor: '剑出如电，先声夺人。' });
C('liu_yun', { name: '流云', el: 'water', type: 'skl', rar: 'S', cost: 1, glyph: '云', fx: [blk(5, 8)], sheng: [draw(1)], flavor: '身如流云，不滞于物。' });
C('yujian', { name: '御剑术', el: 'metal', type: 'skl', rar: 'S', cost: 1, glyph: '御', char: 'sword', fx: [swords(1), blk(4, 7)], sheng: [swords(1)], flavor: '以气御剑，剑随心走。' });
C('hanjiang', { name: '寒江孤影', el: 'water', type: 'atk', rar: 'S', cost: 1, glyph: '寒', char: 'sword', fx: [dmg(6, 9), apply('weak', 1, 2)], sheng: [swords(1)], flavor: '孤舟蓑笠，独钓寒江。' });

C('dan_zhang', { name: '烈掌', el: 'fire', type: 'atk', rar: 'S', cost: 1, glyph: '掌', fx: [dmg(6, 9)], sheng: [apply('burn', 2, 3)], flavor: '掌心藏火，触之即燃。' });
C('shi_fu', { name: '石肤', el: 'earth', type: 'skl', rar: 'S', cost: 1, glyph: '岩', fx: [blk(5, 8)], sheng: [blk(3, 4)], flavor: '肌肤如石，刀枪难入。' });
C('qilu', { name: '起炉', el: 'fire', type: 'skl', rar: 'S', cost: 1, glyph: '炉', char: 'alchemy', fx: [heat(2, 3), blk(4, 6)], sheng: [draw(1)], flavor: '炉起三昧，火候自知。' });
C('kailu', {
  name: '开炉', el: 'earth', type: 'skl', rar: 'S', cost: 1, glyph: '鼎', char: 'alchemy',
  fx: [
    custom(
      (x) => `消耗全部${kw('炉温')}，每${num(x.up ? 2 : 3, x.upPreview ? 3 : null)}点炼成一颗随机${kw('灵丹')}`,
      async (x) => {
        const per = x.up ? 2 : 3;
        const n = Math.floor(x.c.s.p.heat / per);
        await x.c.addHeat(-x.c.s.p.heat);
        for (let i = 0; i < n; i++) await x.c.addCards(x.c.rng.pick(PILLS), 'hand', 1);
      },
    ),
  ],
  sheng: [custom(() => `额外炼成一颗${kw('灵丹')}`, async (x) => { await x.c.addCards(x.c.rng.pick(PILLS), 'hand', 1); })],
  flavor: '揭鼎一看，满室生香。',
});

C('lu_ci', { name: '凝露刺', el: 'water', type: 'atk', rar: 'S', cost: 1, glyph: '露', fx: [dmg(6, 9)], sheng: [apply('weak', 1, 2)], flavor: '晨露成针，见血封喉。' });
C('teng_jia', { name: '青藤甲', el: 'wood', type: 'skl', rar: 'S', cost: 1, glyph: '藤', fx: [blk(5, 8)], sheng: [growAll(1)], flavor: '青藤绕身，生生不息。' });
C('bozhong', { name: '播种', el: 'wood', type: 'skl', rar: 'S', cost: 1, glyph: '种', char: 'spirit', fx: [plant('random'), blk(3, 6)], sheng: [growAll(1)], flavor: '一粒入土，万物将生。' });
C('guangai', { name: '灌溉', el: 'water', type: 'skl', rar: 'S', cost: 1, glyph: '溉', char: 'spirit', fx: [growAll(1), draw(1, 2)], flavor: '引泉而下，润物无声。' });

// =====================================================================
// 金：锋锐 · 破绽 · 连击
// =====================================================================
C('ruijin', { name: '锐金斩', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '锐', fx: [dmg(9, 12)], sheng: [apply('vuln', 2, 2)], flavor: '金气肃杀，无坚不摧。' });
C('lianzhu', { name: '连珠刺', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '珠', fx: [dmg(3, 4, { hits: [3, 3] })], sheng: [dmg(3, 4)], flavor: '一刺三花，连珠不绝。' });
C('tieyi', { name: '铁衣', el: 'metal', type: 'skl', rar: 'C', cost: 1, glyph: '铁', fx: [blk(7, 10)], sheng: [gain('str', 1)], flavor: '铁衣在身，寒光照甲。' });
C('pojia', { name: '破甲锥', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '锥', fx: [dmg(7, 10, { pierce: true })], sheng: [draw(1)], flavor: '锥处囊中，其末立见。' });
C('mojian', { name: '磨剑', el: 'metal', type: 'skl', rar: 'C', cost: 0, glyph: '磨', fx: [gain('edge', 3, 4)], sheng: [gain('edge', 2, 3)], flavor: '十年磨一剑，霜刃未曾试。' });
C('gengjin', { name: '庚金剑气', el: 'metal', type: 'atk', rar: 'U', cost: 1, glyph: '庚', fx: [dmg(6, 9, { all: true })], sheng: [apply('vuln', 1, 1, 'all')], flavor: '庚金之气，横扫八荒。' });
C('jinge', { name: '金戈铁马', el: 'metal', type: 'pow', rar: 'U', cost: 1, glyph: '戈', fx: [gain('str', 2, 3)], flavor: '金戈铁马，气吞万里如虎。' });
C('baihong', { name: '白虹贯日', el: 'metal', type: 'atk', rar: 'U', cost: 2, glyph: '虹', fx: [dmg(18, 24)], sheng: [energy(1)], flavor: '白虹贯日，精诚动天。' });
C('zhantie', {
  name: '斩铁式', el: 'metal', type: 'atk', rar: 'U', cost: 1, glyph: '截',
  fx: [
    dmg(8, 11),
    custom(
      (x) => `目标有${kw('破绽')}时再造成${num(x.c ? x.c.previewAttack(x, x.up ? 11 : 8) : x.up ? 11 : 8, x.c ? (x.up ? 11 : 8) : x.upPreview ? 8 : null)}点伤害`,
      async (x) => { if (x.target?.alive && x.target.st.vuln) await x.c.attack(x, x.target, x.up ? 11 : 8); },
      { target: 'enemy' },
    ),
  ],
  sheng: [apply('vuln', 1, 1)],
  flavor: '一刀两断，削铁如泥。',
});
C('renyu', {
  name: '刃雨', el: 'metal', type: 'atk', rar: 'U', cost: 'X', glyph: '刃',
  fx: [
    custom(
      (x) => `对随机敌人造成${num(x.c ? x.c.previewAttack(x, x.up ? 6 : 5, { rand: true }) : x.up ? 6 : 5, x.c ? (x.up ? 6 : 5) : x.upPreview ? 5 : null)}点伤害X次`,
      async (x) => { for (let i = 0; i < x.X; i++) await x.c.attackRandom(x, x.up ? 6 : 5); },
    ),
  ],
  sheng: [dmg(5, 6, { rand: true })],
  flavor: '万刃齐发，如雨倾盆。',
});
C('qianchui', {
  name: '千锤百炼', el: 'metal', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '锤',
  fx: [
    custom('升级一张手牌（仅本场）', async (x) => {
      const cands = handOthers(x).filter(canUpgrade);
      const [c] = await x.c.choose(cands, { prompt: '选择一张牌升级' });
      if (c) { c.up = true; await x.c.fx.upgradeFlash?.(c); }
    }),
    draw(1),
  ],
  sheng: [custom('改为升级全部手牌', async (x) => { for (const c of handOthers(x).filter(canUpgrade)) c.up = true; await x.c.fx.upgradeFlash?.(null); x.c.fx.sync(); })],
  flavor: '千锤万凿出深山。',
});
C('taibai', { name: '太白剑诀', el: 'metal', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '白', fx: [gain('p_taibai', 1)], flavor: '太白经天，主兵戈。' });
C('wanjun', { name: '万钧', el: 'metal', type: 'atk', rar: 'R', cost: 3, glyph: '钧', fx: [dmg(24, 30, { strMult: 3 }), custom(`${kw('锋锐')}对此牌生效3倍`, async () => {})], flavor: '一发千钧，雷霆万钧。' });
C('jinshen', { name: '金身不坏', el: 'metal', type: 'pow', rar: 'R', cost: 2, glyph: '刚', fx: [gain('plated', 5, 7), gain('artifact', 1, 2)], flavor: '金身已成，万劫不坏。' });

C('duanjin', {
  name: '断金', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '断',
  fx: [dmg(5, 6, { hits: [2, 2] }), custom((x) => `若目标有${kw('破绽')}，再造成${num(x.up ? 6 : 5, x.upPreview ? 5 : null)}点伤害`, async (x) => { if (x.target?.alive && x.target.st.vuln) await x.c.attack(x, x.target, x.up ? 6 : 5); }, { target: 'enemy' })],
  sheng: [apply('vuln', 1, 1)],
  flavor: '二人同心，其利断金。',
});
C('cangfeng', {
  name: '藏锋', el: 'metal', type: 'atk', rar: 'U', cost: 1, glyph: '藏', kw: { retain: true },
  fx: [
    dmg((x) => 6 + 4 * heldN(x), (x) => 8 + 5 * heldN(x)),
    custom((x) => `每在手中${kw('保留')}一回合，伤害+${num(x.up ? 5 : 4, x.upPreview ? 4 : null)}（打出后重置）`, async (x) => { x.card.m.held = 0; }),
  ],
  onTurnEnd(c, card) { card.m.held = (card.m.held || 0) + 1; },
  flavor: '藏锋守拙，一鸣惊人。',
});

// =====================================================================
// 木：生机 · 荆棘 · 成长
// =====================================================================
C('tengbian', {
  name: '藤鞭', el: 'wood', type: 'atk', rar: 'C', cost: 1, glyph: '鞭',
  fx: [
    dmg((x) => 6 + (x.card?.m?.g || 0), (x) => 9 + (x.card?.m?.g || 0)),
    custom((x) => `本场战斗中此牌伤害永久+${num(x.up ? 3 : 2, x.upPreview ? 2 : null)}`, async (x) => { x.card.m.g = (x.card.m.g || 0) + (x.up ? 3 : 2); }),
  ],
  sheng: [custom('再+2', async (x) => { x.card.m.g = (x.card.m.g || 0) + 2; })],
  flavor: '藤蔓抽枝，一鞭更比一鞭长。',
});
C('huichun', { name: '回春', el: 'wood', type: 'skl', rar: 'C', cost: 1, glyph: '春', fx: [gain('regen', 3, 4)], sheng: [draw(1)], flavor: '枯枝点翠，妙手回春。' });
C('jingjijia', { name: '荆棘甲', el: 'wood', type: 'skl', rar: 'C', cost: 1, glyph: '棘', fx: [blk(5, 7), gain('thorns', 2, 3)], sheng: [gain('thorns', 1, 2)], flavor: '欲近其身，先尝其刺。' });
C('qingteng', { name: '青藤缠', el: 'wood', type: 'atk', rar: 'C', cost: 1, glyph: '缠', fx: [dmg(5, 7), blk(5, 7)], sheng: [blk(3, 4)], flavor: '攻守一体，缠绵不绝。' });
C('chouya', { name: '抽芽', el: 'wood', type: 'skl', rar: 'C', cost: 1, glyph: '芽', fx: [draw(2, 3)], sheng: [gain('regen', 2, 3)], flavor: '春雷一声，万芽齐发。' });
C('kumu', { name: '枯木逢春', el: 'wood', type: 'skl', rar: 'U', cost: 2, glyph: '枯', fx: [heal(8, 12)], sheng: [heal(4, 5)], kw: { exhaust: true }, flavor: '枯木逢春犹再发。' });
C('linhai', { name: '林海', el: 'wood', type: 'pow', rar: 'U', cost: 1, glyph: '林', fx: [gain('p_linhai', 1, 2)], flavor: '林海听涛，生生不已。' });
C('gumu', {
  name: '古木参天', el: 'wood', type: 'skl', rar: 'U', cost: 2, glyph: '古',
  fx: [blk(14, 18), custom('本回合每打出过一张木属性牌，再获得3点护体', async (x) => { const n = x.c.s.tc.els.wood || 0; if (n > 1) await x.c.gainBlock(x.c.s.p, 3 * (n - 1), { card: x.card }); })],
  flavor: '古木参天，荫庇一方。',
});
C('wanmu', { name: '万木争春', el: 'wood', type: 'atk', rar: 'U', cost: 1, glyph: '万', fx: [dmg(6, 8, { all: true })], sheng: [gain('regen', 3, 4)], flavor: '沉舟侧畔千帆过，病树前头万木春。' });
C('jisheng', {
  name: '寄生', el: 'wood', type: 'atk', rar: 'U', cost: 1, glyph: '寄',
  fx: [
    custom(
      (x) => { const b = x.up ? 11 : 8; return `造成${num(x.c ? x.c.previewAttack(x, b) : b, x.c ? b : x.upPreview ? 8 : null)}点伤害，回复其中未被格挡部分的一半`; },
      async (x) => { const loss = await x.c.attack(x, x.target, x.up ? 11 : 8); if (loss > 0) await x.c.heal(x.c.s.p, x.sheng ? loss : Math.floor(loss / 2)); },
      { target: 'enemy' },
    ),
  ],
  sheng: [sheng('改为全部回复')],
  flavor: '借彼之生，养我之身。',
});
C('luoye', {
  name: '落叶归根', el: 'wood', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '叶',
  fx: [custom('从弃牌堆选择一张牌放回手牌', async (x) => {
    const [c] = await x.c.choose(x.c.s.discard.slice(), { prompt: '选择一张牌放回手牌' });
    if (c) { await x.c.moveToHand(c, x.c.s.discard); if (x.sheng) c.costT = 0; }
  })],
  sheng: [sheng('它本回合费用为0')],
  flavor: '落红不是无情物。',
});
C('fusang', { name: '扶桑神木', el: 'wood', type: 'pow', rar: 'R', cost: 2, glyph: '桑', fx: [gain('p_fusang', 1), gain('regen', 4, 6)], flavor: '汤谷上有扶桑，十日所浴。' });
C('jianmu', { name: '建木', el: 'wood', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '建', fx: [gain('p_jianmu', 1)], flavor: '建木百仞无枝，众帝所自上下。' });
C('qinglong', { name: '青龙啸', el: 'wood', type: 'atk', rar: 'R', cost: 2, glyph: '龙', fx: [dmg(12, 16, { all: true }), gain('regen', 5, 6)], sheng: [gain('str', 1, 2)], flavor: '东方青龙，啸动山林。' });

C('zheliu', { name: '折柳', el: 'wood', type: 'atk', rar: 'C', cost: 1, glyph: '柳', fx: [dmg(6, 9), heal(2, 3)], sheng: [gain('regen', 2)], flavor: '昔我往矣，杨柳依依。' });
C('kurong', { name: '枯荣', el: 'wood', type: 'pow', rar: 'U', cost: 1, costU: 0, glyph: '荣', fx: [gain('p_kurong', 1)], flavor: '离离原上草，一岁一枯荣。' });

// =====================================================================
// 水：抽牌 · 寒霜 · 控制
// =====================================================================
C('hanchao', { name: '寒潮', el: 'water', type: 'atk', rar: 'C', cost: 1, glyph: '潮', fx: [dmg(7, 9), apply('weak', 1, 2)], sheng: [draw(1)], flavor: '寒潮夜涌，冷彻骨髓。' });
C('liushui', { name: '流水', el: 'water', type: 'skl', rar: 'C', cost: 1, glyph: '流', fx: [blk(6, 9), draw(1)], sheng: [draw(1)], flavor: '流水不腐，户枢不蠹。' });
C('guanlan', {
  name: '观澜', el: 'water', type: 'skl', rar: 'C', cost: 0, glyph: '澜',
  fx: [custom((x) => `查看抽牌堆顶${num(x.up ? 4 : 3, x.upPreview ? 3 : null)}张牌，弃置其中任意张`, async (x) => {
    const s = x.c.s;
    const n = Math.min(x.up ? 4 : 3, s.draw.length);
    if (!n) return;
    const top = s.draw.slice(-n).reverse();
    const picked = await x.c.choose(top, { count: n, optional: true, alwaysAsk: true, prompt: '选择要弃置的牌（可不选）', show: 'scry' });
    for (const c of picked) {
      const i = s.draw.indexOf(c);
      if (i >= 0) { s.draw.splice(i, 1); s.discard.push(c); await x.c.fx.cardGone(c, 'discard'); }
    }
  })],
  sheng: [draw(1)],
  flavor: '观水有术，必观其澜。',
});
C('bingzhui', { name: '冰锥', el: 'water', type: 'atk', rar: 'C', cost: 1, glyph: '锥', fx: [dmg(4, 5, { hits: [2, 2] })], sheng: [apply('weak', 2, 2)], flavor: '滴水成冰，凝冰成锥。' });
C('jingshui', { name: '静水', el: 'water', type: 'skl', rar: 'C', cost: 1, glyph: '静', fx: [blk(8, 11)], sheng: [gain('nextEnergy', 1)], kw: { retain: true }, flavor: '静水流深。' });
C('jingtao', { name: '惊涛', el: 'water', type: 'atk', rar: 'U', cost: 2, glyph: '涛', fx: [dmg(10, 14, { all: true }), apply('weak', 1, 1, 'all')], sheng: [apply('weak', 1, 1, 'all')], flavor: '惊涛拍岸，卷起千堆雪。' });
C('bingfeng', { name: '冰封千里', el: 'water', type: 'skl', rar: 'U', cost: 2, costU: 1, glyph: '冰', fx: [apply('frozen', 1)], sheng: [draw(2)], kw: { exhaust: true }, flavor: '千里冰封，万里雪飘。' });
C('chaoxi', {
  name: '潮汐', el: 'water', type: 'skl', rar: 'U', cost: 1, glyph: '汐',
  fx: [custom((x) => `弃置所有手牌，抽等量+${num(x.up ? 2 : 1, x.upPreview ? 1 : null)}张牌`, async (x) => {
    const s = x.c.s;
    const hand = s.hand.slice();
    for (const c of hand) await x.c.discardCard(c);
    await x.c.drawCards(hand.length + (x.up ? 2 : 1));
  })],
  flavor: '潮起潮落，周而复始。',
});
C('jinghua', {
  name: '镜花水月', el: 'water', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '镜',
  fx: [custom('复制手中一张牌，复制品本回合费用为0，打出后消耗', async (x) => {
    const [c] = await x.c.choose(handOthers(x).filter((c) => !['sts', 'cur'].includes(CARDS[c.id].type)), { prompt: '选择要复制的牌' });
    if (!c) return;
    const [copy] = await x.c.addCards(c.id, 'hand', 1, { up: c.up, costT: 0, el: c.el });
    if (copy) copy.m.exhaustOnce = true;
  })],
  flavor: '镜中花，水中月。',
});
C('shuilong', { name: '水龙吟', el: 'water', type: 'atk', rar: 'U', cost: 1, glyph: '吟', fx: [dmg((x) => 5 + 2 * drawnN(x), (x) => 5 + 3 * drawnN(x), { label: (x) => (x.up ? '5+本回合抽牌数×3' : '5+本回合抽牌数×2') })], flavor: '把吴钩看了，栏杆拍遍。' });
C('hanbingjia', { name: '寒冰甲', el: 'water', type: 'skl', rar: 'U', cost: 1, glyph: '凝', fx: [blk(8, 11), apply('weak', 1, 2, 'all')], flavor: '冰甲覆身，寒气逼人。' });
C('shangshan', { name: '上善若水', el: 'water', type: 'pow', rar: 'R', cost: 1, costU: 0, glyph: '善', fx: [gain('p_shangshan', 1)], flavor: '上善若水，水善利万物而不争。' });
C('beiming', { name: '北冥鲲鹏', el: 'water', type: 'atk', rar: 'R', cost: 3, costU: 2, glyph: '鲲', fx: [dmg((x) => 20 + 3 * drawnN(x), null, { label: '20+本回合抽牌数×3' })], flavor: '北冥有鱼，其名为鲲。' });
C('chuanliu', { name: '川流不息', el: 'water', type: 'pow', rar: 'R', cost: 1, costU: 0, glyph: '川', fx: [gain('p_chuanliu', 1)], flavor: '逝者如斯夫，不舍昼夜。' });

C('hantan', {
  name: '寒潭', el: 'water', type: 'atk', rar: 'C', cost: 1, glyph: '潭',
  fx: [dmg((x) => 6 + 3 * weakOf(x), (x) => 8 + 4 * weakOf(x), { label: (x) => (x.up ? '8+目标寒霜×4' : '6+目标寒霜×3') })],
  sheng: [apply('weak', 1, 2)],
  flavor: '寒潭渡鹤影，冷月葬花魂。',
});
C('xixin', {
  name: '洗心', el: 'water', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '洗',
  fx: [custom(`${kw('消耗')}手中所有杂念与心魔，每消耗一张抽1张牌；再抽2张牌`, async (x) => {
    const bad = x.c.s.hand.filter((c) => ['sts', 'cur'].includes(CARDS[c.id].type));
    for (const c of bad) await x.c.exhaustCard(c);
    if (!x.c.s.over) await x.c.drawCards(bad.length + 2);
  })],
  flavor: '洗心涤虑，返璞归真。',
});

// =====================================================================
// 火：灼烧 · 爆发 · 群攻
// =====================================================================
C('lieyan', { name: '烈焰掌', el: 'fire', type: 'atk', rar: 'C', cost: 1, glyph: '焰', fx: [dmg(8, 11)], sheng: [apply('burn', 3, 4)], flavor: '掌风过处，烈焰焚天。' });
C('huoya', { name: '火鸦', el: 'fire', type: 'atk', rar: 'C', cost: 1, glyph: '鸦', fx: [dmg(3, 4, { rand: true, hits: [3, 3] })], sheng: [apply('burn', 3, 4, 'rand')], flavor: '火鸦三只，衔焰而飞。' });
C('yinhuo', { name: '引火', el: 'fire', type: 'skl', rar: 'C', cost: 1, glyph: '引', fx: [apply('burn', 5, 7)], sheng: [energy(1)], flavor: '星星之火，可以燎原。' });
C('yanbao', { name: '炎爆', el: 'fire', type: 'atk', rar: 'C', cost: 2, glyph: '爆', fx: [dmg(8, 11, { all: true }), apply('burn', 2, 2, 'all')], sheng: [apply('burn', 2, 3, 'all')], flavor: '轰然一声，火光冲天。' });
C('fenshen', { name: '焚身', el: 'fire', type: 'skl', rar: 'C', cost: 0, glyph: '焚', fx: [loseHp(3, 2), energy(2)], sheng: [heal(3, 3)], flavor: '以身为薪，换一炉烈火。' });
C('liaoyuan', { name: '燎原', el: 'fire', type: 'pow', rar: 'U', cost: 1, glyph: '燎', fx: [gain('p_liaoyuan', 4, 6)], flavor: '野火烧不尽，春风吹又生。' });
C('huohai', { name: '火海', el: 'fire', type: 'skl', rar: 'U', cost: 2, glyph: '海', fx: [apply('burn', 6, 9, 'all')], flavor: '赤焰千里，一片火海。' });
C('yinbao', {
  name: '引爆', el: 'fire', type: 'atk', rar: 'U', cost: 1, glyph: '炸', target: 'enemy',
  fx: [custom(
    (x) => {
      const m = x.up ? 3 : 2;
      const b = x.c && x.target ? (x.target.st.burn || 0) * m : null;
      return `造成等于目标${kw('灼烧')}层数×${num(m, x.upPreview ? 2 : null)}的伤害${b != null ? `（${b}）` : ''}，然后移除其灼烧`;
    },
    async (x) => {
      const t = x.target;
      if (!t?.alive) return;
      const b = (t.st.burn || 0) * (x.up ? 3 : 2);
      if (!x.sheng) delete t.st.burn;
      await x.c.attack(x, t, b);
    },
    { target: 'enemy' },
  )],
  sheng: [sheng('不移除灼烧')],
  flavor: '火毒入骨，一点即发。',
});
C('huoshao', { name: '火烧连营', el: 'fire', type: 'atk', rar: 'U', cost: 2, glyph: '营', fx: [dmg(5, 7, { all: true, hits: [2, 2] }), apply('burn', 2, 3, 'all')], flavor: '火烧连营七百里。' });
C('xinhuo', {
  name: '薪火', el: 'fire', type: 'skl', rar: 'U', cost: 1, glyph: '薪',
  fx: [
    custom('消耗一张手牌', async (x) => {
      const [c] = await x.c.choose(handOthers(x), { prompt: '选择一张牌消耗' });
      if (c) await x.c.exhaustCard(c);
    }),
    energy(2, 2),
    draw(0, 1),
  ],
  sheng: [draw(2)],
  flavor: '薪尽火传，不知其尽也。',
});
C('chiyan', { name: '赤焰护体', el: 'fire', type: 'skl', rar: 'U', cost: 1, glyph: '赤', fx: [blk(7, 10), gain('fireShield', 3, 4)], flavor: '焰甲加身，近者自焚。' });
C('sanmei', { name: '三昧真火', el: 'fire', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '昧', fx: [gain('p_sanmei', 1)], flavor: '三昧真火，水泼不灭。' });
C('zhuque', { name: '朱雀', el: 'fire', type: 'atk', rar: 'R', cost: 3, glyph: '雀', fx: [dmg(18, 24, { all: true }), apply('burn', 5, 6, 'all')], sheng: [energy(2)], kw: { exhaust: true }, flavor: '南方朱雀，浴火长鸣。' });
C('yehuo', { name: '业火', el: 'fire', type: 'atk', rar: 'R', cost: 1, glyph: '业', fx: [dmg((x) => 10 + 3 * (x.c ? x.c.s.cc.exhausted : 0), (x) => 14 + 3 * (x.c ? x.c.s.cc.exhausted : 0), { label: (x) => (x.up ? '14+本场消耗牌数×3' : '10+本场消耗牌数×3') })], flavor: '业火焚身，因果自偿。' });

C('niepan', { name: '涅槃', el: 'fire', type: 'pow', rar: 'U', cost: 1, glyph: '槃', fx: [gain('p_niepan', 3, 4)], flavor: '浴火重生，涅槃不灭。' });
C('suihuo', {
  name: '燧火', el: 'fire', type: 'skl', rar: 'C', cost: 0, glyph: '燧',
  fx: [custom(`若目标已有${kw('灼烧')}，抽1张牌`, async (x) => { if (x.target?.st.burn) await x.c.drawCards(1); }, { target: 'enemy' }), apply('burn', 2, 3)],
  flavor: '钻燧取火，星火燎原。',
});

// =====================================================================
// 土：护体 · 坚韧 · 厚重
// =====================================================================
C('shidun', { name: '石盾', el: 'earth', type: 'skl', rar: 'C', cost: 1, glyph: '盾', fx: [blk(8, 11)], sheng: [blk(4, 5)], flavor: '盾如磐石，岿然不动。' });
C('shanbeng', { name: '山崩', el: 'earth', type: 'atk', rar: 'C', cost: 2, glyph: '崩', fx: [dmg(13, 17)], sheng: [dmg(5, 6, { all: true })], flavor: '山崩于前而色不变。' });
C('panshi', { name: '磐石', el: 'earth', type: 'skl', rar: 'C', cost: 1, glyph: '磐', fx: [blk(5, 7), gain('nextBlock', 5, 7)], flavor: '安如磐石。' });
C('taishan', { name: '泰山压顶', el: 'earth', type: 'atk', rar: 'C', cost: 1, costU: 0, glyph: '泰', fx: [dmg((x) => (x.c ? x.c.s.p.block : 0), null, { labelFull: '造成等同于你护体值的伤害' })], sheng: [dmg(5, 5)], flavor: '泰山压顶，不弯腰。' });
C('tuqiang', { name: '土墙', el: 'earth', type: 'skl', rar: 'C', cost: 0, glyph: '垣', fx: [blk(3, 5)], sheng: [blk(3, 4)], flavor: '筑土为墙，聊以自守。' });
C('kunyuan', { name: '坤元', el: 'earth', type: 'pow', rar: 'U', cost: 1, glyph: '坤', fx: [gain('dex', 2, 3)], flavor: '地势坤，君子以厚德载物。' });
C('dilie', { name: '地裂', el: 'earth', type: 'atk', rar: 'U', cost: 2, glyph: '裂', fx: [dmg(10, 14, { all: true })], sheng: [apply('vuln', 1, 2, 'all')], flavor: '地裂山摧，天倾西北。' });
C('jitu', {
  name: '积土成山', el: 'earth', type: 'skl', rar: 'U', cost: 2, costU: 1, glyph: '积',
  fx: [custom('护体翻倍', async (x) => { const b = x.c.s.p.block; if (b > 0) await x.c.gainBlock(x.c.s.p, b); })],
  flavor: '积土成山，风雨兴焉。',
});
C('houtu', { name: '后土', el: 'earth', type: 'skl', rar: 'U', cost: 1, glyph: '后', fx: [blk(10, 13)], sheng: [gain('dex', 1)], flavor: '皇天后土，实所共鉴。' });
C('dimai', { name: '地脉', el: 'earth', type: 'pow', rar: 'U', cost: 1, glyph: '脉', fx: [gain('p_dimai', 3, 4)], flavor: '地脉所钟，龙气所聚。' });
C('zhendi', {
  name: '震地', el: 'earth', type: 'atk', rar: 'U', cost: 1, glyph: '震',
  fx: [custom('使目标失去全部护体', async (x) => { if (x.target?.alive && x.target.block) { x.target.block = 0; x.c.fx.sync(); } }, { target: 'enemy' }), dmg(8, 11)],
  flavor: '一脚震地，万甲崩解。',
});
C('budong', { name: '不动如山', el: 'earth', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '山', fx: [gain('p_budong', 1)], flavor: '不动如山，难知如阴。' });
C('houde', { name: '厚德载物', el: 'earth', type: 'pow', rar: 'R', cost: 1, glyph: '德', fx: [gain('p_houde', 4, 6)], flavor: '厚德载物，自强不息。' });
C('pangu', { name: '盘古开天', el: 'earth', type: 'atk', rar: 'R', cost: 3, costU: 2, glyph: '盘', fx: [dmg((x) => (x.c ? x.c.s.p.block : 0), null, { all: true, labelFull: '对所有敌人造成等同于你护体值的伤害' })], flavor: '盘古开天地，清者为天，浊者为地。' });

C('leishi', { name: '垒石', el: 'earth', type: 'skl', rar: 'C', cost: 1, glyph: '垒', fx: [blk(5, 7), gain('nextBlock', 5, 7)], flavor: '垒石为垣，层层设防。' });
C('guben', {
  name: '固本', el: 'earth', type: 'skl', rar: 'U', cost: 1, glyph: '固',
  fx: [blk(6, 9), custom(`获得等同于当前${kw('护体')}一半的${kw('磐石')}`, async (x) => { const n = Math.floor(x.c.s.p.block / 2); if (n > 0) await x.c.applyStatus(x.c.s.p, 'nextBlock', n); })],
  flavor: '固本培元，根基自稳。',
});

// =====================================================================
// 无属性：不推进、也不打断相生链
// =====================================================================
C('tuna', { name: '吐纳', el: 'none', type: 'skl', rar: 'C', cost: 0, glyph: '纳', fx: [energy(1, 2)], kw: { exhaust: true }, flavor: '吐故纳新，导气令和。' });
C('dunshu', { name: '遁术', el: 'none', type: 'skl', rar: 'C', cost: 1, glyph: '遁', fx: [blk(8, 12)], flavor: '五行遁法，来去无踪。' });
C('leifu', { name: '雷符', el: 'none', type: 'atk', rar: 'C', cost: 1, glyph: '雷', fx: [dmg(11, 15)], kw: { exhaust: true }, flavor: '敕令：五雷正法。' });
C('jingxin', { name: '静心', el: 'none', type: 'skl', rar: 'U', cost: 1, glyph: '心', fx: [draw(2, 3)], flavor: '心静自然凉。' });
C('huaxing', {
  name: '化形', el: 'none', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '化',
  fx: [custom('将手中一张牌的属性改为任意属性（本场战斗）', async (x) => {
    const [c] = await x.c.choose(handOthers(x).filter((c) => !['sts', 'cur'].includes(CARDS[c.id].type)), { prompt: '选择要化形的牌' });
    if (!c) return;
    const el = await x.c.chooseElement('化为何种属性？');
    if (el) { c.el = el; x.c.fx.sync(); }
  })],
  flavor: '五行生克，皆可化之。',
});
C('yinyang', {
  name: '阴阳调和', el: 'none', type: 'skl', rar: 'U', cost: 0, glyph: '阴',
  fx: [
    custom('选择一种属性，作为相生链的上一属性', async (x) => {
      const el = await x.c.chooseElement('以何种属性接续相生链？');
      if (el) { x.c.s.chain.last = el; x.c.fx.sync(); }
    }),
    draw(1, 2),
  ],
  flavor: '一阴一阳之谓道。',
});
C('dingshen', { name: '定身符', el: 'none', type: 'skl', rar: 'U', cost: 1, glyph: '定', fx: [apply('weak', 2, 3), apply('vuln', 2, 3)], kw: { exhaust: true }, flavor: '敕：定！' });
C('wudao', { name: '悟道', el: 'none', type: 'pow', rar: 'U', cost: 1, costU: 0, glyph: '悟', fx: [gain('p_wudao', 1)], flavor: '朝闻道，夕死可矣。' });
C('hunyuan', { name: '混元一气', el: 'none', type: 'atk', rar: 'R', cost: 1, glyph: '混', wild: true, fx: [custom('此牌视为被上一张牌所生的属性', async () => {}), dmg(7, 10)], sheng: [draw(1, 2)], flavor: '混元一气，化生万物。' });
C('tianyan', { name: '天衍', el: 'none', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '衍', fx: [gain('p_tianyan', 1)], flavor: '大衍之数五十，其用四十有九。' });
C('lunzhuan', { name: '五行轮转', el: 'none', type: 'skl', rar: 'R', cost: 1, costU: 0, glyph: '轮', fx: [custom('本回合你打出的牌必定触发相生', async (x) => { x.c.s.tc.allSheng = true; x.c.fx.sync(); })], kw: { exhaust: true }, flavor: '五行轮转，生生不息。' });

C('linguang', {
  name: '灵光一现', el: 'none', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '光', kw: { exhaust: true },
  fx: [custom('从3张随机牌中选1张加入手牌，本回合费用为0', async (x) => { await discover(x, 3); })],
  flavor: '灵光一现，妙手偶得。',
});
C('bugua', {
  name: '卜卦', el: 'none', type: 'skl', rar: 'C', cost: 0, glyph: '卜',
  fx: [custom((x) => `随机得${x.up ? '两卦（不重复）' : '一卦'}：抽2张牌、1点${kw('灵力')}、7点${kw('护体')}或对随机敌人造成9点伤害`, async (x) => {
    const GUA = [
      async () => { await x.c.drawCards(2); },
      async () => { x.c.s.p.energy += 1; x.c.fx.sync(); await x.c.fx.energy?.(1); },
      async () => { await x.c.gainBlock(x.c.s.p, 7, { card: x.card }); },
      async () => { await x.c.attackRandom(x, 9, {}); },
    ];
    for (const f of x.c.rng.sample(GUA, x.up ? 2 : 1)) {
      if (x.c.s.over) return;
      await f();
    }
  })],
  flavor: '卜以决疑，不疑何卜。',
});
C('zhoutian', { name: '周天', el: 'none', type: 'pow', rar: 'R', cost: 2, glyph: '周', fx: [gain('p_zhoutian', 1, 2)], flavor: '小周天转，大周天成。' });

// =====================================================================
// 剑修专属
// =====================================================================
C('jian_qizong', { name: '剑气纵横', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '纵', char: 'sword', fx: [dmg((x) => 5 + 2 * swordsN(x), (x) => 5 + 3 * swordsN(x), { label: (x) => (x.up ? '5+飞剑数×3' : '5+飞剑数×2') })], sheng: [swords(1)], flavor: '剑气纵横三万里。' });
C('jian_ming', { name: '剑鸣', el: 'metal', type: 'atk', rar: 'C', cost: 0, glyph: '鸣', char: 'sword', fx: [dmg(3, 5)], sheng: [swords(1)], flavor: '匣中剑鸣，跃跃欲出。' });
C('jian_hu', { name: '飞剑护主', el: 'water', type: 'skl', rar: 'C', cost: 1, glyph: '护', char: 'sword', fx: [blk((x) => 4 + 2 * swordsN(x), (x) => 6 + 3 * swordsN(x), { label: (x) => (x.up ? '6+飞剑数×3' : '4+飞剑数×2') })], sheng: [swords(1)], flavor: '剑绕周身，水泼不进。' });
C('jian_lianzhan', {
  name: '飞剑连斩', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '连', char: 'sword',
  fx: [dmg(4, 6), custom(`所有${kw('飞剑')}立即斩击目标一次`, async (x) => { await x.c.swordVolley(x.target); }, { target: 'enemy' })],
  flavor: '一剑既出，万剑相随。',
});
C('jian_fenguang', { name: '剑影分光', el: 'metal', type: 'skl', rar: 'U', cost: 1, glyph: '分', char: 'sword', fx: [swords(2, 3)], sheng: [draw(1)], flavor: '一剑化二，二化为三。' });
C('jian_lingxiao', { name: '凌霄剑意', el: 'metal', type: 'pow', rar: 'U', cost: 1, glyph: '霄', char: 'sword', fx: [gain('swordInt', 2, 3)], flavor: '剑意凌霄，直上九天。' });
C('jian_dun', {
  name: '剑遁', el: 'water', type: 'skl', rar: 'U', cost: 0, glyph: '遁', char: 'sword',
  canPlay: (c) => (c.s.p.swords > 0 ? true : '没有飞剑'),
  fx: [custom(`失去1柄${kw('飞剑')}`, async (x) => { await x.c.addSwords(-1); }), energy(2), draw(0, 1)],
  flavor: '人剑合一，遁入虚空。',
});
C('jian_xin', { name: '剑心通明', el: 'water', type: 'pow', rar: 'U', cost: 1, glyph: '明', char: 'sword', fx: [gain('p_jianxin', 1, 2)], flavor: '剑心通明，万物可斩。' });
C('jian_wanjian', {
  name: '万剑归宗', el: 'metal', type: 'atk', rar: 'R', cost: 2, glyph: '宗', char: 'sword', target: 'enemy',
  fx: [custom(
    (x) => `所有${kw('飞剑')}斩向目标，每柄额外造成${num(x.up ? 8 : 5, x.upPreview ? 5 : null)}点伤害，然后失去全部飞剑`,
    async (x) => {
      const n = x.c.s.p.swords;
      for (let i = 0; i < n; i++) {
        if (x.c.s.over) return;
        await x.c.swordStrike(x.target, x.up ? 8 : 5);
      }
      await x.c.addSwords(x.sheng ? -Math.ceil(n / 2) : -n);
    },
    { target: 'enemy' },
  )],
  sheng: [sheng('保留一半飞剑')],
  flavor: '万剑归宗，天下剑法尽出一门。',
});
C('jian_zhen', { name: '剑阵·四象', el: 'water', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '阵', char: 'sword', fx: [gain('p_jianzhen', 1)], flavor: '青龙白虎，朱雀玄武，剑镇四方。' });
C('jian_shuanghan', { name: '一剑霜寒', el: 'water', type: 'atk', rar: 'R', cost: 2, glyph: '霜', char: 'sword', fx: [dmg((x) => 4 * swordsN(x), (x) => 6 * swordsN(x), { all: true, label: (x) => (x.up ? '飞剑数×6' : '飞剑数×4') }), apply('weak', 2, 2, 'all')], flavor: '一剑霜寒十四州。' });

C('jian_yu', {
  name: '剑雨', el: 'metal', type: 'atk', rar: 'C', cost: 1, glyph: '雨', char: 'sword',
  fx: [dmg(3, 4, { rand: true, hits: [(x) => 1 + swordsN(x), (x) => 1 + swordsN(x)], labelFull: (x) => `对随机敌人造成<b class="n">${x.up ? 4 : 3}</b>点伤害，次数为${kw('飞剑')}数+1` })],
  sheng: [swords(1)],
  flavor: '剑落如雨，避无可避。',
});
C('jian_yang', { name: '养剑', el: 'water', type: 'skl', rar: 'C', cost: 1, glyph: '养', char: 'sword', fx: [gain('swordInt', 1, 2), draw(1)], flavor: '以气养剑，剑通人性。' });
C('jian_xu', {
  name: '蓄剑', el: 'metal', type: 'skl', rar: 'U', cost: 1, glyph: '蓄', char: 'sword', kw: { retain: true },
  fx: [custom((x) => `召唤${kw('飞剑')}，数量为本回合已打出的攻击牌数+${num(x.up ? 2 : 1, x.upPreview ? 1 : null)}`, async (x) => { await x.c.addSwords((x.c.s.tc.atk || 0) + (x.up ? 2 : 1)); })],
  flavor: '引而不发，跃如也。',
});
C('jian_wu', { name: '剑舞', el: 'metal', type: 'pow', rar: 'U', cost: 1, glyph: '舞', char: 'sword', fx: [gain('p_jianwu', 25, 40)], flavor: '一舞剑器动四方。' });
C('jian_feixian', {
  name: '天外飞仙', el: 'metal', type: 'atk', rar: 'R', cost: 2, glyph: '仙', char: 'sword',
  fx: [dmg(16, 22), custom(`若击杀目标，召唤3柄${kw('飞剑')}并获得1点${kw('灵力')}`, async (x) => {
    if (x.target && !x.target.alive) {
      await x.c.addSwords(3);
      x.c.s.p.energy += 1;
      x.c.fx.sync();
      await x.c.fx.energy?.(1);
    }
  }, { target: 'enemy' })],
  flavor: '天外飞仙，一剑西来。',
});
C('jian_zhong', {
  name: '剑冢', el: 'metal', type: 'skl', rar: 'R', cost: 1, glyph: '冢', char: 'sword', kw: { exhaust: true },
  fx: [custom((x) => `${kw('消耗')}手中所有攻击牌，每张召唤${num(x.up ? 3 : 2, x.upPreview ? 2 : null)}柄${kw('飞剑')}`, async (x) => {
    const atks = x.c.s.hand.filter((c) => CARDS[c.id].type === 'atk');
    for (const c of atks) await x.c.exhaustCard(c);
    if (atks.length && !x.c.s.over) await x.c.addSwords(atks.length * (x.up ? 3 : 2));
  })],
  flavor: '剑冢埋锋，万剑同眠。',
});

// =====================================================================
// 丹修专属
// =====================================================================
C('dan_lei', { name: '丹雷', el: 'fire', type: 'atk', rar: 'C', cost: 1, glyph: '霆', char: 'alchemy', fx: [dmg((x) => 6 + heatN(x), (x) => 9 + heatN(x), { label: (x) => (x.up ? '9+炉温' : '6+炉温') })], flavor: '丹成九转，雷火相随。' });
C('dan_tianchai', { name: '添柴', el: 'fire', type: 'skl', rar: 'C', cost: 0, glyph: '柴', char: 'alchemy', fx: [heat(2, 3)], sheng: [draw(1)], flavor: '众人拾柴火焰高。' });
C('dan_fenglu', { name: '封炉', el: 'earth', type: 'skl', rar: 'C', cost: 1, glyph: '封', char: 'alchemy', fx: [blk((x) => 5 + heatN(x), (x) => 8 + heatN(x), { label: (x) => (x.up ? '8+炉温' : '5+炉温') })], flavor: '封炉温养，火候自成。' });
C('dan_rongjin', {
  name: '熔金', el: 'fire', type: 'atk', rar: 'C', cost: 1, glyph: '熔', char: 'alchemy',
  fx: [dmg(7, 9), custom((x) => `若${kw('炉温')}不低于5，再造成${num(x.up ? 9 : 7, x.upPreview ? 7 : null)}点伤害`, async (x) => { if (x.c.s.p.heat >= 5 && x.target?.alive) await x.c.attack(x, x.target, x.up ? 9 : 7); }, { target: 'enemy' })],
  flavor: '真火熔金，百炼成钢。',
});
C('dan_wenwu', { name: '文武火', el: 'fire', type: 'pow', rar: 'U', cost: 1, glyph: '武', char: 'alchemy', fx: [gain('p_wenwu', 1, 2)], flavor: '文火温养，武火煅烧。' });
C('dan_bao', {
  name: '丹爆', el: 'fire', type: 'atk', rar: 'U', cost: 2, glyph: '轰', char: 'alchemy',
  fx: [dmg((x) => heatN(x) * 3, (x) => heatN(x) * 4, { all: true, label: (x) => (x.up ? '炉温×4' : '炉温×3') }), custom(`${kw('炉温')}归零`, async (x) => { await x.c.addHeat(-x.c.s.p.heat); })],
  flavor: '一炉丹火，倾泻而出。',
});
C('dan_dingzhen', { name: '鼎镇', el: 'earth', type: 'atk', rar: 'U', cost: 2, glyph: '镇', char: 'alchemy', fx: [dmg(10, 13), blk(10, 13)], sheng: [heat(2, 3)], flavor: '九鼎镇九州。' });
C('dan_luhuo', { name: '炉火纯青', el: 'earth', type: 'pow', rar: 'U', cost: 1, glyph: '青', char: 'alchemy', fx: [gain('p_luhuo', 2, 3)], flavor: '炉火纯青，丹道大成。' });
C('dan_jiuzhuan', {
  name: '九转还丹', el: 'earth', type: 'skl', rar: 'R', cost: 2, glyph: '还', char: 'alchemy',
  fx: [custom((x) => `消耗全部${kw('炉温')}，每点回复${num(x.up ? 3 : 2, x.upPreview ? 2 : null)}点生命`, async (x) => { const h = x.c.s.p.heat; await x.c.addHeat(-h); await x.c.heal(x.c.s.p, h * (x.up ? 3 : 2)); })],
  kw: { exhaust: true },
  flavor: '九转还丹，白骨生肉。',
});
C('dan_xin', { name: '丹心', el: 'fire', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '丹', char: 'alchemy', fx: [gain('p_danxin', 1)], flavor: '人生自古谁无死，留取丹心照汗青。' });
C('dan_lianhuan', {
  name: '连环丹', el: 'earth', type: 'skl', rar: 'R', cost: 1, glyph: '环', char: 'alchemy',
  fx: [custom((x) => `炼成${num(x.up ? 3 : 2, x.upPreview ? 2 : null)}颗随机${kw('灵丹')}`, async (x) => { for (let i = 0; i < (x.up ? 3 : 2); i++) await x.c.addCards(x.c.rng.pick(PILLS), 'hand', 1); })],
  sheng: [custom(() => `再炼成一颗${kw('灵丹')}`, async (x) => { await x.c.addCards(x.c.rng.pick(PILLS), 'hand', 1); })],
  kw: { exhaust: true },
  flavor: '一炉三丹，环环相扣。',
});
C('dan_sha', {
  name: '丹砂', el: 'fire', type: 'atk', rar: 'C', cost: 1, glyph: '砂', char: 'alchemy',
  fx: [dmg(6, 8), custom((x) => `施加等同于${kw('炉温')}${x.up ? '' : '一半'}的${kw('灼烧')}`, async (x) => { const n = x.up ? x.c.s.p.heat : Math.floor(x.c.s.p.heat / 2); if (n > 0 && x.target?.alive) await x.c.applyStatus(x.target, 'burn', n, x.c.s.p); }, { target: 'enemy' })],
  flavor: '丹砂入炉，赤如凝血。',
});
C('dan_shiyao', {
  name: '试药', el: 'earth', type: 'skl', rar: 'C', cost: 0, glyph: '试', char: 'alchemy',
  fx: [custom((x) => `${x.up ? '' : '失去2点生命，'}炼成1颗随机${kw('灵丹')}`, async (x) => { if (!x.up) await x.c.loseHp(x.c.s.p, 2); if (!x.c.s.over) await x.c.brewPill(1); })],
  flavor: '神农尝百草，一日而遇七十毒。',
});
C('dan_yaowang', { name: '药王', el: 'earth', type: 'pow', rar: 'U', cost: 1, glyph: '药', char: 'alchemy', fx: [gain('p_yaowang', 3, 5)], flavor: '药王出世，百草称臣。' });
C('dan_cuihuo', {
  name: '淬火', el: 'fire', type: 'atk', rar: 'U', cost: 1, glyph: '淬', char: 'alchemy',
  fx: [dmg(8, 11), custom(`${kw('炉温')}-3，每降1点获得3点${kw('护体')}`, async (x) => { const d = Math.min(3, x.c.s.p.heat); if (d) { await x.c.addHeat(-d); await x.c.gainBlock(x.c.s.p, d * 3, { card: x.card }); } })],
  flavor: '百炼之钢，淬火方成。',
});
C('dan_zhading', { name: '炸鼎', el: 'fire', type: 'skl', rar: 'R', cost: 2, costU: 1, glyph: '炸', char: 'alchemy', kw: { exhaust: true }, fx: [custom(`立即${kw('炸炉')}`, async (x) => { await x.c.explode(); })], flavor: '鼎裂丹飞，声震百里。' });
C('dan_danhai', { name: '丹海', el: 'earth', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '海', char: 'alchemy', fx: [gain('p_danhai', 1)], flavor: '丹如沧海，取之不竭。' });
// 灵丹（开炉炼成）
const pill = { el: 'none', type: 'skl', rar: 'X', cost: 0, kw: { exhaust: true }, pill: true };
C('pill_huiyuan', { ...pill, name: '回元丹', glyph: '元', fx: [energy(1), draw(1)], flavor: '回元固本。' });
C('pill_jingang', { ...pill, name: '金刚丹', glyph: '刚', fx: [blk(10)], flavor: '金刚不坏。' });
C('pill_lieyang', { ...pill, name: '烈阳丹', glyph: '阳', fx: [dmg(8, 8, { all: true, el: 'fire' })], flavor: '一丸如日。' });
C('pill_peiyuan', { ...pill, name: '培元丹', glyph: '培', fx: [gain('str', 1)], flavor: '培元养气。' });
C('pill_huichun', { ...pill, name: '回春丹', glyph: '回', fx: [heal(5)], flavor: '妙手回春。' });
export const PILLS = ['pill_huiyuan', 'pill_jingang', 'pill_lieyang', 'pill_peiyuan', 'pill_huichun'];

// =====================================================================
// 灵修专属
// =====================================================================
C('ling_jingji', { name: '荆棘之种', el: 'wood', type: 'skl', rar: 'C', cost: 1, costU: 0, glyph: '荆', char: 'spirit', fx: [plant('jingji')], sheng: [growAll(1)], flavor: '荆棘丛生，寸步难行。' });
C('ling_lingzhi', { name: '灵芝', el: 'wood', type: 'skl', rar: 'C', cost: 1, glyph: '芝', char: 'spirit', fx: [plant('lingzhi'), blk(3, 6)], flavor: '灵芝一株，可延年寿。' });
C('ling_tiehua', { name: '铁桦', el: 'wood', type: 'skl', rar: 'C', cost: 1, glyph: '桦', char: 'spirit', fx: [plant('tiehua'), blk(4, 7)], flavor: '铁桦坚逾金石。' });
C('ling_luoying', { name: '落英', el: 'water', type: 'atk', rar: 'C', cost: 1, glyph: '英', char: 'spirit', fx: [dmg((x) => 5 + 3 * seedsN(x), (x) => 5 + 4 * seedsN(x), { label: (x) => (x.up ? '5+灵种数×4' : '5+灵种数×3') })], flavor: '落英缤纷，芳草鲜美。' });
C('ling_yizai', { name: '移栽', el: 'water', type: 'skl', rar: 'C', cost: 0, glyph: '移', char: 'spirit', fx: [plant('random')], kw: { exhaust: true }, kwU: { exhaust: false }, flavor: '移花接木，各得其所。' });
C('ling_qinglian', { name: '青莲', el: 'water', type: 'skl', rar: 'U', cost: 1, costU: 0, glyph: '莲', char: 'spirit', fx: [plant('qinglian')], sheng: [growAll(1)], flavor: '出淤泥而不染。' });
C('ling_huakai', { name: '花开', el: 'wood', type: 'atk', rar: 'U', cost: 1, glyph: '花', char: 'spirit', fx: [dmg(6, 9), custom(`最早种下的${kw('灵种')}立即${kw('开花')}`, async (x) => { const s = x.c.s.p.seeds[0]; if (s) await x.c.bloomSeed(s); })], flavor: '花开堪折直须折。' });
C('ling_chunfeng', { name: '春风化雨', el: 'water', type: 'pow', rar: 'U', cost: 1, costU: 0, glyph: '风', char: 'spirit', fx: [gain('p_chunfeng', 1)], flavor: '随风潜入夜，润物细无声。' });
C('ling_genshen', { name: '根深蒂固', el: 'wood', type: 'pow', rar: 'U', cost: 1, glyph: '根', char: 'spirit', fx: [gain('p_genshen', 2, 3)], flavor: '根深者叶茂。' });
C('ling_ganlin', { name: '甘霖', el: 'water', type: 'skl', rar: 'U', cost: 2, costU: 1, glyph: '霖', char: 'spirit', fx: [growAll(2), draw(1)], flavor: '久旱逢甘霖。' });
C('ling_shihun', { name: '噬魂花', el: 'wood', type: 'skl', rar: 'R', cost: 2, costU: 1, glyph: '噬', char: 'spirit', fx: [plant('shihun')], flavor: '彼岸花开，噬魂夺魄。' });
C('ling_baihua', { name: '百花齐放', el: 'wood', type: 'skl', rar: 'R', cost: 2, costU: 1, glyph: '百', char: 'spirit', fx: [custom(`所有${kw('灵种')}立即${kw('开花')}`, async (x) => { for (const s of [...x.c.s.p.seeds]) { if (x.c.s.over) return; await x.c.bloomSeed(s); } })], kw: { exhaust: true }, flavor: '百花齐放，春满人间。' });
C('ling_zhifan', { name: '枝繁叶茂', el: 'wood', type: 'pow', rar: 'R', cost: 3, costU: 2, glyph: '茂', char: 'spirit', fx: [gain('p_zhifan', 1)], flavor: '本固枝荣，叶茂花繁。' });

C('ling_tengsuo', {
  name: '藤索', el: 'wood', type: 'atk', rar: 'C', cost: 1, glyph: '索', char: 'spirit',
  fx: [dmg(6, 9), custom(`最早种下的${kw('灵种')}成长1`, async (x) => { const sd = x.c.s.p.seeds[0]; if (sd) await x.c.growSeed(sd, 1); })],
  flavor: '藤索如龙，缚敌于野。',
});
C('ling_fenzhu', {
  name: '分株', el: 'water', type: 'skl', rar: 'C', cost: 1, glyph: '株', char: 'spirit',
  fx: [custom(`种下一颗与最早${kw('灵种')}相同的灵种（没有则随机）`, async (x) => { const sd = x.c.s.p.seeds[0]; await x.c.plantSeed(sd ? sd.id : 'random'); }), blk(3, 6)],
  flavor: '一株分作两株栽。',
});
C('ling_luohong', { name: '落红', el: 'wood', type: 'pow', rar: 'U', cost: 1, glyph: '红', char: 'spirit', fx: [gain('p_luohong', 3, 5)], flavor: '落红不是无情物，化作春泥更护花。' });
C('ling_yizhong', {
  name: '异种', el: 'wood', type: 'skl', rar: 'U', cost: 1, glyph: '异', char: 'spirit',
  fx: [custom((x) => `种下2颗随机${kw('灵种')}${x.up ? '，然后所有灵种成长1' : ''}`, async (x) => {
    await x.c.plantSeed('random');
    if (!x.c.s.over) await x.c.plantSeed('random');
    if (x.up && !x.c.s.over) await x.c.growAll(1);
  })],
  flavor: '异种奇葩，莫知其名。',
});
C('ling_senluo', {
  name: '森罗', el: 'wood', type: 'atk', rar: 'R', cost: 2, glyph: '森', char: 'spirit',
  fx: [dmg((x) => 6 + 3 * seedsN(x), (x) => 8 + 4 * seedsN(x), { all: true, label: (x) => (x.up ? '8+灵种数×4' : '6+灵种数×3') }), growAll(1)],
  flavor: '森罗万象，草木皆兵。',
});
C('ling_bingdi', { name: '并蒂', el: 'water', type: 'pow', rar: 'R', cost: 2, costU: 1, glyph: '蒂', char: 'spirit', fx: [gain('p_bingdi', 1)], flavor: '并蒂芙蓉本自双。' });

// 灵种定义
function S(id, d) {
  d.id = id;
  SEEDS[id] = d;
}
S('jingji', { name: '荆棘种', grow: 3, common: true, glyph: '荆', el: 'wood', desc: '对所有敌人造成10点伤害', async bloom(c) { for (const e of c.alive()) await c.dealDamage(c.s.p, e, 10, { el: 'wood', quick: true }); } });
S('lingzhi', { name: '灵芝', grow: 3, common: true, glyph: '芝', el: 'wood', desc: '回复6点生命，抽1张牌', async bloom(c) { await c.heal(c.s.p, 6); await c.drawCards(1); } });
S('tiehua', { name: '铁桦', grow: 2, common: true, glyph: '桦', el: 'earth', desc: '获得12点护体', async bloom(c) { await c.gainBlock(c.s.p, 12); } });
S('qinglian', { name: '青莲', grow: 3, common: true, glyph: '莲', el: 'water', desc: '获得2点灵力', async bloom(c) { c.s.p.energy += 2; c.fx.sync(); await c.fx.energy?.(2); } });
S('fuyao', { name: '扶摇藤', grow: 2, common: true, glyph: '摇', el: 'wood', desc: '抽2张牌', async bloom(c) { await c.drawCards(2); } });
S('xuelian', { name: '雪莲', grow: 3, common: true, glyph: '雪', el: 'water', desc: '对所有敌人施加2层寒霜，回复3点生命', async bloom(c) { for (const e of c.alive()) await c.applyStatus(e, 'weak', 2, c.s.p); await c.heal(c.s.p, 3); } });
S('shihun', { name: '噬魂花', grow: 4, glyph: '噬', el: 'fire', desc: '对随机敌人造成30点伤害', async bloom(c) { const e = c.randomEnemy(); if (e) await c.dealDamage(c.s.p, e, 30, { el: 'wood' }); } });

// =====================================================================
// 杂念与心魔
// =====================================================================
const bad = (type) => ({ el: 'none', type, rar: 'X', cost: null, kw: { unplayable: true } });
C('zanian', { ...bad('sts'), name: '杂念', glyph: '杂', kw: { unplayable: true, ethereal: true }, fx: [], flavor: '心猿意马，杂念丛生。' });
C('zhuoshang', {
  ...bad('sts'), name: '灼伤', glyph: '伤',
  fx: [custom('回合结束时若在手牌中，受到2点伤害', async () => {})],
  async onTurnEnd(c) { await c.dealDamage(null, c.s.p, 2, { el: 'fire' }); },
  flavor: '余烬未熄，隐隐作痛。',
});
C('meihuo', {
  ...bad('sts'), name: '魅惑', glyph: '魅', kw: { unplayable: true, ethereal: true },
  fx: [custom(`抽到时失去1点${kw('灵力')}`, async () => {})],
  async onDraw(c) { if (c.s.p.energy > 0) { c.s.p.energy -= 1; c.fx.sync(); await c.fx.energy?.(-1); } },
  flavor: '回眸一笑百媚生。',
});
C('handu', {
  ...bad('sts'), name: '寒毒', glyph: '毒',
  fx: [custom(`回合结束时若在手牌中，获得1层${kw('寒霜')}`, async () => {})],
  async onTurnEnd(c) { await c.applyStatus(c.s.p, 'weak', 1); },
  flavor: '寒毒入体，四肢僵冷。',
});
C('xinmo', {
  ...bad('cur'), name: '心魔', glyph: '魔',
  fx: [custom('回合结束时若在手牌中，失去1点生命', async () => {})],
  async onTurnEnd(c) { await c.loseHp(c.s.p, 1); },
  flavor: '心魔不除，道途难进。',
});
C('yezhang', { ...bad('cur'), name: '业障', glyph: '障', fx: [], flavor: '业障深重，如影随形。' });
C('chiyi', {
  ...bad('cur'), name: '痴念', glyph: '痴', kw: { unplayable: true, innate: true },
  fx: [custom('', async () => {})],
  flavor: '求而不得，念念不忘。',
});

// =====================================================================
// 描述生成
// =====================================================================
export function cardDesc(card, c = null, o = {}) {
  const def = CARDS[card.id];
  const up = !!card.up;
  const x = { c, card, def, up, target: o.target || null, sheng: false, n: c ? c.s.chain.n : 0, X: c ? c.s.p.energy : 0, el: card.el || def.el, cards: CARDS, seeds: SEEDS, upPreview: !!o.upPreview };
  if (c) x.el = c.playEl(card);
  const k = cardKw(card);
  const pre = [];
  if (k.innate) pre.push(kw('固有'));
  if (k.unplayable) pre.push(kw('不能打出'));
  let html = '';
  if (pre.length) html += pre.join('。') + '。';
  const main = (def.fx || []).map((e) => e.text(x)).filter(Boolean).join('。');
  if (main) html += main + '。';
  if (def.sheng?.length) {
    const ge = genBy(x.el);
    html += ge
      ? `<div class="sheng"><i>${EL[ge].name}生</i>上一张为${EL[ge].name}属性牌时：${def.sheng.map((e) => e.text(x)).join('，')}。</div>`
      : `<div class="sheng"><i>生</i>${def.sheng.map((e) => e.text(x)).join('，')}。</div>`;
  }
  const tail = [];
  if (k.retain) tail.push('保留');
  if (k.ethereal) tail.push('虚无');
  if (k.exhaust || card.m?.exhaustOnce) tail.push('消耗');
  if (tail.length) html += `<div class="kwl">${tail.map(kw).join(' · ')}</div>`;
  return html;
}

// 牌面：图标化的效果签（「剑 6×2」「盾 5」），只有独特效果才写字；完整文字见放大查看
export function cardFace(card, c = null, o = {}) {
  const def = CARDS[card.id];
  const up = !!card.up;
  const x = { c, card, def, up, target: o.target || null, sheng: false, n: c ? c.s.chain.n : 0, X: c ? c.s.p.energy : 0, el: card.el || def.el, cards: CARDS, seeds: SEEDS, upPreview: !!o.upPreview };
  if (c) x.el = c.playEl(card);
  const k = cardKw(card);
  const one = (e) => {
    const cp = e.chip ? e.chip(x) : null;
    if (cp === '') return '';
    if (cp) return cp;
    const t = e.text(x);
    return t ? `<span class="ctx">${t}</span>` : '';
  };
  let html = '';
  const pre = [];
  if (k.innate) pre.push('固有');
  if (k.unplayable) pre.push('不能打出');
  if (pre.length) html += `<div class="ktags">${pre.map((t) => `<span class="ktag">${t}</span>`).join('')}</div>`;
  const main = (def.fx || []).map(one).filter(Boolean).join('');
  if (main) html += `<div class="chips">${main}</div>`;
  if (def.sheng?.length) {
    // 「生」签写明由哪一行生：火牌写「木生」，即接在木牌之后打出时触发
    const ge = genBy(x.el);
    const tag = ge ? `<i class="sg" style="--sg:${EL[ge].color}">${EL[ge].name}生</i>` : '<i>生</i>';
    html += `<div class="sheng">${tag}${def.sheng.map(one).filter(Boolean).join('')}</div>`;
  }
  return html;
}
// 牌底缎带上的词条（保留、虚无、消耗）：不占描述区
export function cardTail(card) {
  const k = cardKw(card);
  const tail = [];
  if (k.retain) tail.push('保留');
  if (k.ethereal) tail.push('虚无');
  if (k.exhaust || card.m?.exhaustOnce) tail.push('消耗');
  return tail;
}

// 卡池（可在奖励、商店中出现的牌）
export function cardPool(charId) {
  return Object.values(CARDS).filter((d) => ['C', 'U', 'R'].includes(d.rar) && (!d.char || d.char === charId));
}
