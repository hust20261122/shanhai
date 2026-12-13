// 地图生成：12 层 + 首领，7 列，路径不交叉
import { RNG } from '../core/rng.js';
import { ascMods } from './asc.js';

export const ROWS = 12;
export const COLS = 7;

export function genMap(run, act) {
  const rng = new RNG(run.rng, 'map');
  const am = ascMods(run.asc);
  const nodes = {};
  const edge = new Set();
  const id = (r, c) => `${r}-${c}`;
  const get = (r, c) => (nodes[id(r, c)] ||= { id: id(r, c), r, c, type: null, next: [], prev: [] });
  const crosses = (r, c, nc) => {
    if (nc === c + 1) return edge.has(`${r},${c + 1}>${r + 1},${c}`);
    if (nc === c - 1) return edge.has(`${r},${c - 1}>${r + 1},${c}`);
    return false;
  };
  const paths = 6;
  let firstStart = -1;
  for (let p = 0; p < paths; p++) {
    let c = rng.int(COLS);
    if (p === 1) while (c === firstStart) c = rng.int(COLS);
    if (p === 0) firstStart = c;
    for (let r = 0; r < ROWS; r++) {
      const n = get(r, c);
      if (r === ROWS - 1) break;
      let opts = [c - 1, c, c + 1].filter((x) => x >= 0 && x < COLS && !crosses(r, c, x));
      if (!opts.length) opts = [c];
      const nc = rng.pick(opts);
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
  for (const n of order) {
    if (n.r === 0) n.type = 'fight';
    else if (n.r === ROWS - 1) n.type = 'rest';
    else if (n.r === 6) n.type = 'treasure';
    else {
      const parents = n.prev.map((p) => nodes[p].type);
      const table = [
        ['fight', 45],
        ['event', 22],
        ['elite', n.r >= 4 ? eliteW : 0],
        ['rest', n.r >= 4 && n.r !== ROWS - 2 ? 11 : 0],
        ['shop', n.r >= 2 ? 7 : 0],
      ].map(([t, w]) => [t, ['elite', 'rest', 'shop'].includes(t) && parents.includes(t) ? 0 : w]);
      n.type = rng.weighted(table);
    }
  }
  // 至少一个坊市
  if (!order.some((n) => n.type === 'shop')) {
    const cands = order.filter((n) => n.r >= 3 && n.r <= 9 && ['fight', 'event'].includes(n.type));
    const pick = rng.pick(cands);
    if (pick) pick.type = 'shop';
  }
  // 布局坐标（0..1），带少许抖动
  for (const n of order) {
    n.x = (n.c + 0.5) / COLS + (rng.next() - 0.5) * 0.06;
    n.y = n.r / ROWS + (rng.next() - 0.5) * 0.012;
  }
  return { act, nodes, rows: ROWS, boss: null };
}

export function startNodes(map) {
  return Object.values(map.nodes).filter((n) => n.r === 0);
}
