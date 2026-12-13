// 地图生成：每卷抽一种「形制」（层数、列数、路数、走法各不相同）和一种「异象」，路径不交叉
import { RNG } from '../core/rng.js';
import { ELS } from '../core/elements.js';
import { ascMods } from './asc.js';
import { OMENS } from '../data/omens.js';

export const ROWS = 12; // 旧存档的默认值
export const COLS = 7;

// 形制：rows 层数范围、cols 列数、paths 路数；split 前半程左右两路互不相通；wander 每步换列的倾向
export const LAYOUTS = {
  fenghui: { name: '峰回', desc: '山路回环，岔口最多', rows: [12, 13], cols: 7, paths: 6 },
  xiagu: { name: '峡谷', desc: '两壁夹峙，路窄而险，大妖更多', rows: [13, 14], cols: 5, paths: 5, w: { elite: 1.3, event: 0.85 } },
  pingye: { name: '平野', desc: '一望开阔，路短而歧路多', rows: [10, 11], cols: 7, paths: 7, wander: 0.8 },
  shuangqi: { name: '双歧', desc: '左右两路各自成行，行至中途方才相会', rows: [12, 13], cols: 7, paths: 6, split: true },
  changhe: { name: '长河', desc: '沿河而行，路长弯少，奇遇与坊市沿途而设', rows: [14, 15], cols: 6, paths: 5, wander: 0.35, w: { event: 1.25, shop: 1.3 } },
};

export function genMap(run, act) {
  const rng = new RNG(run.rng, 'map');
  const am = ascMods(run.asc);
  // 形制与异象：同一卷里不与上一卷重复
  const prev = run.map || {};
  const layoutKey = rng.pick(Object.keys(LAYOUTS).filter((k) => k !== prev.layout));
  const L = LAYOUTS[layoutKey];
  const omen = rng.pick(Object.keys(OMENS).filter((k) => k !== prev.omen));
  const O = OMENS[omen];
  const omenEl = O.bias ? rng.pick(ELS) : null;
  const ROWS = L.rows[0] + rng.int(L.rows[1] - L.rows[0] + 1);
  const COLS = L.cols;
  const mid = Math.floor(COLS / 2);
  // 秘藏不再固定在第 7 层：在中段随机一层
  const tLo = Math.max(4, Math.floor(ROWS * 0.4)),
    tHi = Math.max(tLo, Math.min(ROWS - 5, Math.ceil(ROWS * 0.58)));
  const treasureRow = rng.range(tLo, tHi);
  const mergeRow = treasureRow; // 双歧：两路在秘藏处相会

  const nodes = {};
  const edge = new Set();
  const id = (r, c) => `${r}-${c}`;
  const get = (r, c) => (nodes[id(r, c)] ||= { id: id(r, c), r, c, type: null, next: [], prev: [] });
  const crosses = (r, c, nc) => {
    if (nc === c + 1) return edge.has(`${r},${c + 1}>${r + 1},${c}`);
    if (nc === c - 1) return edge.has(`${r},${c - 1}>${r + 1},${c}`);
    return false;
  };
  const side = (p) => (p < L.paths / 2 ? 0 : 1);
  const inSide = (p, r, x) => !L.split || r + 1 >= mergeRow || (side(p) === 0 ? x < mid : x > mid);
  let firstStart = -1;
  for (let p = 0; p < L.paths; p++) {
    let c;
    if (L.split) c = side(p) === 0 ? rng.int(mid) : mid + 1 + rng.int(COLS - mid - 1);
    else {
      c = rng.int(COLS);
      if (p === 1) while (c === firstStart) c = rng.int(COLS);
    }
    if (p === 0) firstStart = c;
    for (let r = 0; r < ROWS; r++) {
      const n = get(r, c);
      if (r === ROWS - 1) break;
      let opts = [c - 1, c, c + 1].filter((x) => x >= 0 && x < COLS && !crosses(r, c, x) && inSide(p, r, x));
      if (!opts.length) opts = [c];
      // wander 小于 1：更爱直走（长河）；大于 1：更爱拐弯
      const wander = L.wander ?? 1;
      const nc = rng.weighted(opts.map((x) => [x, x === c ? 1 : wander]));
      const key = `${r},${c}>${r + 1},${nc}`;
      if (!edge.has(key)) {
        edge.add(key);
        n.next.push(id(r + 1, nc));
        get(r + 1, nc).prev.push(n.id);
      }
      c = nc;
    }
  }
  // 节点类型
  const order = Object.values(nodes).sort((a, b) => a.r - b.r || a.c - b.c);
  const eliteW = am.eliteMore ? 16 : 11;
  const mul = (t) => (L.w?.[t] ?? 1) * (O.w?.[t] ?? 1);
  // 宝气：另一处秘藏落在秘藏层之后的半程
  const extraRow = O.extraTreasure ? rng.range(Math.min(ROWS - 3, treasureRow + 2), ROWS - 3) : -1;
  for (const n of order) {
    if (n.r === 0) n.type = 'fight';
    else if (n.r === ROWS - 1) n.type = 'rest';
    else if (n.r === treasureRow) n.type = 'treasure';
    else {
      const parents = n.prev.map((p) => nodes[p].type);
      const table = [
        ['fight', 45 * mul('fight')],
        ['event', 19 * mul('event')],
        ['mystery', n.r >= 2 ? 5 * mul('mystery') : 0],
        ['elite', n.r >= 4 ? eliteW * mul('elite') : 0],
        ['rest', n.r >= 4 && n.r !== ROWS - 2 ? 11 * mul('rest') : 0],
        ['shop', n.r >= 2 ? 7 * mul('shop') : 0],
      ].map(([t, w]) => [t, ['elite', 'rest', 'shop'].includes(t) && parents.includes(t) ? 0 : w]);
      n.type = rng.weighted(table);
    }
  }
  if (extraRow > 0) {
    const cands = order.filter((n) => n.r === extraRow && ['fight', 'event', 'mystery'].includes(n.type));
    const pick = rng.pick(cands);
    if (pick) pick.type = 'treasure';
  }
  // 至少一个坊市
  if (!order.some((n) => n.type === 'shop')) {
    const cands = order.filter((n) => n.r >= 3 && n.r <= ROWS - 3 && n.r !== treasureRow && ['fight', 'event'].includes(n.type));
    const pick = rng.pick(cands);
    if (pick) pick.type = 'shop';
  }
  // 布局坐标（0..1），带少许抖动
  for (const n of order) {
    n.x = (n.c + 0.5) / COLS + (rng.next() - 0.5) * (0.42 / COLS);
    n.y = n.r / ROWS + (rng.next() - 0.5) * 0.012;
  }
  return { act, nodes, rows: ROWS, cols: COLS, layout: layoutKey, omen, omenEl, boss: null, bossVar: null };
}

export function startNodes(map) {
  return Object.values(map.nodes).filter((n) => n.r === 0);
}
