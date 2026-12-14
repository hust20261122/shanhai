// 状态（增益 / 减益 / 心诀）注册表
// kind: 'stack' 叠层常驻；'dur' 持续回合（每轮——你的回合加妖兽回合——结束时 -1，刚在这一轮末段挂上的不减）；
//       'temp' 持有者回合结束时清除（「本回合」）；'round' 你下回合开始时清除；'flag' 心诀（数值表示强度）
// hooks: (c, unit, n, ...args) => Promise
export const STATUS = {
  // ---------- 通用 ----------
  str: { name: '锋锐', glyph: '锐', buff: true, kind: 'stack', canNeg: true, desc: (n) => (n >= 0 ? `攻击伤害+${n}。` : `攻击伤害${n}。`) },
  dex: { name: '坚韧', glyph: '韧', buff: true, kind: 'stack', canNeg: true, desc: (n) => `从卡牌获得的护体+${n}。` },
  edge: { name: '锋芒', glyph: '芒', buff: true, kind: 'temp', desc: (n) => `本回合攻击伤害+${n}。` },
  vuln: { name: '破绽', glyph: '绽', debuff: true, kind: 'dur', desc: (n) => `受到的攻击伤害+50%，剩余${n}回合。` },
  weak: { name: '寒霜', glyph: '霜', debuff: true, kind: 'dur', desc: (n) => `造成的攻击伤害-25%，剩余${n}回合。` },
  frail: { name: '裂甲', glyph: '裂', debuff: true, kind: 'dur', desc: (n) => `获得的护体-25%，剩余${n}回合。` },
  burn: { name: '灼烧', glyph: '灼', debuff: true, kind: 'stack', desc: (n) => `回合开始时受到${n}点伤害（无视护体），然后层数-1。` },
  regen: {
    name: '生机', glyph: '生', buff: true, kind: 'stack',
    desc: (n) => `回合结束时回复${n}点生命，然后层数-1。`,
    hooks: {
      async turnEnd(c, u, n) {
        await c.heal(u, n);
        if (!(u === c.s.p && c.hasPower('p_fusang'))) c.addStatusRaw(u, 'regen', -1);
      },
    },
  },
  thorns: {
    name: '荆棘', glyph: '棘', buff: true, kind: 'stack',
    desc: (n) => `受到攻击时，对攻击者造成${n}点伤害。`,
  },
  frozen: { name: '冰封', glyph: '冰', debuff: true, kind: 'special', desc: () => '跳过下一次行动。' },
  plated: {
    name: '玄甲', glyph: '甲', buff: true, kind: 'stack',
    desc: (n) => `回合结束时获得${n}点护体。受到攻击伤害后层数-1。`,
    hooks: {
      async turnEnd(c, u, n) { await c.gainBlock(u, n); },
      async hpLost(c, u, n, loss, o) { if (o.attack) c.addStatusRaw(u, 'plated', -1); },
    },
  },
  artifact: { name: '金身', glyph: '金', buff: true, kind: 'stack', desc: (n) => `抵消接下来${n}次负面状态。` },
  grow: {
    name: '蓄势', glyph: '蓄', buff: true, kind: 'stack',
    desc: (n) => `回合结束时获得${n}层锋锐。`,
    hooks: { async turnEnd(c, u, n) { await c.applyStatus(u, 'str', n); } },
  },
  nextBlock: {
    name: '磐石', glyph: '磐', buff: true, kind: 'stack',
    desc: (n) => `下回合开始时获得${n}点护体。`,
    hooks: { async turnStart(c, u, n) { delete u.st.nextBlock; await c.gainBlock(u, n); } },
  },
  nextEnergy: {
    name: '蓄灵', glyph: '灵', buff: true, kind: 'stack',
    desc: (n) => `下回合开始时获得${n}点灵力。`,
    hooks: { async turnStart(c, u, n) { delete u.st.nextEnergy; u.energy += n; c.fx.sync(); } },
  },
  nextDraw: {
    name: '灵觉', glyph: '觉', buff: true, kind: 'stack',
    desc: (n) => `下回合多抽${n}张牌。`,
  },
  fireShield: {
    name: '赤焰护体', glyph: '焰', buff: true, kind: 'round',
    desc: (n) => `直到你下回合开始，受到攻击时对攻击者施加${n}层灼烧。`,
    hooks: { async attacked(c, u, n, src) { if (src && src !== u) await c.applyStatus(src, 'burn', n, u); } },
  },
  // ---------- 敌人专属 ----------
  enrage: {
    name: '暴怒', glyph: '怒', buff: true, kind: 'stack',
    desc: (n) => `你每打出一张术法牌，它获得${n}层锋锐。`,
    hooks: { async playerCard(c, u, n, card, def) { if (def.type === 'skl') await c.applyStatus(u, 'str', n); } },
  },
  curl: {
    name: '蜷身', glyph: '蜷', buff: true, kind: 'stack',
    desc: (n) => `首次受到攻击伤害时获得${n}点护体。`,
    hooks: { async hpLost(c, u, n, loss, o) { if (o.attack) { delete u.st.curl; await c.gainBlock(u, n); } } },
  },
  wrath: {
    name: '不屈', glyph: '屈', buff: true, kind: 'stack',
    desc: (n) => `每受到一次攻击伤害，获得${n}层锋锐。`,
    hooks: { async hpLost(c, u, n, loss, o) { if (o.attack && u.alive) await c.applyStatus(u, 'str', n); } },
  },
  spikes: {
    name: '猬刺', glyph: '刺', buff: true, kind: 'stack',
    desc: (n) => `你每获得一次护体，受到${n}点伤害。`,
  },
  hex: {
    name: '惑心', glyph: '惑', debuff: true, kind: 'stack',
    desc: (n) => `每打出一张非攻击牌，将${n}张「杂念」放入抽牌堆。`,
  },
  shackle: {
    name: '缚灵', glyph: '缚', debuff: true, kind: 'dur',
    desc: (n) => `每回合少获得1点灵力，剩余${n}回合。`,
  },
  // ---------- 心诀（能力牌） ----------
  p_taibai: { name: '太白剑诀', glyph: '白', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时获得${n}层锋锐。`, hooks: { async turnStart(c, u, n) { await c.applyStatus(u, 'str', n); } } },
  p_jinshen: { name: '金身不坏', glyph: '坏', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时获得${n}层玄甲。`, hooks: { async turnStart(c, u, n) { await c.applyStatus(u, 'plated', n); } } },
  p_linhai: { name: '林海', glyph: '林', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时获得${n}层生机。`, hooks: { async turnStart(c, u, n) { await c.applyStatus(u, 'regen', n); } } },
  p_fusang: { name: '扶桑', glyph: '桑', buff: true, kind: 'flag', power: true, desc: () => '你的生机不再衰减。' },
  p_jianmu: { name: '建木', glyph: '建', buff: true, kind: 'flag', power: true, desc: () => '你打出的木属性牌必定触发相生。' },
  p_shangshan: { name: '上善若水', glyph: '善', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时多抽${n}张牌。` },
  p_chuanliu: {
    name: '川流不息', glyph: '川', buff: true, kind: 'flag', power: true,
    desc: (n) => `相生链断开时，抽${n}张牌并获得${n * 3}点护体。`,
    hooks: { async chainBreak(c, u, n) { await c.drawCards(n); await c.gainBlock(u, n * 3); } },
  },
  p_liaoyuan: {
    name: '燎原', glyph: '燎', buff: true, kind: 'flag', power: true,
    desc: (n) => `每次触发相生，对随机敌人造成${n}点伤害。`,
    hooks: { async sheng(c, u, n) { const e = c.randomEnemy(); if (e) await c.dealDamage(u, e, n, { el: 'fire', quick: true }); } },
  },
  p_sanmei: { name: '三昧真火', glyph: '昧', buff: true, kind: 'flag', power: true, desc: () => '敌人身上的灼烧不再衰减。' },
  p_houde: {
    name: '厚德载物', glyph: '德', buff: true, kind: 'flag', power: true,
    desc: (n) => `每次触发相生，获得${n}点护体。`,
    hooks: { async sheng(c, u, n) { await c.gainBlock(u, n); } },
  },
  p_budong: { name: '不动如山', glyph: '山', buff: true, kind: 'flag', power: true, desc: () => '你的护体不会在回合开始时清零。' },
  p_dimai: {
    name: '地脉', glyph: '脉', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当你从卡牌获得护体，对随机敌人造成${n}点伤害。`,
    hooks: { async blockGained(c, u, n) { const e = c.randomEnemy(); if (e) await c.dealDamage(u, e, n, { el: 'earth', quick: true }); } },
  },
  p_wudao: {
    name: '悟道', glyph: '悟', buff: true, kind: 'flag', power: true,
    desc: (n) => `每次五行归一，获得${n}层锋锐与${n}层坚韧。`,
    hooks: { async unity(c, u, n) { await c.applyStatus(u, 'str', n); await c.applyStatus(u, 'dex', n); } },
  },
  p_tianyan: {
    name: '天衍', glyph: '衍', buff: true, kind: 'flag', power: true,
    desc: (n) => `回合开始时，若相生链不为空，势+${n}。`,
    hooks: { async turnStart(c, u, n) { if (c.s.chain.last) { c.s.chain.n = Math.min(4, c.s.chain.n + n); c.fx.sync(); } } },
  },
  p_kurong: {
    name: '枯荣', glyph: '荣', buff: true, kind: 'flag', power: true,
    desc: (n) => (n > 1 ? `每当你回复生命，对随机敌人造成回复量${n}倍的伤害。` : '每当你回复生命，对随机敌人造成等量伤害。'),
    hooks: { async healed(c, u, n, got) { const e = c.randomEnemy(); if (e) await c.dealDamage(u, e, got * n, { el: 'wood', quick: true }); } },
  },
  p_niepan: {
    name: '涅槃', glyph: '槃', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当一张牌被消耗，对所有敌人造成${n}点伤害。`,
    hooks: {
      async exhaust(c, u, n) {
        for (const e of c.alive()) {
          await c.dealDamage(u, e, n, { el: 'fire', quick: true });
          if (c.s.over) return;
        }
      },
    },
  },
  p_zhoutian: {
    name: '周天', glyph: '周', buff: true, kind: 'flag', power: true,
    desc: (n) => `每次五行归一，抽牌堆中随机${n}张牌本场战斗费用变为0。`,
    hooks: {
      async unity(c, u, n) {
        const pool = c.s.draw.filter((card) => c.costOf(card) > 0);
        for (const card of c.rng.sample(pool, Math.min(n, pool.length))) card.costC = 0;
        c.fx.sync();
      },
    },
  },
  // 剑修
  swordInt: { name: '剑意', glyph: '意', buff: true, kind: 'stack', desc: (n) => `飞剑伤害+${n}。` },
  p_jianzhen: { name: '剑阵', glyph: '阵', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时召唤${n}柄飞剑。`, hooks: { async turnStart(c, u, n) { await c.addSwords(n); } } },
  p_jianxin: {
    name: '剑心通明', glyph: '心', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当飞剑斩击，获得${n}点护体。`,
    hooks: { async swordStrike(c, u, n) { await c.gainBlock(u, n); } },
  },
  p_jianwu: {
    name: '剑舞', glyph: '舞', buff: true, kind: 'flag', power: true,
    desc: (n) => `飞剑斩击后，有${Math.min(100, n)}%的几率再斩击一次。`,
    hooks: {
      // 追加的一斩不再连锁
      async swordStrike(c, u, n, target) {
        if (c.s.jianwu || !c.rng.chance(Math.min(100, n) / 100)) return;
        c.s.jianwu = true;
        try {
          await c.swordStrike(target);
        } finally {
          c.s.jianwu = false;
        }
      },
    },
  },
  // 丹修
  p_wenwu: { name: '文武火', glyph: '武', buff: true, kind: 'flag', power: true, desc: (n) => `回合开始时炉温+${n}。`, hooks: { async turnStart(c, u, n) { await c.addHeat(n); } } },
  p_danxin: { name: '丹心', glyph: '丹', buff: true, kind: 'flag', power: true, desc: () => '炸炉不再伤害你，且伤害+10。' },
  p_luhuo: {
    name: '炉火纯青', glyph: '青', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当炉温升高，获得${n}点护体。`,
    hooks: { async heatUp(c, u, n) { await c.gainBlock(u, n); } },
  },
  p_yaowang: {
    name: '药王', glyph: '药', buff: true, kind: 'flag', power: true,
    desc: (n) => `每打出一张灵丹，获得${n}点护体，炉温+1。`,
    hooks: { async cardPlayed(c, u, n, card, def) { if (def.pill) { await c.gainBlock(u, n); await c.addHeat(1); } } },
  },
  p_danhai: {
    name: '丹海', glyph: '海', buff: true, kind: 'flag', power: true,
    desc: (n) => `回合开始时炼成${n}颗随机灵丹。`,
    hooks: { async turnStart(c, u, n) { await c.brewPill(n); } },
  },
  // 灵修
  p_chunfeng: {
    name: '春风化雨', glyph: '春', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当灵种开花，抽${n}张牌。`,
    hooks: { async seedBloom(c, u, n) { await c.drawCards(n); } },
  },
  p_zhifan: {
    name: '枝繁叶茂', glyph: '枝', buff: true, kind: 'flag', power: true,
    desc: (n) => `回合开始时种下${n}颗随机灵种。`,
    hooks: { async turnStart(c, u, n) { for (let i = 0; i < n; i++) await c.plantSeed('random'); } },
  },
  p_genshen: {
    name: '根深蒂固', glyph: '根', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当灵种成长，获得${n}点护体。`,
    hooks: { async seedGrow(c, u, n) { await c.gainBlock(u, n); } },
  },
  p_luohong: {
    name: '落红', glyph: '红', buff: true, kind: 'flag', power: true,
    desc: (n) => `每当灵种开花，对所有敌人造成${n}点伤害。`,
    hooks: {
      async seedBloom(c, u, n) {
        for (const e of c.alive()) {
          await c.dealDamage(u, e, n, { el: 'wood', quick: true });
          if (c.s.over) return;
        }
      },
    },
  },
  p_bingdi: {
    name: '并蒂', glyph: '蒂', buff: true, kind: 'flag', power: true,
    desc: (n) => (n > 1 ? `每回合前${n}颗开花的灵种，效果结算两次。` : '每回合第一颗开花的灵种，效果结算两次。'),
    hooks: {
      async seedBloom(c, u, n, seed) {
        if ((c.s.tc.bingdi || 0) >= n) return;
        c.s.tc.bingdi = (c.s.tc.bingdi || 0) + 1;
        await c.bloomEffect(seed);
      },
    },
  },
};

export const statusName = (k) => STATUS[k]?.name || k;
export function statusDesc(k, n) {
  const d = STATUS[k];
  return d ? d.desc(n) : '';
}
