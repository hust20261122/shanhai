// 奇遇。choices(run, data, api) → [{ label, desc, disabled, run(run, rng, api, data) → outcome }]
// outcome: { text, pick:{mode,count,prompt}, cardChoice:[{id,up}], fight:{enemies,kind} }
import { CARDS, cardPool } from './cards.js';
import { RELICS } from './relics.js';
import { POTIONS } from './potions.js';

const cName = (id) => CARDS[id].name;
const rName = (id) => RELICS[id].name;

function choicesFrom(run, rng, filter, n = 3) {
  const pool = cardPool(run.char).filter(filter);
  return rng.sample(pool, n).map((d) => ({ id: d.id, up: false }));
}

export const EVENTS = {
  gufu: {
    id: 'gufu', title: '古修洞府', glyph: '府', acts: [1, 2],
    text: '藤蔓掩映的石壁后，竟是一处上古修士的洞府。案上一只石匣封着朱砂符，四壁刻满了模糊的剑痕与经文，角落里还有一具早已坐化的骸骨。',
    choices: (run) => [
      { label: '启封石匣', desc: '获得一件随机法宝，牌组加入一张「心魔」。', run(run, rng, api) { const id = api.randomRelic(run, api.rollRelicRarity(run)); if (id) api.gainRelic(run, id); api.addCard(run, 'xinmo'); return { text: `符纸化为飞灰，匣中静静躺着「${id ? rName(id) : '一捧灰'}」。一缕阴冷的气息顺着指尖钻进了你的心头……` }; } },
      { label: '参悟壁刻', desc: '升级一张牌。', run: () => ({ text: '你盘膝而坐，壁上剑意渐渐与你的心法相合。', pick: { mode: 'upgrade', count: 1, prompt: '选择一张牌升级' } }) },
      { label: '叩首离去', desc: '回复12点生命。', run(run, rng, api) { api.healRun(run, 12); return { text: '你向骸骨深深一拜。离开时，只觉身上暖意融融，旧伤竟好了几分。' }; } },
    ],
  },
  chatan: {
    id: 'chatan', title: '山道茶摊', glyph: '茶', acts: [1, 2, 3],
    text: '山道旁支着一个简陋的茶摊。白须老者摆着一局残棋，见你走近，笑着招手：「小友，可愿手谈一局？赢了，老朽这儿有些好东西。」',
    choices: (run) => [
      { label: '落子对弈', desc: '五五之数：赢了获得80金和一张灵品牌；输了失去8点生命。', run(run, rng, api) {
        if (rng.chance(0.5)) { api.gainGold(run, 80); const c = choicesFrom(run, rng, (d) => d.rar === 'U', 1)[0]; api.addCard(run, c.id); return { text: `一子落定，满盘皆活。老者抚须大笑，赠你80金与一卷「${cName(c.id)}」。` }; }
        api.damageRun(run, 8); return { text: '你步步为营，终究棋差一着。老者轻敲棋盘，一道劲气震得你气血翻涌。' };
      } },
      { label: '观棋不语', desc: '回复8点生命。', run(run, rng, api) { api.healRun(run, 8); return { text: '老者赞你沉得住气，为你斟了一碗清茶。茶香入腹，疲惫尽消。' }; } },
    ],
  },
  lingquan: {
    id: 'lingquan', title: '灵泉', glyph: '泉', acts: [1, 2, 3],
    text: '密林深处，一眼清泉自石隙间汩汩涌出，水面浮着淡淡的灵雾。泉边的石碑上刻着四个古篆：洗心涤虑。',
    choices: (run, d, api) => [
      { label: '饮泉', desc: `回复${Math.floor(run.maxHp * 0.3)}点生命。`, run(run, rng, api) { api.healRun(run, Math.floor(run.maxHp * 0.3)); return { text: '泉水甘冽，灵气顺着经脉流遍周身。' }; } },
      { label: '沐浴', desc: '删除一张牌。', run: () => ({ text: '你褪去尘衣，浸入泉中。心中一缕执念随水而去。', pick: { mode: 'remove', count: 1, prompt: '选择一张牌删除' } }) },
      { label: '取水', desc: '获得一枚随机丹药。', disabled: !api.canGainPotion(run), run(run, rng, api) { const id = api.randomPotion(run); api.gainPotion(run, id); return { text: `你以玉瓶盛满泉水，又投入几味灵草，炼成了「${POTIONS[id].name}」。` }; } },
    ],
  },
  xinmojie: {
    id: 'xinmojie', title: '心魔劫', glyph: '魔', acts: [2, 3],
    text: '雾中走出一个与你一模一样的人影，眼中却燃着幽暗的火。「你修的道，不过是自欺欺人。」它的声音和你一模一样。',
    choices: (run) => [
      { label: '直面心魔', desc: '与心魔一战（大妖战斗，胜利可得法宝）。', run: () => ({ text: '你拔出兵刃，影子也拔出了兵刃。', fight: { enemies: ['xinmo_e'], kind: 'elite' } }) },
      { label: '以血镇压', desc: '失去6点最大生命，从三张仙品牌中选择一张。', run(run, rng, api) { api.gainMaxHp(run, -6); return { text: '你咬破舌尖，以精血封住心魔。剧痛中，一道灵光乍现。', cardChoice: choicesFrom(run, rng, (d) => d.rar === 'R') }; } },
      { label: '闭目绕行', desc: '什么也不会发生。', run: () => ({ text: '你闭上眼，任由那声音在耳边低语，一步步走出了迷雾。' }) },
    ],
  },
  jitan: {
    id: 'jitan', title: '五行祭坛', glyph: '坛', acts: [1, 2, 3],
    text: '一座五角石坛矗立在山巅，五方各嵌一枚灵石：青、赤、黄、白、黑。坛心的凹槽里，似乎正好放得下一张符箓。',
    choices: (run) => [
      { label: '置符化形', desc: '将一张牌的属性永久改为任意属性。', run: () => ({ text: '灵石光芒流转，符箓上的纹路随之改变。', pick: { mode: 'element', count: 1, prompt: '选择一张牌改变属性' } }) },
      { label: '血祭五方', desc: '失去7点生命，随机升级两张牌。', run(run, rng, api) { api.damageRun(run, 7); const ups = api.upgradeRandom(run, 2); return { text: `鲜血渗入石坛，五色光芒冲天而起。${ups.length ? ups.map((c) => `「${cName(c.id)}」`).join('与') + '得到了淬炼。' : ''}` }; } },
      { label: '离开', desc: '', run: () => ({ text: '你对祭坛行了一礼，转身下山。' }) },
    ],
  },
  jianzhong: {
    id: 'jianzhong', title: '剑冢', glyph: '冢', acts: [1, 2],
    cond: (run) => !run.relics.some((r) => r.id === 'gujian'),
    text: '荒丘之上，插满了锈迹斑斑的古剑，皆是历代剑客的埋骨之所。最高处一柄古剑仍有寒光流转，剑身嗡嗡低鸣。',
    choices: (run) => [
      { label: '拔剑', desc: '失去12点生命，获得法宝「古剑」。', run(run, rng, api) { api.damageRun(run, 12); api.gainRelic(run, 'gujian'); return { text: '剑气反噬，割得你虎口迸裂。但古剑终于认你为主，发出一声清越长鸣。' }; } },
      { label: '拜剑', desc: '从三张金属性牌中选择一张。', run(run, rng) { return { text: '你向群剑三拜。冢中剑意凝成三道灵光，任你择取其一。', cardChoice: choicesFrom(run, rng, (d) => d.el === 'metal' && d.rar !== 'R') }; } },
      { label: '离开', desc: '', run: () => ({ text: '剑者已逝，不必打扰。' }) },
    ],
  },
  huxian: {
    id: 'huxian', title: '狐仙借宿', glyph: '狐', acts: [1, 2],
    text: '暮色四合，林间忽现一座雅致的小院。一位素衣女子倚门浅笑：「夜路难行，公子何不在寒舍歇息一晚？」她的身后，似有一条毛茸茸的尾巴一闪而过。',
    choices: (run, d, api) => [
      { label: '留宿', desc: '回复全部生命，牌组加入一张「痴念」。', run(run, rng, api) { api.healRun(run, run.maxHp); api.addCard(run, 'chiyi'); return { text: '一夜好眠，醒来时小院已化作荒草。你伤势尽复，却总忍不住回头张望。' }; } },
      { label: '赠礼', desc: '支付60金，获得法宝「狐仙香囊」。', disabled: run.gold < 60 || run.relics.some((r) => r.id === 'huxiang'), run(run, rng, api) { api.loseGold(run, 60); api.gainRelic(run, 'huxiang'); return { text: '女子接过金子，掩口一笑，解下腰间香囊相赠。「后会有期。」' }; } },
      { label: '婉拒', desc: '', run: () => ({ text: '你拱手告辞。身后传来一声轻笑，再回头时，只有月光。' }) },
    ],
  },
  dushi: {
    id: 'dushi', title: '赌石', glyph: '石', acts: [1, 2, 3],
    text: '路边一个矮胖商人守着一堆灰扑扑的石头，吆喝道：「一刀穷，一刀富！五十金一块，开出什么都归你！」',
    choices: (run) => [
      { label: '开石', desc: '支付50金：可能开出法宝、丹药，或者一块顽石。', disabled: run.gold < 50, run(run, rng, api) {
        api.loseGold(run, 50);
        const r = rng.int(100);
        if (r < 40) { const id = api.randomRelic(run, 'C'); if (id) { api.gainRelic(run, id); return { text: `刀落石开，宝光乍现！竟是「${rName(id)}」！` }; } }
        if (r < 75 && api.canGainPotion(run)) { const id = api.randomPotion(run); api.gainPotion(run, id); return { text: `石中藏着一枚温润的「${POTIONS[id].name}」。` }; }
        return { text: '石头裂成两半……里面还是石头。商人拍拍你的肩膀：「下回一定！」' };
      } },
      { label: '离开', desc: '', run: () => ({ text: '赌字一道，不碰为妙。' }) },
    ],
  },
  canbei: {
    id: 'canbei', title: '残碑', glyph: '碑', acts: [1, 2, 3],
    text: '一块半埋在土中的残碑，上书「太上」二字，其后的经文大多已被风雨剥蚀，只余零星几句仍透着玄妙。',
    choices: (run) => [
      { label: '拓印经文', desc: '变化一张牌（随机变为同品阶的另一张牌）。', run: () => ({ text: '你将残文拓下，与旧学相互印证，一门心法悄然改换了模样。', pick: { mode: 'transform', count: 1, prompt: '选择一张牌变化' } }) },
      { label: '参悟残句', desc: '从三张无属性牌中选择一张。', run(run, rng) { return { text: '残句虽少，却字字珠玑。', cardChoice: choicesFrom(run, rng, (d) => d.el === 'none') }; } },
      { label: '离开', desc: '', run: () => ({ text: '天书难解，留待有缘。' }) },
    ],
  },
  yundao: {
    id: 'yundao', title: '云游道人', glyph: '道', acts: [2, 3],
    text: '一位邋遢道人坐在松下打盹，葫芦里的酒香飘出老远。他眯着眼打量你：「根骨尚可，就是杂念多了些。给点酒钱，贫道指点你一二？」',
    choices: (run) => [
      { label: '求教', desc: '支付90金，升级两张牌。', disabled: run.gold < 90, run(run, rng, api) { api.loseGold(run, 90); return { text: '道人醉眼朦胧，信手比划了几下，却句句点在你的关窍上。', pick: { mode: 'upgrade', count: 2, prompt: '选择两张牌升级' } }; } },
      { label: '洗髓', desc: '支付90金，删除一张牌。', disabled: run.gold < 90, run(run, rng, api) { api.loseGold(run, 90); return { text: '道人一掌拍在你背心，你只觉浑身一轻。', pick: { mode: 'remove', count: 1, prompt: '选择一张牌删除' } }; } },
      { label: '离开', desc: '', run: () => ({ text: '道人嘟囔一声，翻身又睡了过去。' }) },
    ],
  },
  jinghu: {
    id: 'jinghu', title: '镜湖', glyph: '镜', acts: [2, 3],
    text: '湖面平如明镜，倒映出另一个你。那个你冲你眨了眨眼，伸出手来，掌心里托着一张与你怀中一模一样的符箓。',
    choices: (run) => [
      { label: '握住它的手', desc: '复制一张牌。', run: () => ({ text: '水波荡漾，镜中人将符箓轻轻放入你的掌心。', pick: { mode: 'duplicate', count: 1, prompt: '选择一张牌复制' } }) },
      { label: '击碎倒影', desc: '失去6点生命，删除一张牌。', run(run, rng, api) { api.damageRun(run, 6); return { text: '你一拳击碎湖面，镜中人连同你的一缕执念一起碎成了千万片。', pick: { mode: 'remove', count: 1, prompt: '选择一张牌删除' } }; } },
      { label: '离开', desc: '', run: () => ({ text: '镜花水月，终是虚幻。' }) },
    ],
  },
  dujie: {
    id: 'dujie', title: '渡劫散修', glyph: '劫', acts: [2, 3],
    text: '天空骤暗，雷云翻滚。山坳里，一位散修正咬牙硬扛天劫，已是遍体鳞伤。他看见你，眼中闪过一丝希冀。',
    choices: (run) => [
      { label: '助其渡劫', desc: '失去15点生命，获得一件随机法宝与50金。', run(run, rng, api) { api.damageRun(run, 15); const id = api.randomRelic(run, api.rollRelicRarity(run)); if (id) api.gainRelic(run, id); api.gainGold(run, 50); return { text: `你替他挡下最后一道天雷。劫云散去，散修以「${id ? rName(id) : '一袋灵石'}」相谢。` }; } },
      { label: '趁火打劫', desc: '获得100金，牌组加入一张「业障」。', run(run, rng, api) { api.gainGold(run, 100); api.addCard(run, 'yezhang'); return { text: '你搜走了他的储物袋，转身离去。身后雷声更急了。' }; } },
      { label: '观雷悟法', desc: '获得一张升级的「雷符」。', run(run, rng, api) { api.addCard(run, 'leifu', true); return { text: '天雷滚滚，你于电光中窥见了一丝雷法真意。' }; } },
    ],
  },
  liandan: {
    id: 'liandan', title: '废弃丹房', glyph: '丹', acts: [1, 2, 3],
    text: '一间荒废的丹房，铜炉尚有余温，炉壁上贴着一张泛黄的告示：「投之以金，报之以丹。」',
    choices: (run, d, api) => [
      { label: '投入金币', desc: '支付40金，获得两枚随机丹药。', disabled: run.gold < 40 || !api.canGainPotion(run), run(run, rng, api) { api.loseGold(run, 40); const got = []; for (let i = 0; i < 2; i++) { const id = api.randomPotion(run); if (api.gainPotion(run, id)) got.push(POTIONS[id].name); } return { text: `炉中青烟袅袅，滚出了${got.map((n) => `「${n}」`).join('和')}。` }; } },
      { label: '投入符箓', desc: '删除一张牌，获得一枚随机丹药。', disabled: !api.canGainPotion(run), run(run, rng, api) { const id = api.randomPotion(run); api.gainPotion(run, id); return { text: `符箓投入炉中，化作一枚「${POTIONS[id].name}」。`, pick: { mode: 'remove', count: 1, prompt: '选择要投入丹炉的牌' } }; } },
      { label: '离开', desc: '', run: () => ({ text: '来路不明的丹药，还是不吃为好。' }) },
    ],
  },
  baize: {
    id: 'baize', title: '白泽问道', glyph: '泽', acts: [1, 2, 3],
    text: '一头通体雪白、头生独角的神兽拦住去路，口吐人言：「吾乃白泽，通万物之情。答对吾一问，便赐你一份机缘。」',
    setup(run, rng) {
      const Q = [
        ['木生何物？', '火', ['土', '金']],
        ['火克何物？', '金', ['木', '水']],
        ['土生何物？', '金', ['水', '火']],
        ['水克何物？', '火', ['土', '金']],
        ['何物生木？', '水', ['火', '金']],
        ['何物克土？', '木', ['水', '金']],
        ['金生何物？', '水', ['木', '土']],
        ['五音之中，徵音属何行？', '火', ['金', '土']],
        ['五方之中，北方属何行？', '水', ['火', '木']],
        ['四象之中，白虎属何行？', '金', ['土', '木']],
        ['五色之中，黄色属何行？', '土', ['金', '火']],
        ['四象之中，青龙属何行？', '木', ['水', '金']],
        ['五脏之中，肝属何行？', '木', ['火', '土']],
        ['四季之中，长夏属何行？', '土', ['金', '水']],
      ];
      const q = rng.pick(Q);
      const opts = rng.shuffle([q[1], ...q[2]]);
      return { q: q[0], a: q[1], opts };
    },
    choices: (run, d) => d.opts.map((o) => ({
      label: o,
      desc: '',
      run(run, rng, api) {
        if (o !== d.a) return { text: `「非也，正解为『${d.a}』。」白泽摇了摇头，踏云而去。` };
        if (!run.relics.some((r) => r.id === 'baizedan')) { api.gainRelic(run, 'baizedan'); return { text: '「善！」白泽颔首，一截晶莹的角落在你手中——「白泽之角」。' }; }
        return { text: '「善！」白泽一声长吟，三道灵光落在你面前。', cardChoice: choicesFrom(run, rng, (x) => x.rar === 'R') };
      },
    })),
    textFn: (run, d) => `一头通体雪白、头生独角的神兽拦住去路，口吐人言：「吾乃白泽，通万物之情。答对吾一问，便赐你一份机缘。」\n\n白泽问：「${d.q}」`,
  },
  shanshen: {
    id: 'shanshen', title: '山神庙', glyph: '庙', acts: [1, 2, 3],
    text: '破败的山神庙里，泥塑神像的半张脸已经剥落，香炉中却插着三炷刚燃起的新香。',
    choices: (run) => [
      { label: '上香', desc: '支付30金，最大生命+5。', disabled: run.gold < 30, run(run, rng, api) { api.loseGold(run, 30); api.gainMaxHp(run, 5); return { text: '青烟直上，神像残存的半张脸似乎笑了一下。你只觉筋骨强健了几分。' }; } },
      { label: '许愿', desc: '五五之数：获得一张仙品牌，或牌组加入一张「业障」。', run(run, rng, api) {
        if (rng.chance(0.5)) return { text: '神像双目亮起金光，三道灵光应声而落。', cardChoice: choicesFrom(run, rng, (d) => d.rar === 'R') };
        api.addCard(run, 'yezhang'); return { text: '一阵阴风吹灭了香火。你心头一沉，仿佛背上了什么甩不掉的东西。' };
      } },
      { label: '离开', desc: '', run: () => ({ text: '敬鬼神而远之。' }) },
    ],
  },
};

export function eventText(run) {
  const ev = EVENTS[run.event.id];
  return ev.textFn ? ev.textFn(run, run.event.data) : ev.text;
}
