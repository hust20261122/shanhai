// 卡牌效果 DSL：每个效果同时提供 text(x)（生成描述）与 run(x)（结算）。
// x = { c: Combat|null, card, def, up, target, sheng, n(势), X, el, upPreview }
import { STATUS } from './statuses.js';
import { EL } from '../core/elements.js';

// 取数值：b 基础，u 升级后；都可以是函数 (x) => number
export function val(x, b, u) {
  const v = x.up ? (u ?? b) : b;
  return typeof v === 'function' ? v(x) : v;
}
function refVal(x, b, u) {
  // 用于比较着色：升级预览时以未升级数值为参照
  if (x.upPreview) {
    const v = b;
    return typeof v === 'function' ? v({ ...x, up: false }) : v;
  }
  return val(x, b, u);
}

export const num = (n, ref) => `<b class="n${ref != null && n > ref ? ' up' : ref != null && n < ref ? ' dn' : ''}">${n}</b>`;
export const kw = (name) => `<em class="kw">${name}</em>`;
// 图标化描述：一枚「图标 + 数字」的小签（图标由 CSS 绘制）。返回 null 的效果仍用文字
// 伤害、护体、抽牌这类一看就懂的用图标；状态与流派机制（飞剑、炉温、成长）图标难猜，直接写名字（label）
export const chip = (k, n, extra = '', cls = '', inner = '', label = '') =>
  `<span class="chip k-${k}${cls ? ' ' + cls : ''}${label ? ' lb' : ''}">${label ? `<i class="cl">${label}</i>` : `<i class="ci">${inner}</i>`}${n}${extra}</span>`;
export const cardRef = (name) => `<em class="cref">「${name}」</em>`;

const sName = (k) => kw(STATUS[k]?.name || k);

// 牌面上的公式值（如「20+本回合抽牌数×3」）：基数留在签里，变量部分另起一小行；没有基数时整条公式小字写在签里
function formulaChip(k, L, tags = '') {
  const m = L.match(/^(\d+)\+(.+)$/);
  if (m) return chip(k, `<b class="n">${m[1]}</b>`, tags) + `<span class="fm">+${m[2]}</span>`;
  return chip(k, `<small class="fm-in">${L}</small>`, tags);
}

// ---------- 伤害 ----------
// o: { hits:[b,u], all, rand, pierce, label, strMult, el, noCalc }
export function dmg(b, u, o = {}) {
  return {
    t: 'dmg',
    target: o.all ? 'all' : o.rand ? 'rand' : 'enemy',
    text(x) {
      const hits = o.hits ? val(x, o.hits[0], o.hits[1]) : 1;
      const pre = o.all ? '对所有敌人' : o.rand ? '对随机敌人' : '';
      if (!x.c && o.labelFull) return typeof o.labelFull === 'function' ? o.labelFull(x) : o.labelFull;
      let core;
      if (!x.c && o.label) {
        core = `<b class="n">${typeof o.label === 'function' ? o.label(x) : o.label}</b>`;
      } else {
        const base = val(x, b, u);
        const shown = x.c && !o.noCalc ? x.c.previewAttack(x, base, o) : base;
        core = num(shown, x.c ? base : refVal(x, b, u));
      }
      return `${pre}造成${core}点伤害${hits > 1 ? `${num(hits, o.hits ? refVal(x, o.hits[0], o.hits[1]) : hits)}次` : ''}${o.pierce ? '（无视护体）' : ''}`;
    },
    chip(x) {
      if (!x.c && o.labelFull) return null;
      const hits = o.hits ? val(x, o.hits[0], o.hits[1]) : 1;
      const tags = (hits > 1 ? `<small>×${hits}</small>` : '') + (o.all ? '<u>全</u>' : o.rand ? '<u>随</u>' : '') + (o.pierce ? '<u>穿</u>' : '');
      if (!x.c && o.label) return formulaChip('dmg', typeof o.label === 'function' ? o.label(x) : o.label, tags);
      const base = val(x, b, u);
      return chip('dmg', num(x.c && !o.noCalc ? x.c.previewAttack(x, base, o) : base, x.c ? base : refVal(x, b, u)), tags);
    },
    async run(x) {
      const hits = o.hits ? val(x, o.hits[0], o.hits[1]) : 1;
      for (let i = 0; i < hits; i++) {
        if (x.c.s.over) return;
        const base = val(x, b, u); // 每击重新取值（动态伤害）
        if (o.all) await x.c.attackAll(x, base, o);
        else if (o.rand) await x.c.attackRandom(x, base, o);
        else await x.c.attack(x, x.target, base, o);
      }
    },
  };
}

// ---------- 护体 ----------
export function blk(b, u, o = {}) {
  return {
    t: 'blk',
    target: 'self',
    text(x) {
      if (!x.c && o.label) return `获得<b class="n">${typeof o.label === 'function' ? o.label(x) : o.label}</b>点${kw('护体')}`;
      const base = val(x, b, u);
      const shown = x.c ? x.c.previewBlock(base) : base;
      return `获得${num(shown, x.c ? base : refVal(x, b, u))}点${kw('护体')}`;
    },
    chip(x) {
      if (!x.c && o.label) return formulaChip('blk', typeof o.label === 'function' ? o.label(x) : o.label);
      const base = val(x, b, u);
      return chip('blk', num(x.c ? x.c.previewBlock(base) : base, x.c ? base : refVal(x, b, u)));
    },
    async run(x) {
      await x.c.gainBlock(x.c.s.p, val(x, b, u), { card: x.card });
    },
  };
}

// ---------- 状态 ----------
// who: 'target' | 'all' | 'rand' | 'self'
export function apply(key, b, u, who = 'target') {
  return {
    t: 'status',
    target: who === 'target' ? 'enemy' : who,
    text(x) {
      const n = val(x, b, u);
      const ns = num(n, refVal(x, b, u));
      if (STATUS[key]?.power) return `${sName(key)}：${STATUS[key].desc(n)}`.replace(/。$/, '');
      if (who === 'self') return `获得${ns}层${sName(key)}`;
      if (who === 'all') return `对所有敌人施加${ns}层${sName(key)}`;
      if (who === 'rand') return `对随机敌人施加${ns}层${sName(key)}`;
      return `施加${ns}层${sName(key)}`;
    },
    chip(x) {
      const S = STATUS[key];
      if (!S || S.power) return null;
      const ns = num(val(x, b, u), refVal(x, b, u));
      const tag = who === 'all' ? '<u>全</u>' : who === 'rand' ? '<u>随</u>' : '';
      return chip('st', ns, tag, `s-${key} ${S.debuff ? 'debuff' : 'buff'}`, '', S.name);
    },
    async run(x) {
      const n = val(x, b, u);
      const c = x.c;
      if (who === 'self') return c.applyStatus(c.s.p, key, n, c.s.p);
      if (who === 'all') {
        for (const e of c.alive()) await c.applyStatus(e, key, n, c.s.p);
        return;
      }
      if (who === 'rand') {
        const e = c.randomEnemy();
        if (e) await c.applyStatus(e, key, n, c.s.p);
        return;
      }
      if (x.target && x.target.alive) await c.applyStatus(x.target, key, n, c.s.p);
    },
  };
}
export const gain = (key, b, u) => apply(key, b, u, 'self');

// ---------- 其它常用 ----------
export function draw(b, u) {
  return {
    t: 'draw',
    text: (x) => (val(x, b, u) > 0 ? `抽${num(val(x, b, u), refVal(x, b, u))}张牌` : ''),
    chip: (x) => (val(x, b, u) > 0 ? chip('draw', num(val(x, b, u), refVal(x, b, u))) : ''),
    run: (x) => (val(x, b, u) > 0 ? x.c.drawCards(val(x, b, u)) : null),
  };
}
export function energy(b, u) {
  return {
    t: 'energy',
    text: (x) => `获得${num(val(x, b, u), refVal(x, b, u))}点${kw('灵力')}`,
    chip: (x) => chip('energy', num(val(x, b, u), refVal(x, b, u))),
    async run(x) {
      x.c.s.p.energy += val(x, b, u);
      await x.c.fx.energy?.(val(x, b, u));
      x.c.fx.sync();
    },
  };
}
export function heal(b, u) {
  return {
    t: 'heal',
    text: (x) => `回复${num(val(x, b, u), refVal(x, b, u))}点生命`,
    chip: (x) => chip('heal', num(val(x, b, u), refVal(x, b, u))),
    run: (x) => x.c.heal(x.c.s.p, val(x, b, u)),
  };
}
export function loseHp(b, u) {
  return {
    t: 'lose',
    text: (x) => `失去${num(val(x, b, u), refVal(x, b, u))}点生命`,
    chip: (x) => chip('lose', '-' + num(val(x, b, u), refVal(x, b, u))),
    run: (x) => x.c.loseHp(x.c.s.p, val(x, b, u)),
  };
}
export function addCard(id, where = 'hand', b = 1, u, o = {}) {
  const whereName = { hand: '手牌', draw: '抽牌堆', discard: '弃牌堆' }[where];
  return {
    t: 'add',
    text(x) {
      const n = val(x, b, u);
      const d = x.cards?.[id];
      const nm = d ? d.name : id;
      return `将${n > 1 ? num(n, refVal(x, b, u)) + '张' : '一张'}${o.up ? '升级的' : ''}${cardRef(nm)}加入${whereName}`;
    },
    run: (x) => x.c.addCards(id, where, val(x, b, u), o),
  };
}
// 剑修
export function swords(b, u) {
  return {
    t: 'swords',
    text: (x) => `召唤${num(val(x, b, u), refVal(x, b, u))}柄${kw('飞剑')}`,
    chip: (x) => chip('swords', '+' + num(val(x, b, u), refVal(x, b, u)), '', '', '', '飞剑'),
    run: (x) => x.c.addSwords(val(x, b, u)),
  };
}
// 丹修
export function heat(b, u) {
  return {
    t: 'heat',
    text: (x) => `${kw('炉温')}+${num(val(x, b, u), refVal(x, b, u))}`,
    chip: (x) => chip('heat', '+' + num(val(x, b, u), refVal(x, b, u)), '', '', '', '炉温'),
    run: (x) => x.c.addHeat(val(x, b, u)),
  };
}
// 灵修
export function plant(seedId, b = 1, u) {
  return {
    t: 'plant',
    text(x) {
      const n = val(x, b, u);
      const nm = seedId === 'random' ? '随机灵种' : x.seeds?.[seedId]?.name || seedId;
      return `种下${n > 1 ? num(n, refVal(x, b, u)) + '颗' : ''}${kw(nm === '随机灵种' ? '灵种' : nm)}${nm === '随机灵种' ? '（随机）' : ''}`;
    },
    chip(x) {
      const n = val(x, b, u);
      const sd = seedId === 'random' ? null : x.seeds?.[seedId];
      return chip('plant', `<span class="cn">${sd ? sd.name : '随机'}</span>`, n > 1 ? `<small>×${n}</small>` : '', sd ? `el-${sd.el || 'wood'}` : '');
    },
    async run(x) {
      for (let i = 0; i < val(x, b, u); i++) await x.c.plantSeed(seedId);
    },
  };
}
export function growAll(b, u) {
  return {
    t: 'grow',
    text: (x) => `所有${kw('灵种')}${kw('成长')}${num(val(x, b, u), refVal(x, b, u))}`,
    chip: (x) => chip('grow', '+' + num(val(x, b, u), refVal(x, b, u)), '<u>全</u>', '', '', '成长'),
    run: (x) => x.c.growAll(val(x, b, u)),
  };
}
// 自定义：text 可以是字符串或 (x) => string
export function custom(text, run, o = {}) {
  return { t: 'custom', target: o.target, text: typeof text === 'function' ? text : () => text, run };
}

// ---------- 关键词释义（用于卡牌放大时的提示） ----------
export const KEYWORDS = {
  护体: '抵挡等量伤害。你的护体在你的回合开始时清零。',
  灵力: '打出卡牌消耗的能量，每回合开始时回满（默认 3 点）。',
  相生: '木→火→土→金→水→木。上一张牌的属性生此牌的属性时（如先打木牌、再打火牌）即为相生：额外结算牌上「木生」「火生」等标记后的效果，势+1。',
  生: '相生时额外结算的效果。上一张牌的属性生此牌的属性时触发（木生火、火生土、土生金、金生水、水生木）。',
  势: '每次相生攒一点势，整场战斗累积，不相生也不会扣。势满 5 点触发五行归一。',
  五行归一: '势满 5 点时触发：获得 1 点灵力、抽 1 张牌，并对所有敌人造成 10 点伤害，然后势归零重新攒。',
  克制: '木克土、土克水、水克火、火克金、金克木。以克制敌人属性的牌攻击，伤害+50%。',
  消耗: '打出后移出本场战斗。',
  保留: '回合结束时不会被弃置。',
  虚无: '回合结束时若仍在手牌中，则被消耗。',
  固有: '战斗开始时必定在起手牌中。',
  不能打出: '此牌无法被打出。',
  飞剑: '剑修的本命飞剑。你的回合结束时，每柄飞剑斩击一名随机敌人，造成 3 点金属性伤害（受剑意加成）。最多 10 柄。',
  炉温: '丹修的丹炉温度（0–10）。每打出一张火属性牌，炉温+1。回合结束时炉温达到 10 则炸炉。',
  炸炉: '对所有敌人造成 20 点伤害，自己受到 5 点伤害，炉温归零。',
  灵丹: '0 费、打出后消耗的丹药牌，由开炉炼成。',
  灵种: '灵修种下的灵种，最多 4 颗。每回合开始时成长 1，成长满后开花，结算其效果。种满时再种，最早的一颗立即开花。',
  成长: '灵种的成长进度推进。成长满后开花。',
  开花: '灵种结算其效果后消失。',
  荆棘种: '成长 3 后开花：对所有敌人造成 10 点伤害。',
  灵芝: '成长 3 后开花：回复 6 点生命，抽 1 张牌。',
  铁桦: '成长 2 后开花：获得 12 点护体。',
  青莲: '成长 3 后开花：获得 2 点灵力。',
  扶摇藤: '成长 2 后开花：抽 2 张牌。',
  雪莲: '成长 3 后开花：对所有敌人施加 2 层寒霜，回复 3 点生命。',
  噬魂花: '成长 4 后开花：对随机敌人造成 30 点伤害。',
};
// 把状态也加入关键词
for (const [, d] of Object.entries(STATUS)) {
  if (!KEYWORDS[d.name]) KEYWORDS[d.name] = d.desc('X').replace(/剩余X回合。?/, '持续若干回合。');
}

export const TYPE_NAME = { atk: '攻伐', skl: '术法', pow: '心诀', sts: '杂念', cur: '心魔' };
export const TYPE_SHORT = { atk: '攻', skl: '术', pow: '诀', sts: '念', cur: '魔' };
export const RARITY_NAME = { S: '起始', C: '凡品', U: '灵品', R: '仙品', X: '特殊' };
export { EL };
