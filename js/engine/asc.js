// 天劫（难度）：逐级累加
export const ASC_DESC = [
  '凡人之躯，初入山海。',
  '一重天劫：大妖出没更加频繁。',
  '二重天劫：妖兽生命+10%。',
  '三重天劫：大妖生命+10%。',
  '四重天劫：首领生命+10%。',
  '五重天劫：洞府打坐只回复20%生命。',
  '六重天劫：起始生命-6。',
  '七重天劫：妖兽伤害+10%。',
  '八重天劫：起始牌组附带一张「心魔」。',
  '九重天劫：金币收益-20%。',
  '十重天劫：击败首领后不再回复生命。',
];
export const MAX_ASC = 10;

export function ascMods(a = 0) {
  return {
    eliteMore: a >= 1,
    normalHp: a >= 2 ? 1.1 : 1,
    eliteHp: a >= 3 ? 1.1 : 1,
    bossHp: a >= 4 ? 1.1 : 1,
    restHeal: a >= 5 ? 0.2 : 0.3,
    startHpLoss: a >= 6 ? 6 : 0,
    enemyDmg: a >= 7 ? 1.1 : 1,
    enemyBlock: 1,
    curse: a >= 8,
    gold: a >= 9 ? 0.8 : 1,
    bossHeal: a >= 10 ? 0 : 0.75,
  };
}
