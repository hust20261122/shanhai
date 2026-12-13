// 妖兽数据：取材自《山海经》等古籍（公有领域）。
// moves: { key: { name, i: 意图类型, dmg, hits, block, debuff, self, allies, heal, cards:[[id,where,n]], run } }
// ai(c, e, rng) → 下一招的 key；e.hist 为已决定过的招式序列
const last = (e, n = 1) => e.hist[e.hist.length - n];
const twice = (e, k) => last(e) === k && last(e, 2) === k;
const turnNo = (e) => e.hist.length; // 即将决定的是第几招（从 0 开始）
function wt(rng, e, table, noRepeat = [], max2 = true) {
  let opts = table.filter(([k]) => !(noRepeat.includes(k) && last(e) === k) && !(max2 && twice(e, k)));
  if (!opts.length) opts = table;
  return rng.weighted(opts);
}
const cyc = (...keys) => (c, e) => keys[turnNo(e) % keys.length];

export const ENEMIES = {
  // =================================================================
  // 卷一 · 青丘
  // =================================================================
  lili: {
    name: '狸力', el: 'earth', hp: [38, 42], glyph: '狸', size: 1,
    lore: '有兽焉，其状如豚，有距，其音如狗吠，其名曰狸力，见则其县多土功。——《南山经》',
    moves: {
      gong: { name: '拱击', i: 'atk', dmg: 9 },
      jue: { name: '掘土', i: 'atkdef', dmg: 4, block: 7 },
    },
    ai: (c, e, rng) => wt(rng, e, [['gong', 55], ['jue', 45]]),
  },
  chiru: {
    name: '赤鱬', el: 'water', hp: [17, 21], glyph: '鱬', size: 0.8,
    lore: '其中多赤鱬，其状如鱼而人面，其音如鸳鸯，食之不疥。——《南山经》',
    moves: {
      jian: { name: '水箭', i: 'atk', dmg: 5 },
      mo: { name: '吐沫', i: 'atkdebuff', dmg: 3, debuff: { weak: 1 } },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? rng.pick(['jian', 'mo']) : last(e) === 'mo' ? 'jian' : wt(rng, e, [['jian', 60], ['mo', 40]])),
  },
  xingxing: {
    name: '狌狌', el: 'wood', hp: [40, 44], glyph: '狌', size: 1,
    lore: '有兽焉，其状如禺而白耳，伏行人走，其名曰狌狌，食之善走。——《南山经》',
    moves: {
      nao: { name: '嬉闹', i: 'atk', dmg: 3, hits: 2 },
      xiao: { name: '啸聚', i: 'buff', self: { str: 2 } },
      pu: { name: '扑击', i: 'atk', dmg: 8 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'xiao' : wt(rng, e, [['nao', 40], ['pu', 40], ['xiao', 20]], ['xiao'])),
  },
  xiaoyang: {
    name: '枭阳', el: 'earth', hp: [20, 24], glyph: '枭', size: 0.85,
    lore: '枭阳国在北朐之西，其为人人面长唇，黑身有毛，反踵，见人笑亦笑。——《海内南经》',
    moves: {
      xiao: { name: '怪笑', i: 'atkdebuff', dmg: 3, debuff: { vuln: 1 } },
      zhua: { name: '抓挠', i: 'atk', dmg: 6 },
    },
    ai: (c, e, rng) => wt(rng, e, [['xiao', 35], ['zhua', 65]], ['xiao']),
  },
  lushu: {
    name: '鹿蜀', el: 'wood', hp: [52, 56], glyph: '鹿', size: 1.1,
    lore: '有兽焉，其状如马而白首，其文如虎而赤尾，其音如谣，其名曰鹿蜀。——《南山经》',
    moves: {
      zhuang: { name: '冲撞', i: 'atk', dmg: 12 },
      yao: { name: '谣歌', i: 'def', block: 9, self: { regen: 3 } },
      ti: { name: '踏蹄', i: 'atk', dmg: 5, hits: 2 },
    },
    ai: (c, e, rng) => wt(rng, e, [['zhuang', 40], ['yao', 25], ['ti', 35]], ['yao']),
  },
  huyao: {
    name: '狐妖', el: 'fire', hp: [15, 18], glyph: '狐', size: 0.8,
    lore: '青丘之狐，修行未满，好以狐火惑人。',
    moves: {
      huo: { name: '狐火', i: 'atkdebuff', dmg: 4, debuff: { burn: 2 } },
      mei: { name: '媚术', i: 'debuff', cards: [['meihuo', 'discard', 1]] },
      yao: { name: '撕咬', i: 'atk', dmg: 6 },
    },
    ai: (c, e, rng) => wt(rng, e, [['huo', 40], ['mei', 20], ['yao', 40]], ['mei']),
  },
  mumei: {
    name: '木魅', el: 'wood', hp: [48, 52], glyph: '魅', size: 1.05,
    lore: '山林古木，岁久成精，夜半作人语。',
    moves: {
      zhi: { name: '抽枝', i: 'buff', self: { grow: 1 } },
      chan: { name: '缠枝', i: 'atkdebuff', dmg: 6, debuff: { weak: 1 } },
      xi: { name: '汲取', i: 'def', block: 6, heal: 7 },
      ci: { name: '刺藤', i: 'atk', dmg: 10 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'zhi' : wt(rng, e, [['chan', 35], ['xi', 25], ['ci', 40]], ['xi'])),
  },
  dangkang: {
    name: '当康', el: 'earth', hp: [58, 62], glyph: '康', size: 1.1,
    lore: '有兽焉，其状如豚而有牙，其名曰当康，其鸣自叫，见则天下大穰。——《东山经》',
    moves: {
      ya: { name: '獠牙', i: 'atk', dmg: 13 },
      gong: { name: '拱土', i: 'def', block: 11 },
      ming: { name: '自鸣', i: 'atkbuff', dmg: 5, self: { str: 1 } },
    },
    ai: cyc('ming', 'ya', 'gong'),
  },
  // ---------- 卷一 大妖 ----------
  gudiao: {
    name: '蛊雕', el: 'metal', hp: [82, 88], glyph: '雕', size: 1.25, tier: 'elite',
    lore: '水有兽焉，名曰蛊雕，其状如雕而有角，其音如婴儿之音，是食人。——《南山经》',
    moves: {
      ti: { name: '婴啼', i: 'buff', self: { str: 3 }, debuff: { frail: 2 } },
      chong: { name: '俯冲', i: 'atk', dmg: 14 },
      zhua: { name: '双爪', i: 'atk', dmg: 6, hits: 2 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'ti' : last(e) === 'chong' ? 'zhua' : wt(rng, e, [['chong', 55], ['zhua', 45]])),
  },
  aoyin: {
    name: '獓狠', el: 'earth', hp: [100, 106], glyph: '獓', size: 1.3, tier: 'elite',
    lore: '有兽焉，其状如牛，白身四角，其豪如披蓑，其名曰獓狠，是食人。——《西山经》',
    init: (e) => { e.st.plated = 6; },
    moves: {
      ta: { name: '践踏', i: 'atkdebuff', dmg: 8, debuff: { frail: 1 } },
      suo: { name: '披蓑', i: 'def', block: 12, self: { str: 1 } },
      di: { name: '角抵', i: 'atk', dmg: 18 },
    },
    ai: cyc('ta', 'suo', 'di'),
  },
  fei: {
    name: '蜚', el: 'wood', hp: [88, 94], glyph: '蜚', size: 1.25, tier: 'elite',
    lore: '有兽焉，其状如牛而白首，一目而蛇尾，其名曰蜚，行水则竭，行草则死，见则天下大疫。——《东山经》',
    moves: {
      yi: { name: '疫气', i: 'debuff', debuff: { weak: 2 }, cards: [['zanian', 'discard', 2]] },
      chong: { name: '冲撞', i: 'atk', dmg: 15 },
      wei: { name: '蛇尾', i: 'atk', dmg: 7, hits: 2 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'yi' : wt(rng, e, [['yi', 20], ['chong', 45], ['wei', 35]], ['yi'])),
  },
  // ---------- 卷一 首领 ----------
  jiuwei: {
    name: '九尾狐', el: 'fire', hp: 172, glyph: '狐', size: 1.6, tier: 'boss',
    lore: '又东三百里，曰青丘之山……有兽焉，其状如狐而九尾，其音如婴儿，能食人，食者不蛊。——《南山经》',
    moves: {
      mei: { name: '魅惑', i: 'debuff', debuff: { weak: 2 }, cards: [['meihuo', 'draw', 2]] },
      huo: { name: '狐火连弹', i: 'atkdebuff', dmg: 5, hits: 3, debuff: { burn: 2 } },
      sao: { name: '九尾扫', i: 'atk', dmg: 16 },
      hu: { name: '狐媚护体', i: 'def', block: 16, self: { str: 1 } },
    },
    ai: cyc('mei', 'huo', 'sao', 'hu', 'huo', 'sao'),
    hooks: {
      async hpLost(c, e) {
        if (!e.m.p2 && e.hp <= e.maxHp / 2) {
          e.m.p2 = true;
          await c.fx.bossPhase?.(e, '九尾齐张');
          await c.applyStatus(e, 'str', 2, e);
          await c.spawn('huyao', { pos: 0, minion: true });
        }
      },
    },
  },
  kui: {
    name: '夔', el: 'metal', hp: 184, glyph: '夔', size: 1.6, tier: 'boss',
    lore: '其上有兽，状如牛，苍身而无角，一足，出入水则必风雨，其光如日月，其声如雷，其名曰夔。——《大荒东经》',
    moves: {
      feng: { name: '风雨', i: 'atkdebuff', dmg: 5, hits: 3, debuff: { weak: 1 } },
      gu: { name: '雷鼓', i: 'buff', block: 12, self: { str: 1 } },
      xu: { name: '蓄雷', i: 'def', block: 10 },
      ji: { name: '雷霆一击', i: 'atk', dmg: 24 },
    },
    ai: cyc('feng', 'gu', 'xu', 'ji'),
  },

  // =================================================================
  // 卷二 · 昆仑
  // =================================================================
  mingshe: {
    name: '鸣蛇', el: 'fire', hp: [48, 52], glyph: '蛇', size: 1.05,
    lore: '其中多鸣蛇，其状如蛇而四翼，其音如磬，见则其邑大旱。——《中山经》',
    moves: {
      qing: { name: '鸣磬', i: 'debuff', debuff: { frail: 2, vuln: 1 } },
      huo: { name: '喷火', i: 'atkdebuff', dmg: 9, debuff: { burn: 3 } },
      chan: { name: '缠绞', i: 'atk', dmg: 14 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'qing' : wt(rng, e, [['qing', 15], ['huo', 45], ['chan', 40]], ['qing'])),
  },
  huashe: {
    name: '化蛇', el: 'water', hp: [54, 58], glyph: '化', size: 1.05,
    lore: '其中多化蛇，其状如人面而豺身，鸟翼而蛇行，其音如叱呼，见则其邑大水。——《中山经》',
    moves: {
      chi: { name: '叱呼', i: 'debuff', debuff: { weak: 2, vuln: 1 } },
      yan: { name: '水淹', i: 'atk', dmg: 7, hits: 2 },
      xing: { name: '蛇行', i: 'atkdef', dmg: 8, block: 10 },
    },
    ai: (c, e, rng) => wt(rng, e, [['chi', 25], ['yan', 45], ['xing', 30]], ['chi']),
  },
  zhuyan: {
    name: '朱厌', el: 'metal', hp: [60, 65], glyph: '厌', size: 1.1,
    lore: '有兽焉，其状如猿，而白首赤足，名曰朱厌，见则大兵。——《西山经》',
    moves: {
      hou: { name: '战吼', i: 'buff', self: { grow: 2 } },
      quan: { name: '挥拳', i: 'atk', dmg: 6, hits: 2 },
      chui: { name: '重锤', i: 'atk', dmg: 13 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'hou' : last(e) === 'chui' ? 'quan' : wt(rng, e, [['quan', 50], ['chui', 50]])),
  },
  paoxiao: {
    name: '狍鸮', el: 'earth', hp: [50, 54], glyph: '狍', size: 1.05,
    lore: '其状如羊身人面，其目在腋下，虎齿人爪，其音如婴儿，名曰狍鸮，是食人。——《北山经》',
    moves: {
      tan: {
        name: '贪婪', i: 'atkdebuff', dmg: 10,
        run: async (c, e) => {
          const g = Math.min(c.run.gold, 15);
          if (g > 0) { c.run.gold -= g; e.m.stolen = (e.m.stolen || 0) + g; await c.fx.toast?.(`狍鸮抢走了 ${g} 金`); c.fx.sync(); }
        },
      },
      hu: { name: '护食', i: 'def', block: 14 },
      tao: { name: '遁逃', i: 'escape', run: async (c, e) => { await c.escape(e); } },
    },
    ai: (c, e) => (turnNo(e) >= 4 ? 'tao' : turnNo(e) === 3 ? 'hu' : 'tan'),
    hooks: {
      async death(c, e) {
        if (e.m.stolen) { c.s.goldBonus += e.m.stolen; await c.fx.toast?.(`夺回 ${e.m.stolen} 金`); }
      },
    },
  },
  luoluo: {
    name: '罗罗', el: 'water', hp: [44, 48], glyph: '罗', size: 1,
    lore: '有青兽焉，状如虎，名曰罗罗。——《海外北经》',
    moves: {
      yao: { name: '扑咬', i: 'atk', dmg: 10 },
      xiao: { name: '寒啸', i: 'atkdebuff', dmg: 5, debuff: { weak: 1 } },
      fu: { name: '伏身', i: 'def', block: 9, self: { str: 1 } },
    },
    ai: (c, e, rng) => wt(rng, e, [['yao', 45], ['xiao', 30], ['fu', 25]], ['fu']),
  },
  huan: {
    name: '讙', el: 'wood', hp: [62, 66], glyph: '讙', size: 1.05,
    lore: '有兽焉，其状如狸，一目而三尾，名曰讙，其音如夺百声，是可以御凶。——《西山经》',
    moves: {
      sheng: { name: '百声', i: 'debuff', cards: [['zanian', 'draw', 2]], debuff: { vuln: 1 } },
      zhua: { name: '三尾抓', i: 'atk', dmg: 5, hits: 3 },
      yu: { name: '御凶', i: 'def', block: 15 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'sheng' : wt(rng, e, [['sheng', 20], ['zhua', 50], ['yu', 30]], ['sheng', 'yu'])),
  },
  tiangou: {
    name: '天狗', el: 'fire', hp: [68, 72], glyph: '狗', size: 1.1,
    lore: '有兽焉，其状如狸而白首，名曰天狗，其音如榴榴，可以御凶。——《西山经》',
    moves: {
      shi: { name: '噬月', i: 'atk', dmg: 15 },
      tun: { name: '吞日', i: 'buff', block: 10, self: { str: 3 } },
      sao: { name: '火尾', i: 'atkdebuff', dmg: 6, debuff: { burn: 4 } },
    },
    ai: cyc('sao', 'shi', 'tun', 'shi'),
  },
  bingcan: {
    name: '冰蚕', el: 'water', hp: [22, 26], glyph: '蚕', size: 0.8,
    lore: '员峤之山，有冰蚕长七寸，黑色，有角有鳞，以霜雪覆之，然后作茧。——《拾遗记》',
    moves: {
      si: { name: '吐丝', i: 'debuff', debuff: { weak: 1, frail: 1 } },
      yao: { name: '啃咬', i: 'atk', dmg: 7 },
      jian: { name: '结茧', i: 'def', block: 10 },
    },
    ai: (c, e, rng) => wt(rng, e, [['si', 25], ['yao', 50], ['jian', 25]], ['si', 'jian']),
  },
  // ---------- 卷二 大妖 ----------
  luwu: {
    name: '陆吾', el: 'earth', hp: [148, 156], glyph: '吾', size: 1.35, tier: 'elite',
    lore: '是实惟帝之下都，神陆吾司之。其神状虎身而九尾，人面而虎爪。——《西山经》',
    moves: {
      wei: { name: '九尾鞭', i: 'atk', dmg: 4, hits: 5 },
      zhua: { name: '虎爪', i: 'atkdebuff', dmg: 17, debuff: { vuln: 2 } },
      si: { name: '司天', i: 'buff', block: 20, self: { str: 3 } },
    },
    ai: cyc('zhua', 'wei', 'si'),
  },
  yingzhao: {
    name: '英招', el: 'metal', hp: [132, 140], glyph: '招', size: 1.35, tier: 'elite',
    lore: '槐江之山……实惟帝之平圃，神英招司之，其状马身而人面，虎文而鸟翼，徇于四海。——《西山经》',
    init: (e) => { e.st.artifact = 2; },
    moves: {
      chi: { name: '振翅', i: 'atk', dmg: 6, hits: 3 },
      xun: { name: '巡天', i: 'buff', block: 14, self: { str: 2 } },
      lei: { name: '雷击', i: 'atk', dmg: 22 },
    },
    ai: cyc('chi', 'xun', 'lei'),
  },
  kaiming: {
    name: '开明兽', el: 'metal', hp: [158, 164], glyph: '开', size: 1.4, tier: 'elite',
    lore: '昆仑南渊深三百仞。开明兽身大类虎而九首，皆人面，东向立昆仑上。——《海内西经》',
    moves: {
      shou: { name: '九首噬', i: 'atk', dmg: 3, hits: 6 },
      zhen: { name: '镇守', i: 'def', block: 24 },
      shi: { name: '怒视', i: 'debuff', debuff: { vuln: 2, weak: 2 } },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'shi' : cyc('shou', 'zhen', 'shou', 'shi')(c, { hist: e.hist.slice(1) })),
  },
  // ---------- 卷二 首领 ----------
  xiangliu: {
    name: '相柳', el: 'water', hp: 250, glyph: '柳', size: 1.6, tier: 'boss',
    lore: '共工之臣曰相柳氏，九首，以食于九山。相柳之所抵，厥为泽溪。——《海外北经》',
    moves: {
      ze: { name: '毒泽', i: 'debuff', debuff: { weak: 2 }, cards: [['handu', 'discard', 2]] },
      shi: { name: '九首噬', i: 'atk', dmg: 5, hits: (c) => 1 + c.alive().filter((a) => a.id === 'xl_head').length },
      tun: { name: '吞山', i: 'atk', dmg: 20 },
      sheng: {
        name: '复生', i: 'special', block: 15,
        run: async (c) => { const heads = c.alive().filter((a) => a.id === 'xl_head').length; for (let i = heads; i < 2; i++) await c.spawn('xl_head', { minion: true }); },
      },
    },
    ai: (c, e) => {
      const heads = c.alive().filter((a) => a.id === 'xl_head').length;
      const t = turnNo(e);
      if (t > 0 && t % 4 === 3 && heads < 2) return 'sheng';
      return ['ze', 'shi', 'tun', 'shi'][t % 4];
    },
    hooks: {
      async combatStart(c) { await c.spawn('xl_head', { pos: 0, minion: true }); await c.spawn('xl_head', { minion: true }); for (const a of c.alive()) delete a.fresh; },
      async death(c) { for (const a of c.alive()) if (a.id === 'xl_head') await c.kill(a); },
    },
  },
  xl_head: {
    name: '相柳之首', el: 'water', hp: [38, 42], glyph: '首', size: 0.85, minion: true,
    lore: '九首蛇身，自环，食于九土。',
    moves: {
      ya: { name: '毒牙', i: 'atk', dmg: 6 },
      xian: { name: '毒涎', i: 'atkdebuff', dmg: 3, debuff: { vuln: 1 } },
    },
    ai: (c, e, rng) => wt(rng, e, [['ya', 60], ['xian', 40]], ['xian']),
    hooks: {
      async death(c) { const body = c.alive().find((a) => a.id === 'xiangliu'); if (body) await c.applyStatus(body, 'str', 1, body); },
    },
  },
  bifang: {
    name: '毕方', el: 'fire', hp: 270, glyph: '毕', size: 1.6, tier: 'boss',
    lore: '有鸟焉，其状如鹤，一足，赤文青质而白喙，名曰毕方，其鸣自叫也，见则其邑有讹火。——《西山经》',
    moves: {
      e: { name: '讹火', i: 'debuff', debuff: { burn: 4 }, cards: [['zhuoshang', 'discard', 2]] },
      pen: { name: '烈焰喷吐', i: 'atk', dmg: 7, hits: 3 },
      li: { name: '独足立', i: 'def', block: 18, self: { thorns: 2 } },
      fen: { name: '焚天', i: 'atk', dmg: 26 },
    },
    ai: cyc('e', 'pen', 'li', 'fen'),
  },

  // =================================================================
  // 卷三 · 归墟
  // =================================================================
  taoquan: {
    name: '蜪犬', el: 'water', hp: [42, 46], glyph: '犬', size: 0.95,
    lore: '蜪犬如犬，青，食人从首始。——《海内北经》',
    moves: {
      yao: { name: '咬颈', i: 'atkdebuff', dmg: 11, debuff: { vuln: 1 } },
      hao: { name: '群嚎', i: 'buff', allies: { str: 2 } },
      si: { name: '撕扯', i: 'atk', dmg: 7, hits: 2 },
    },
    ai: (c, e, rng) => wt(rng, e, [['yao', 40], ['hao', 20], ['si', 40]], ['hao']),
  },
  wangliang: {
    name: '魍魉', el: 'earth', hp: [28, 32], glyph: '魍', size: 0.85,
    lore: '木石之怪曰夔、罔两。——《国语》',
    moves: {
      ku: { name: '鬼哭', i: 'debuff', debuff: { weak: 1, frail: 1 } },
      shi: { name: '噬魂', i: 'atk', dmg: 10 },
      yin: { name: '隐形', i: 'def', block: 12 },
    },
    ai: (c, e, rng) => wt(rng, e, [['ku', 25], ['shi', 50], ['yin', 25]], ['ku', 'yin']),
  },
  guiche: {
    name: '鬼车', el: 'fire', hp: [82, 88], glyph: '车', size: 1.15,
    lore: '鬼车，昔有十首，一首为犬所噬。秦中天阴，有时有声。——《酉阳杂俎》',
    moves: {
      tou: { name: '九首啄', i: 'atk', dmg: 4, hits: 4 },
      huo: { name: '鬼火', i: 'debuff', debuff: { burn: 5 } },
      xue: { name: '滴血', i: 'atkdebuff', dmg: 12, cards: [['zanian', 'draw', 1]] },
    },
    ai: (c, e, rng) => wt(rng, e, [['tou', 40], ['huo', 25], ['xue', 35]], ['huo']),
  },
  yayu: {
    name: '猰貐', el: 'wood', hp: [92, 98], glyph: '猰', size: 1.2,
    lore: '有兽焉，其状如牛，而赤身、人面、马足，名曰猰貐，其音如婴儿，是食人。——《北山经》',
    moves: {
      shi: { name: '食人', i: 'atk', dmg: 21 },
      ti: { name: '婴啼', i: 'debuff', debuff: { weak: 2 }, cards: [['meihuo', 'draw', 2]] },
      ta: { name: '践踏', i: 'atk', dmg: 9, hits: 2 },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'ti' : wt(rng, e, [['shi', 40], ['ti', 15], ['ta', 45]], ['ti', 'shi'])),
  },
  // ---------- 卷三 大妖 ----------
  xingtian: {
    name: '刑天', el: 'metal', hp: [215, 225], glyph: '刑', size: 1.45, tier: 'elite',
    lore: '刑天与帝至此争神，帝断其首，葬之常羊之山。乃以乳为目，以脐为口，操干戚以舞。——《海外西经》',
    init: (e) => { e.st.wrath = 1; },
    moves: {
      wu: { name: '干戚舞', i: 'atk', dmg: 11, hits: 2 },
      zhi: { name: '猛志', i: 'def', block: 22, run: async (c, e) => { for (const k of ['weak', 'vuln', 'frail', 'burn']) delete e.st[k]; c.fx.sync(); } },
      duan: { name: '断首', i: 'atk', dmg: 34 },
    },
    ai: cyc('wu', 'zhi', 'wu', 'duan'),
  },
  qiongqi: {
    name: '穷奇', el: 'wood', hp: [200, 210], glyph: '穷', size: 1.45, tier: 'elite',
    lore: '有兽焉，其状如牛，猬毛，名曰穷奇，音如獆狗，是食人。——《西山经》',
    moves: {
      mao: { name: '猬毛', i: 'debuff', debuff: { spikes: 2, frail: 1 } },
      shi: { name: '噬首', i: 'atk', dmg: 18 },
      pu: { name: '扑击', i: 'atk', dmg: 7, hits: 3 },
      yi: { name: '振翼', i: 'buff', block: 18, self: { str: 2 } },
    },
    ai: (c, e, rng) => (turnNo(e) === 0 ? 'mao' : wt(rng, e, [['shi', 35], ['pu', 35], ['yi', 20], ['mao', 10]], ['yi', 'mao'])),
  },
  taowu: {
    name: '梼杌', el: 'earth', hp: [235, 245], glyph: '杌', size: 1.45, tier: 'elite',
    lore: '西方荒中有兽焉，其状如虎而大，毛长二尺，人面虎足，猪口牙，尾长一丈八尺，名曰梼杌。——《神异经》',
    init: (e) => { e.st.plated = 10; },
    moves: {
      zhuang: { name: '怒撞', i: 'atk', dmg: 26 },
      mo: { name: '磨牙', i: 'buff', self: { str: 3 } },
      shou: { name: '踞守', i: 'def', block: 28 },
    },
    ai: cyc('mo', 'zhuang', 'shou', 'zhuang'),
  },
  // ---------- 卷三 首领 ----------
  zhulong: {
    name: '烛龙', el: 'fire', hp: 400, glyph: '烛', size: 1.65, tier: 'boss',
    lore: '人面蛇身而赤，直目正乘，其瞑乃晦，其视乃明，不食不寝不息，风雨是谒。是烛九阴，是谓烛龙。——《大荒北经》',
    init: (e) => { e.m.day = true; },
    moves: {
      zhao: { name: '烛照', i: 'atkdebuff', dmg: 12, hits: 2, debuff: { burn: 3 } },
      ri: { name: '赤日', i: 'atk', dmg: 30 },
      yin: { name: '九阴', i: 'debuff', block: 25, debuff: { weak: 2, frail: 2 } },
      han: { name: '冥寒', i: 'atkdebuff', dmg: 8, hits: 3, cards: [['handu', 'discard', 1]] },
    },
    ai: (c, e) => {
      // 烛龙在决定招式前已切换昼夜：昼为火，夜为水
      const t = turnNo(e);
      if (e.m.day) return t % 4 < 2 ? 'zhao' : 'ri';
      return t % 4 < 2 ? 'yin' : 'han';
    },
    hooks: {
      async turnEnd(c, e) {
        e.m.day = !e.m.day;
        e.el = e.m.day ? 'fire' : 'water';
        await c.fx.bossPhase?.(e, e.m.day ? '其视乃明 · 昼' : '其瞑乃晦 · 夜');
      },
    },
  },
  taotie: {
    name: '饕餮', el: 'earth', hp: 420, glyph: '饕', size: 1.65, tier: 'boss',
    lore: '周鼎著饕餮，有首无身，食人未咽，害及其身。——《吕氏春秋》',
    moves: {
      tun: {
        name: '吞噬', i: 'special',
        run: async (c, e) => {
          const pile = c.s.draw.length ? c.s.draw : c.s.discard;
          const eaten = c.rng.sample(pile, Math.min(2, pile.length));
          for (const card of eaten) {
            await c.exhaustCard(card);
            await c.heal(e, 10);
          }
          if (eaten.length) await c.fx.toast?.(`饕餮吞下了 ${eaten.length} 张牌`);
        },
      },
      tan: { name: '贪食', i: 'atk', dmg: 14, hits: 2 },
      kou: { name: '巨口', i: 'atk', dmg: 36 },
      xiao: { name: '消化', i: 'buff', block: 20, self: { str: 3 } },
    },
    ai: cyc('tan', 'tun', 'xiao', 'kou'),
  },
  hundun: {
    name: '混沌', el: 'wood', hp: 450, glyph: '沌', size: 1.65, tier: 'boss',
    lore: '有神焉，其状如黄囊，赤如丹火，六足四翼，浑敦无面目，是识歌舞，实为帝江也。——《西山经》',
    moves: {
      ge: { name: '歌舞', i: 'buff', self: { str: 2 }, cards: [['zanian', 'draw', 2]] },
      dun: { name: '浑沌', i: 'atk', dmg: 10, hits: 3 },
      ta: { name: '六足踏', i: 'atk', dmg: 30 },
      yi: { name: '四翼', i: 'def', block: 30 },
    },
    ai: cyc('ge', 'dun', 'yi', 'ta'),
    hooks: {
      async turnEnd(c, e) {
        const order = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
        e.el = order[e.el] || 'wood';
        await c.fx.bossPhase?.(e, `五行轮转 · ${{ wood: '木', fire: '火', earth: '土', metal: '金', water: '水' }[e.el]}`);
      },
    },
  },
  // ---------- 奇遇 ----------
  xinmo_e: {
    name: '心魔', el: 'none', hp: (run) => (run.act >= 3 ? [140, 150] : [95, 102]), glyph: '魔', size: 1.3, tier: 'elite',
    lore: '心魔者，修道之人心中之执念所化。不入五行，无物可克。',
    moves: {
      yu: { name: '低语', i: 'debuff', debuff: { weak: 2 }, cards: [['zanian', 'draw', 1]] },
      shi: { name: '噬心', i: 'atk', dmg: (c) => (c.run.act >= 3 ? 18 : 13) },
      huan: { name: '幻形', i: 'buff', block: 14, self: { str: 2 } },
      ying: { name: '如影', i: 'atk', dmg: (c) => (c.run.act >= 3 ? 7 : 5), hits: 3 },
    },
    ai: cyc('yu', 'shi', 'huan', 'ying', 'shi'),
  },
};

// 遭遇表
export const ENCOUNTERS = {
  1: {
    weak: [['lili'], ['chiru', 'chiru'], ['xingxing'], ['xiaoyang', 'xiaoyang']],
    strong: [['lushu'], ['huyao', 'huyao', 'huyao'], ['mumei'], ['dangkang'], ['lili', 'chiru'], ['xiaoyang', 'xingxing']],
    elite: [['gudiao'], ['aoyin'], ['fei']],
    boss: [['jiuwei'], ['kui']],
  },
  2: {
    weak: [['mingshe'], ['huashe'], ['zhuyan'], ['paoxiao'], ['bingcan', 'bingcan', 'bingcan']],
    strong: [['luoluo', 'luoluo'], ['huan'], ['tiangou'], ['mingshe', 'huashe'], ['zhuyan', 'bingcan'], ['paoxiao', 'luoluo']],
    elite: [['luwu'], ['yingzhao'], ['kaiming']],
    boss: [['xiangliu'], ['bifang']],
  },
  3: {
    weak: [['taoquan', 'taoquan'], ['wangliang', 'wangliang', 'wangliang'], ['guiche']],
    strong: [['yayu'], ['guiche', 'wangliang'], ['taoquan', 'taoquan', 'wangliang'], ['yayu', 'wangliang'], ['taoquan', 'guiche']],
    elite: [['xingtian'], ['qiongqi'], ['taowu']],
    boss: [['zhulong'], ['taotie'], ['hundun']],
  },
};

export const ACTS = {
  1: { name: '青丘', title: '卷一 · 青丘', sub: '青丘之山，其阳多玉，其阴多青雘', theme: 'qingqiu' },
  2: { name: '昆仑', title: '卷二 · 昆仑', sub: '昆仑之丘，实惟帝之下都', theme: 'kunlun' },
  3: { name: '归墟', title: '卷三 · 归墟', sub: '渤海之东，有大壑焉，实惟无底之谷', theme: 'guixu' },
};
