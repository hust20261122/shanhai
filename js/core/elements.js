// 五行：相生顺序 木→火→土→金→水→木；相克 木克土、土克水、水克火、火克金、金克木
export const ELS = ['wood', 'fire', 'earth', 'metal', 'water'];

export const EL = {
  wood: { key: 'wood', name: '木', color: '#3b7d55', deep: '#1f5134', light: '#a9d0b2', glow: '#6fd39a', tone: '角', desc: '生长 · 生机 · 荆棘' },
  fire: { key: 'fire', name: '火', color: '#c23c24', deep: '#7d1d10', light: '#f2a892', glow: '#ff7a4d', tone: '徵', desc: '灼烧 · 爆发 · 群攻' },
  earth: { key: 'earth', name: '土', color: '#a66b2a', deep: '#6b4114', light: '#e5c391', glow: '#e8a64a', tone: '宫', desc: '护体 · 坚韧 · 厚重' },
  metal: { key: 'metal', name: '金', color: '#a37c17', deep: '#614808', light: '#ecd890', glow: '#ffd75a', tone: '商', desc: '锋锐 · 破绽 · 连击' },
  water: { key: 'water', name: '水', color: '#2b5f92', deep: '#14365a', light: '#a3c2df', glow: '#5fb0ff', tone: '羽', desc: '抽牌 · 寒霜 · 控制' },
  none: { key: 'none', name: '无', color: '#5d5850', deep: '#2f2c27', light: '#cfc8bb', glow: '#e8e1d2', tone: '', desc: '不入五行' },
};

export const GEN = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
export const OVER = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };

// 生 el 的属性（母）
export const genBy = (el) => ELS.find((e) => GEN[e] === el);
// 克 el 的属性
export const overBy = (el) => ELS.find((e) => OVER[e] === el);
export const isEl = (el) => ELS.includes(el);
export const elName = (el) => (EL[el] || EL.none).name;
