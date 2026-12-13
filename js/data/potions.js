// 丹药：战斗中使用（部分可在地图上使用）
export const POTIONS = {
  huichun: { name: '回春丹', glyph: '春', color: '#5fa86f', rar: 'C', desc: '回复25%最大生命。', outside: true, async use(c) { await c.heal(c.s.p, Math.floor(c.s.p.maxHp * 0.25)); }, useOutside(run) { run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.25)); } },
  jingang: { name: '金刚丹', glyph: '刚', color: '#b48a2a', rar: 'C', desc: '获得14点护体。', async use(c) { await c.gainBlock(c.s.p, 14); } },
  dali: { name: '大力丸', glyph: '力', color: '#c0472f', rar: 'C', desc: '获得2层锋锐。', async use(c) { await c.applyStatus(c.s.p, 'str', 2); } },
  leihuo: { name: '雷火符', glyph: '雷', color: '#d4692a', rar: 'C', desc: '对所有敌人造成10点伤害。', async use(c) { for (const e of c.alive()) await c.dealDamage(c.s.p, e, 10, { el: 'none', quick: true }); } },
  qingxin: { name: '清心丹', glyph: '清', color: '#4f86b8', rar: 'C', desc: '抽3张牌。', async use(c) { await c.drawCards(3); } },
  juling: { name: '聚灵丹', glyph: '灵', color: '#7f6bb5', rar: 'C', desc: '获得2点灵力。', async use(c) { c.s.p.energy += 2; c.fx.sync(); } },
  hanbing: { name: '寒冰丹', glyph: '冰', color: '#6aa3cc', rar: 'C', target: 'enemy', desc: '对一名敌人施加3层寒霜。', async use(c, t) { await c.applyStatus(t, 'weak', 3, c.s.p); } },
  pozhang: { name: '破障丹', glyph: '破', color: '#9a5b3a', rar: 'C', target: 'enemy', desc: '对一名敌人施加3层破绽。', async use(c, t) { await c.applyStatus(t, 'vuln', 3, c.s.p); } },
  huodu: { name: '火毒散', glyph: '毒', color: '#b8452a', rar: 'U', target: 'enemy', desc: '对一名敌人施加8层灼烧。', async use(c, t) { await c.applyStatus(t, 'burn', 8, c.s.p); } },
  dundi: { name: '遁地符', glyph: '遁', color: '#8a7550', rar: 'U', desc: '逃离一场非首领战斗（没有奖励）。', canUse: (c) => c.s.kind !== 'boss', async use(c) { await c.fx.toast?.('遁地而走'); c.end('escape'); } },
  wuxing: { name: '五行丹', glyph: '五', color: '#c49a32', rar: 'U', desc: '本回合你打出的牌必定触发相生。', async use(c) { c.s.tc.allSheng = true; c.fx.sync(); } },
  jinshen: { name: '金身丹', glyph: '金', color: '#d0a640', rar: 'U', desc: '获得2层金身。', async use(c) { await c.applyStatus(c.s.p, 'artifact', 2); } },
  qiling: { name: '启灵丹', glyph: '启', color: '#5d9a8e', rar: 'U', desc: '势+2（最多4）。若相生链为空，以随机属性开启。', async use(c) { const ch = c.s.chain; if (!ch.last) ch.last = c.rng.pick(['wood', 'fire', 'earth', 'metal', 'water']); ch.n = Math.min(4, Math.max(1, ch.n) + 2); c.fx.sync(); } },
  huadie: {
    name: '化蝶散', glyph: '蝶', color: '#a777b5', rar: 'U', desc: '从抽牌堆中选择一张牌放入手牌。',
    async use(c) { const [card] = await c.choose(c.s.draw.slice(), { prompt: '选择一张牌放入手牌' }); if (card) await c.moveToHand(card, c.s.draw); },
  },
  jiuzhuan: { name: '九转金丹', glyph: '丹', color: '#e0b030', rar: 'R', desc: '最大生命+5，并回复30%最大生命。', outside: true, async use(c) { c.s.p.maxHp += 5; await c.heal(c.s.p, Math.floor(c.s.p.maxHp * 0.3)); }, useOutside(run) { run.maxHp += 5; run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3)); } },
  liliang: { name: '力拔散', glyph: '拔', color: '#a8402c', rar: 'R', desc: '获得4层锋锐与2层坚韧。', async use(c) { await c.applyStatus(c.s.p, 'str', 4); await c.applyStatus(c.s.p, 'dex', 2); } },
};

export const potionPool = (rar) => Object.keys(POTIONS).filter((k) => POTIONS[k].rar === rar);
