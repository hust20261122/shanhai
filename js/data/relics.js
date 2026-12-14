// 法宝。rar: S 起始, C 凡品, U 灵品, R 仙品, B 首领, P 坊市, E 奇遇
// hooks: (c, r, ...args) 战斗内事件；mods: 战斗内同步修正；rmods: 局外修正；onPickup(run, r)
import { ENEMIES } from './enemies.js';
import { CARDS } from './cards.js';
import { potionPool } from './potions.js';

const tier = (e) => ENEMIES[e.id]?.tier || 'normal';

export const RELICS = {
  // ---------- 起始（角色机制） ----------
  benming: {
    name: '本命剑匣', glyph: '匣', rar: 'S', char: 'sword',
    desc: '战斗开始时召唤1柄飞剑。你的回合结束时，每柄飞剑斩击一名随机敌人，造成3点金属性伤害。',
    hooks: {
      async combatStart(c) { await c.addSwords(1); },
      async turnEnd(c) { await c.swordVolley(); },
    },
  },
  zijin: {
    name: '紫金丹炉', glyph: '炉', rar: 'S', char: 'alchemy',
    desc: '每打出一张火属性牌，炉温+1。回合结束时若炉温达到10，则炸炉：对所有敌人造成20点伤害，自己受到5点伤害。',
    hooks: {
      async cardPlayed(c, r, card, def, x) { if (x.el === 'fire') await c.addHeat(1); },
      async turnEnd(c) { if (c.s.p.heat >= 10) await c.explode(); },
    },
  },
  qingmu: {
    name: '青木灵壶', glyph: '壶', rar: 'S', char: 'spirit',
    desc: '战斗开始时种下1颗随机灵种。回合开始时所有灵种成长1。每打出一张木属性牌，最早种下的灵种额外成长1。',
    hooks: {
      async combatStart(c) { await c.plantSeed('random'); },
      async turnStart(c) { await c.growAll(1); },
      async cardPlayed(c, r, card, def, x) { if (x.el === 'wood' && c.s.p.seeds[0]) await c.growSeed(c.s.p.seeds[0], 1); },
    },
  },

  // ---------- 凡品 ----------
  zhaoyao: { name: '照妖镜', glyph: '镜', rar: 'C', desc: '战斗开始时，对所有敌人施加1层破绽。', hooks: { async combatStart(c, r) { await c.fx.relic(r.id); for (const e of c.alive()) await c.applyStatus(e, 'vuln', 1, c.s.p); } } },
  pingan: { name: '平安符', glyph: '安', rar: 'C', desc: '战斗开始时获得10点护体。', hooks: { async combatStart(c, r) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 10); } } },
  hulu: { name: '酒葫芦', glyph: '葫', rar: 'C', desc: '战斗胜利后回复6点生命。', hooks: { async combatEnd(c, r) { c.s.p.hp = Math.min(c.s.p.maxHp, c.s.p.hp + c.mod('heal', 6)); } } },
  tongqian: {
    name: '铜钱剑', glyph: '钱', rar: 'C', desc: '每回合打出的第一张攻击牌伤害+4。',
    mods: { atkAdd: (v, c) => (c.s.tc.firstAtkDone || c.s.phase === 'enemy' ? v : v + 4) },
  },
  yupei: { name: '玉佩', glyph: '玉', rar: 'C', desc: '拾取时最大生命+10。', onPickup(run) { run.maxHp += 10; run.hp += 10; } },
  fenghuo: { name: '风火轮', glyph: '轮', rar: 'C', desc: '每场战斗的第一回合多抽2张牌。', mods: { handSize: (v, c, r, turn) => (turn === 1 ? v + 2 : v) } },
  wuse: { name: '五色石', glyph: '石', rar: 'C', desc: '每场战斗的第一回合多获得1点灵力。', hooks: { async combatStart(c, r) { await c.applyStatus(c.s.p, 'nextEnergy', 1); } } },
  muyu: {
    name: '木鱼', glyph: '鱼', rar: 'C', desc: '每回合第一次触发相生时，获得4点护体。',
    hooks: { async sheng(c, r) { if (c.s.tc.sheng === 1) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 4); } } },
  },
  jinchan: { name: '金蟾', glyph: '蟾', rar: 'C', desc: '每场战斗胜利后额外获得12金。', rmods: { combatGold: (v) => v + 12 } },
  bishui: { name: '避水珠', glyph: '珠', rar: 'C', desc: '你免疫寒霜。', mods: { immune: (v, c, r, key) => v || key === 'weak' } },
  huoshu: { name: '火鼠裘', glyph: '裘', rar: 'C', desc: '受到攻击时，对攻击者施加2层灼烧。', hooks: { async attacked(c, r, src) { if (src && src.alive) await c.applyStatus(src, 'burn', 2, c.s.p); } } },
  xianglu: { name: '焚香炉', glyph: '香', rar: 'C', desc: '每当一张牌被消耗，获得3点护体。', hooks: { async exhaust(c) { await c.gainBlock(c.s.p, 3); } } },
  luopan: { name: '罗盘', glyph: '盘', rar: 'C', desc: '每次将弃牌堆洗入抽牌堆时，获得6点护体。', hooks: { async shuffle(c, r) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 6); } } },
  shougu: { name: '兽骨', glyph: '骨', rar: 'C', desc: '每当一名敌人死亡，回复3点生命。', hooks: { async enemyDied(c) { await c.heal(c.s.p, 3); } } },
  hanyu: {
    name: '寒玉', glyph: '寒', rar: 'C', desc: '你每次施加寒霜，额外施加1层。',
    hooks: { async debuffApplied(c, r, u, key) { if (key === 'weak' && u.alive && u.st.weak) c.addStatusRaw(u, 'weak', 1); } },
  },
  yaonang: { name: '药囊', glyph: '药', rar: 'C', desc: '每当你使用丹药，获得6点护体。', hooks: { async potionUsed(c, r) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 6); } } },
  taomu: { name: '桃木剑', glyph: '桃', rar: 'C', desc: '对大妖与首领的攻击伤害+3。', mods: { atkAdd: (v, c, r, tgt) => (tgt && !tgt.isP && tier(tgt) !== 'normal' ? v + 3 : v) } },

  // ---------- 灵品 ----------
  taijitu: { name: '太极图', glyph: '极', rar: 'U', desc: '每场战斗打出的第一张牌必定触发相生。' },
  bagua: { name: '八卦镜', glyph: '卦', rar: 'U', desc: '回合结束时若你没有护体，获得6点护体。', hooks: { async turnEnd(c, r) { if (c.s.p.block <= 0) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 6); } } } },
  hetu: { name: '河图', glyph: '河', rar: 'U', desc: '五行归一时额外抽2张牌。', mods: { unityDraw: (v) => v + 2 } },
  luoshu: { name: '洛书', glyph: '洛', rar: 'U', desc: '五行归一时额外获得1点灵力。', mods: { unityEnergy: (v) => v + 1 } },
  linglong: {
    name: '玲珑塔', glyph: '塔', rar: 'U', desc: '每场战斗中，生命首次低于一半时获得16点护体。',
    hooks: { async hpLost(c, r) { const p = c.s.p; if (!c.s.cc.linglong && p.hp > 0 && p.hp < p.maxHp / 2) { c.s.cc.linglong = true; await c.fx.relic(r.id); await c.gainBlock(p, 16); } } },
  },
  zijinling: {
    name: '紫金铃', glyph: '铃', rar: 'U', desc: '每回合打出第3张牌时，对所有敌人造成5点伤害。',
    hooks: { async cardPlayed(c, r) { if (c.s.tc.played === 3) { await c.fx.relic(r.id); for (const e of c.alive()) await c.dealDamage(c.s.p, e, 5, { el: 'none', quick: true }); } } },
  },
  kunxian: {
    name: '捆仙绳', glyph: '绳', rar: 'U', desc: '大妖与首领战开始时，对所有敌人施加2层寒霜。',
    hooks: { async combatStart(c, r) { if (c.s.kind !== 'normal') { await c.fx.relic(r.id); for (const e of c.alive()) await c.applyStatus(e, 'weak', 2, c.s.p); } } },
  },
  jubao: { name: '聚宝盆', glyph: '盆', rar: 'U', desc: '获得的金币+30%。', rmods: { goldMult: (v) => v * 1.3 } },
  qiankun: { name: '乾坤袋', glyph: '袋', rar: 'U', desc: '丹药栏位+1。', onPickup(run) { run.potionSlots += 1; run.potions.push(null); } },
  yeming: { name: '夜明珠', glyph: '明', rar: 'U', desc: '在洞府打坐时额外回复15%生命。', rmods: { restHeal: (v) => v + 0.15 } },
  jiujie: { name: '九节杖', glyph: '杖', rar: 'U', desc: '每打出一张心诀牌，抽1张牌。', hooks: { async cardPlayed(c, r, card, def) { if (def.type === 'pow') await c.drawCards(1); } } },
  huntian: {
    name: '混天绫', glyph: '绫', rar: 'U', desc: '每回合第一次触发相生时，抽1张牌。',
    hooks: { async sheng(c, r) { if (c.s.tc.sheng === 1) { await c.fx.relic(r.id); await c.drawCards(1); } } },
  },

  dashen: {
    name: '打神鞭', glyph: '鞭', rar: 'U', desc: '每当你对敌人施加负面状态，对其造成2点伤害。',
    hooks: { async debuffApplied(c, r, u) { if (u.alive) await c.dealDamage(c.s.p, u, 2, { el: 'none', quick: true }); } },
  },
  luobao: {
    name: '落宝金钱', glyph: '宝', rar: 'U', desc: '每当一名敌人死亡，有30%的几率获得一枚随机丹药（需有空位）。',
    hooks: {
      async enemyDied(c, r) {
        const i = c.run.potions.indexOf(null);
        if (i < 0 || c.run.relics.some((x) => RELICS[x.id]?.noPotion) || !c.rng.chance(0.3)) return;
        c.run.potions[i] = c.rng.pick([...potionPool('C'), ...potionPool('C'), ...potionPool('U')]);
        await c.fx.relic(r.id);
        c.fx.sync();
      },
    },
  },
  yinyangjing: {
    name: '阴阳镜', glyph: '阴', rar: 'U', desc: '每回合打出攻击牌后，下一张术法牌费用-1（每回合一次）。',
    mods: { cardCost: (v, c, r, card) => (c.s.tc?.yinyang === 1 && CARDS[card.id].type === 'skl' ? v - 1 : v) },
    hooks: {
      async cardPlayed(c, r, card, def) {
        const tc = c.s.tc;
        if (def.type === 'atk' && !tc.yinyang) tc.yinyang = 1;
        else if (def.type === 'skl' && tc.yinyang === 1) tc.yinyang = 2;
        c.fx.sync();
      },
    },
  },
  bajiao: {
    name: '芭蕉扇', glyph: '扇', rar: 'U', desc: '你的回合结束时，每名身上有灼烧的敌人再获得1层灼烧。',
    hooks: { async turnEnd(c, r) { const on = c.alive().filter((e) => e.st.burn); if (on.length) await c.fx.relic(r.id); for (const e of on) await c.applyStatus(e, 'burn', 1, c.s.p); } },
  },
  jiansui: {
    name: '剑穗', glyph: '穗', rar: 'U', char: 'sword', desc: '每回合第一次召唤飞剑时，额外召唤1柄。',
    mods: { swordAdd: (v, c) => { const tc = c.s.tc; if (!tc || tc.jiansui) return v; tc.jiansui = true; return v + 1; } },
  },
  putuan: {
    name: '风火蒲团', glyph: '蒲', rar: 'U', char: 'alchemy', desc: '每次炸炉后，炼成2颗随机灵丹。',
    hooks: { async explode(c, r) { await c.fx.relic(r.id); await c.brewPill(2); } },
  },
  xirang: {
    name: '息壤', glyph: '壤', rar: 'U', char: 'spirit', desc: '每当灵种开花，有50%的几率种下一颗随机灵种。',
    hooks: { async seedBloom(c, r) { if (c.rng.chance(0.5)) await c.plantSeed('random'); } },
  },

  // ---------- 仙品 ----------
  qixing: { name: '七星灯', glyph: '灯', rar: 'R', desc: '生命降为0时，复活并回复30%生命（仅一次）。', revive: 0.3 },
  jiulong: {
    name: '九龙神火罩', glyph: '罩', rar: 'R', desc: '战斗开始时，对所有敌人施加4层灼烧。',
    hooks: { async combatStart(c, r) { await c.fx.relic(r.id); for (const e of c.alive()) await c.applyStatus(e, 'burn', 4, c.s.p); } },
  },
  baize: { name: '白泽图', glyph: '泽', rar: 'R', desc: '克制带来的伤害加成由50%提升至75%。', mods: { overMult: () => 1.75 } },
  buzhou: {
    name: '不周山石', glyph: '周', rar: 'R', desc: '回合结束时，若本回合没有打出攻击牌，获得8点护体。',
    hooks: { async turnEnd(c, r) { if (!c.s.tc.atk) { await c.fx.relic(r.id); await c.gainBlock(c.s.p, 8); } } },
  },
  hunyuan: { name: '混元金斗', glyph: '斗', rar: 'R', desc: '五行归一的伤害+12。', mods: { unityDmg: (v) => v + 12 } },
  longlin: { name: '龙鳞', glyph: '鳞', rar: 'R', desc: '战斗开始时获得1层金身。', hooks: { async combatStart(c, r) { await c.applyStatus(c.s.p, 'artifact', 1); } } },
  ruyi: {
    name: '如意', glyph: '如', rar: 'R', desc: '回合开始抽牌后，若手中五行齐全，获得1点灵力。',
    hooks: {
      async afterDraw(c, r) {
        const els = new Set(c.s.hand.map((x) => c.elOf(x)));
        if (['wood', 'fire', 'earth', 'metal', 'water'].every((e) => els.has(e))) { await c.fx.relic(r.id); c.s.p.energy += 1; c.fx.sync(); }
      },
    },
  },
  yuqing: { name: '玉清符', glyph: '清', rar: 'R', desc: '你施加的灼烧+1，飞剑伤害+1，灵种开花时额外获得3点护体。', mods: { burnApply: (v) => v + 1, swordDmg: (v) => v + 1 }, hooks: { async seedBloom(c) { await c.gainBlock(c.s.p, 3); } } },

  jinwu: {
    name: '三足金乌', glyph: '乌', rar: 'R', desc: '你的回合开始时，对所有敌人施加1层灼烧。',
    hooks: { async turnStart(c, r) { for (const e of c.alive()) await c.applyStatus(e, 'burn', 1, c.s.p); } },
  },
  qingniao: {
    name: '青鸟', glyph: '鸟', rar: 'R', desc: '每回合打出第5张牌时，抽2张牌并获得1点灵力。',
    hooks: {
      async cardPlayed(c, r) {
        if (c.s.tc.played !== 5) return;
        await c.fx.relic(r.id);
        await c.drawCards(2);
        c.s.p.energy += 1;
        c.fx.sync();
        await c.fx.energy?.(1);
      },
    },
  },
  xuangui: { name: '玄龟甲', glyph: '龟', rar: 'R', desc: '回合开始时，你的护体至多保留10点，不会全部清零。', mods: { blockKeep: (v) => Math.max(v, 10) } },

  // ---------- 首领 ----------
  nuwa: {
    name: '女娲石', glyph: '娲', rar: 'B', desc: '每回合灵力+1。每场战斗开始时，将2张「杂念」洗入抽牌堆。',
    mods: { maxEnergy: (v) => v + 1 },
    hooks: { async combatStart(c) { await c.addCards('zanian', 'draw', 2); } },
  },
  donghuang: { name: '东皇钟', glyph: '钟', rar: 'B', desc: '每回合灵力+1。你无法看到敌人的意图。', mods: { maxEnergy: (v) => v + 1 }, hideIntent: true },
  kunlunjing: { name: '昆仑镜', glyph: '昆', rar: 'B', desc: '每回合灵力+1。每回合少抽1张牌。', mods: { maxEnergy: (v) => v + 1, handSize: (v) => v - 1 } },
  pangufu: { name: '盘古斧', glyph: '斧', rar: 'B', desc: '每回合灵力+1。你无法在洞府打坐回复生命。', mods: { maxEnergy: (v) => v + 1 }, noRest: true },
  fuxiqin: { name: '伏羲琴', glyph: '琴', rar: 'B', desc: '每回合灵力+1。卡牌奖励只提供2个选项。', mods: { maxEnergy: (v) => v + 1 }, rmods: { cardChoices: (v) => Math.min(v, 2) } },
  shennong: { name: '神农鼎', glyph: '农', rar: 'B', desc: '每回合灵力+1。你无法再获得丹药。', mods: { maxEnergy: (v) => v + 1 }, noPotion: true },
  sheji: {
    name: '山河社稷图', glyph: '图', rar: 'B', desc: '拾取时随机升级4张牌。此后获得的牌自动升级。',
    rmods: { autoUpgrade: () => true },
    onPickup(run, r, api) { api.upgradeRandom(run, 4); },
  },
  haotian: {
    name: '昊天塔', glyph: '昊', rar: 'B', desc: '战斗开始时获得2层金身与12点护体。',
    hooks: { async combatStart(c, r) { await c.fx.relic(r.id); await c.applyStatus(c.s.p, 'artifact', 2); await c.gainBlock(c.s.p, 12); } },
  },

  kuafu: {
    name: '夸父杖', glyph: '夸', rar: 'B', desc: '每回合灵力+1。每场战斗开始时失去2点生命。',
    mods: { maxEnergy: (v) => v + 1 },
    hooks: { async combatStart(c, r) { await c.fx.relic(r.id); await c.loseHp(c.s.p, 2); } },
  },
  jingwei: {
    name: '精卫石', glyph: '卫', rar: 'B', desc: '每回合灵力+1。战斗开始时，所有敌人获得1层锋锐。',
    mods: { maxEnergy: (v) => v + 1 },
    hooks: { async combatStart(c) { for (const e of c.alive()) await c.applyStatus(e, 'str', 1, e); } },
  },

  // ---------- 坊市 ----------
  zhaocai: { name: '招财符', glyph: '财', rar: 'P', desc: '坊市商品价格-20%。', rmods: { shopPrice: (v) => v * 0.8 } },
  zhanyuan: { name: '斩缘剪', glyph: '剪', rar: 'P', desc: '坊市中「洗髓」（删除卡牌）的价格固定为50金。', rmods: { removeCost: () => 50 } },
  chuwu: { name: '储物戒', glyph: '戒', rar: 'P', desc: '丹药栏位+2。', onPickup(run) { run.potionSlots += 2; run.potions.push(null, null); } },
  danfang: {
    name: '丹方残页', glyph: '方', rar: 'P', desc: '每场战斗开始时，若丹药栏有空位，获得一枚随机丹药。',
    hooks: { async combatStart(c, r) { const i = c.run.potions.indexOf(null); if (i >= 0 && !c.run.relics.some((x) => RELICS[x.id]?.noPotion)) { c.run.potions[i] = c.rng.pick(['jingang', 'dali', 'qingxin', 'juling', 'leihuo', 'huichun']); await c.fx.relic(r.id); c.fx.sync(); } } },
  },

  // ---------- 奇遇 ----------
  gujian: { name: '古剑', glyph: '古', rar: 'E', desc: '每场战斗开始时获得1层锋锐。', hooks: { async combatStart(c) { await c.applyStatus(c.s.p, 'str', 1); } } },
  huxiang: { name: '狐仙香囊', glyph: '囊', rar: 'E', desc: '战斗胜利后回复3点生命，坊市价格-10%。', rmods: { shopPrice: (v) => v * 0.9 }, hooks: { async combatEnd(c) { c.s.p.hp = Math.min(c.s.p.maxHp, c.s.p.hp + 3); } } },
  baizedan: { name: '白泽之角', glyph: '角', rar: 'E', desc: '每场战斗开始时，势+1（以随机属性开启相生链）。', hooks: { async combatStart(c) { c.s.chain.last = c.rng.pick(['wood', 'fire', 'earth', 'metal', 'water']); c.s.chain.n = 1; c.fx.sync(); } } },
};

export function relicPool(rar, charId) {
  return Object.entries(RELICS)
    .filter(([, d]) => d.rar === rar && (!d.char || d.char === charId))
    .map(([id]) => id);
}
