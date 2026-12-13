// 卷中异象、妖兽异变：让每一卷、每一场仗都不一样
import { ENEMIES } from './enemies.js';
import { EL, overBy } from '../core/elements.js';

// 异象：每卷开卷时抽一种。w：地图节点权重倍率；rmods：本卷生效的局内修正
export const OMENS = {
  yaowu: { name: '妖雾', desc: '云雾遮路：许多路途在踏入之前看不清', w: { mystery: 3.2 } },
  lingmai: { name: '灵脉', desc: '地气充盈：洞府打坐回复的生命 +50%', w: { rest: 1.25 }, rmods: { restHeal: (v) => v * 1.5 } },
  shouchao: { name: '兽潮', desc: '群兽出没：妖兽更多，战斗所得金币 +50%', w: { fight: 1.35, event: 0.8 }, rmods: { combatGold: (v) => Math.round(v * 1.5) } },
  xiongxing: { name: '凶星', desc: '凶星照命：大妖更多，击败大妖多得 25 金', w: { elite: 1.7 }, eliteGold: 25 },
  xianshi: { name: '仙市', desc: '仙人开市：坊市更多，货价八五折', w: { shop: 2.4 }, rmods: { shopPrice: (v) => v * 0.85 } },
  yize: { name: '遗泽', desc: '古修遗迹遍地：奇遇更多', w: { event: 1.7, fight: 0.85 } },
  baoqi: { name: '宝气', desc: '宝气冲霄：中途另有一处秘藏', extraTreasure: true },
  yibian: { name: '异变', desc: '群妖异变：异变妖兽大增，击败它们多得金币', variant: 2.2 },
  // 五行偏盛：抽中时再定是哪一行，存在 map.omenEl
  pian: { name: '偏盛', desc: '', bias: true },
};
export function omenInfo(map) {
  const o = map && OMENS[map.omen];
  if (!o) return null;
  if (!o.bias) return { name: o.name, desc: o.desc };
  const el = map.omenEl;
  const k = overBy(el);
  return { name: `${EL[el].name}气偏盛`, desc: `本卷妖兽多化为${EL[el].name}属，${EL[k].name}属攻击正克之`, el };
}

// 妖兽词缀：数值按卷递增 [卷一, 卷二, 卷三]
export const AFFIX = {
  ju: { name: '巨', desc: '体型巨大：生命 +35%', hp: 1.35 },
  ji: { name: '棘', desc: '周身荆棘：受到攻击时反伤', st: { thorns: [2, 3, 4] } },
  yu: { name: '愈', desc: '伤口自愈：每回合结束回复生命（逐回合减弱）', st: { regen: [5, 7, 9] } },
  kuang: { name: '狂', desc: '狂性大发：攻击伤害提高', st: { str: [1, 2, 3] } },
  jia: { name: '甲', desc: '鳞甲坚厚：每回合结束获得护体，被击中后减弱', st: { plated: [4, 6, 8] } },
};
export const AFFIX_GOLD = [0, 8, 12, 16]; // 每只带词缀的妖兽多给的金币（按卷）

// 五行异变的名字前缀
export const EL_PRE = { wood: '青', fire: '赤', earth: '黄', metal: '白', water: '玄' };

// 带异变的名字：巨赤·狸力
export function variantName(id, v) {
  const d = ENEMIES[id];
  if (!d) return id;
  let p = '';
  if (v?.af && AFFIX[v.af]) p += AFFIX[v.af].name;
  if (v?.el && v.el !== d.el && EL_PRE[v.el]) p += EL_PRE[v.el];
  return p ? `${p}·${d.name}` : d.name;
}
export const enemyName = (e) => variantName(e.id, e.v);
// 异变说明（悬停提示用）
export function variantNote(id, v) {
  if (!v) return '';
  const d = ENEMIES[id];
  const out = [];
  if (v.el && v.el !== d?.el) out.push(`五行异变：本为${EL[d.el]?.name || '无'}属，化为${EL[v.el].name}属`);
  if (v.af && AFFIX[v.af]) out.push(`「${AFFIX[v.af].name}」${AFFIX[v.af].desc}`);
  return out.join('；');
}
