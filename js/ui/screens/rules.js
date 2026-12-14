// 道典：规则说明
import { h } from '../dom.js';
import { sfx } from '../audio.js';
import { CHARACTERS, CHAR_ORDER } from '../../data/characters.js';

const SECTIONS = [
  ['入门', `
    <p>你将以一名修士的身份穿越三卷山海：<b>青丘</b>、<b>昆仑</b>、<b>归墟</b>。每卷十二层，尽头是镇守此卷的首领。</p>
    <p>沿途击败妖兽获得新的<b>符箓（卡牌）</b>、<b>法宝</b>与<b>丹药</b>，逐步构筑属于你的牌组。生命归零即身死道消，需从头再来——但每一局的路线、卡牌与际遇都不相同。</p>
    <p>进度在每一步操作后<b>自动保存</b>，随时可以离开，回来时原样继续，战斗打到一半也一样。</p>`],
  ['战斗', `
    <p>每回合开始时获得 <b>3 点灵力</b>并抽 <b>5 张牌</b>。牌左上角是灵力消耗，打出后结算效果。回合结束时手牌弃入弃牌堆。</p>
    <p><b>护体</b>抵挡伤害，在你下个回合开始时清零。战斗开始时、妖兽回合里得到的护体（如平安符、玲珑塔）还没挡过一轮攻击，会多留一回合。</p>
    <p>妖兽头顶的图标是它下一步的<b>意图</b>：<span class="r">剑</span>攻击（数字为伤害）、<span class="b">盾</span>防御、<span class="g">箭头</span>蓄力、<span class="p">漩涡</span>施咒。</p>
    <p><b>操作</b>：点按一张牌放大，再点一次打出；或直接向上拖动打出。攻击牌拖到妖兽身上，或点牌后再点妖兽。长按（电脑上右键）任意牌查看详细说明。电脑上可用数字键选牌、回车打出、E 结束回合。</p>`],
  ['五行相生', `
    <div class="rules-cycle"><span class="el-txt el-wood">木</span> → <span class="el-txt el-fire">火</span> → <span class="el-txt el-earth">土</span> → <span class="el-txt el-metal">金</span> → <span class="el-txt el-water">水</span> → <span class="el-txt el-wood">木</span></div>
    <p>每张牌都有五行属性。若打出的牌<b>被上一张牌所生</b>（例如先打木、再打火），就是<b>相生</b>：额外结算牌上「木生」「火生」等标记后的效果，并<b>攒一点势</b>。</p>
    <p>势在整场战斗里<b>只增不减</b>：不相生的牌不会扣势，只是换了下一张要接的属性。<b>「无」属性</b>的牌不影响相生链。</p>
    <p>势攒满 5 点即触发<b>五行归一</b>：获得 1 点灵力、抽 1 张牌，并对所有敌人造成 10 点伤害，然后势归零重新累积。</p>
    <p class="tip-line">诀窍：顺着五行轮上的箭头出牌。手牌上方出现金色「生」字，表示这张牌现在打出就会相生；五行轮上闪烁的那一格是下一个要接的属性。</p>`],
  ['五行相克', `
    <div class="rules-cycle"><span class="el-txt el-wood">木</span>克<span class="el-txt el-earth">土</span> · <span class="el-txt el-earth">土</span>克<span class="el-txt el-water">水</span> · <span class="el-txt el-water">水</span>克<span class="el-txt el-fire">火</span> · <span class="el-txt el-fire">火</span>克<span class="el-txt el-metal">金</span> · <span class="el-txt el-metal">金</span>克<span class="el-txt el-wood">木</span></div>
    <p>每只妖兽都有五行属性（身上的圆印）。用<b>克制它的属性</b>的攻击牌攻击，伤害 <b>+50%</b>。选中攻击牌时，可被克制的妖兽会亮出红色「克」字。</p>
    <p>部分首领会变换属性：烛龙昼夜交替，混沌五行轮转——留意它们当下的属性。</p>`],
  ['状态', `
    <p><b>锋锐</b>：攻击伤害 +X。<b>坚韧</b>：从卡牌获得的护体 +X。<b>锋芒</b>：本回合攻击伤害 +X。</p>
    <p><b>破绽</b>：受到的攻击伤害 +50%。<b>寒霜</b>：造成的攻击伤害 −25%。<b>裂甲</b>：获得的护体 −25%。（持续若干轮，你和妖兽各行动一次算一轮；妖兽施加给你的，从它们下一轮攻击起算）</p>
    <p><b>灼烧</b>：回合开始时受到 X 点伤害（无视护体），然后层数 −1。<b>生机</b>：回合结束时回复 X 点生命，然后层数 −1。</p>
    <p><b>荆棘</b>：受到攻击时反伤。<b>冰封</b>：跳过下一次行动。<b>玄甲</b>：每回合获得护体，受伤会削弱。<b>金身</b>：抵消下一次负面状态。</p>
    <p class="tip-line">战斗中点按任何状态图标都能看到它的完整说明。</p>`],
  ['三位主角', CHAR_ORDER.map((id) => { const c = CHARACTERS[id]; return `<p><b>${c.title}·${c.name}</b>（${c.els.map((e) => `<span class="el-txt el-${e}">${{ wood: '木', fire: '火', earth: '土', metal: '金', water: '水' }[e]}</span>`).join('')}）：${c.mech}</p>`; }).join('')],
  ['地图', `
    <p><b>妖</b> 妖兽 · <b>凶</b> 大妖（危险，必掉法宝）· <b>奇</b> 奇遇 · <b>市</b> 坊市 · <b>憩</b> 洞府（回血或升级）· <b>宝</b> 秘藏（必得法宝）· <b>？</b> 迷雾（踏入方知，多为奇遇）。</p>
    <p>每一卷的<b>形制</b>都不同：峰回、峡谷、平野、双歧、长河，层数、岔路各异。中段必有一层秘藏，最后一层必是洞府。规划路线时，权衡风险与收获。</p>
    <p>每卷还有一种<b>异象</b>（妖雾、灵脉、兽潮、凶星、仙市、遗泽、宝气、异变，或某一行气偏盛），写在卷首。</p>
    <p><b>异变妖兽</b>：名字前多一个字。青、赤、黄、白、玄是五行换了属性（克制随之而变）；巨、棘、愈、狂、甲是词缀，更难缠，但多给金币。首领在卷首就已定下，点地图上的首领可以看它的异变。</p>`],
  ['心得', `
    <p>· 牌组不是越大越好。少而精的牌组更容易抽到关键牌——坊市的「洗髓」很值。</p>
    <p>· 先想好出牌顺序：同样几张牌，顺着五行轮打能多攒好几点势。</p>
    <p>· 广度与深度的取舍：属性凑成一圈（如金、水、木）更容易连续相生、频繁归一；专精一两系则协同更强。</p>
    <p>· 天劫：以当前最高难度通关，可解锁下一重天劫，最高十重。</p>`],
];

export function openRules() {
  const back = h('div.rules');
  const nav = h('div.rules-nav');
  const body = h('div.rules-body');
  SECTIONS.forEach(([t, html], i) => {
    const sec = h('section', h('h3', { text: t }), h('div', { html }));
    body.append(sec);
    nav.append(
      h('button.chip', {
        text: t,
        onclick: (e) => {
          e.stopPropagation();
          sfx.page();
          body.scrollTo({ top: sec.offsetTop - 10, behavior: 'smooth' });
        },
      }),
    );
  });
  const close = h('button.btn', { text: '合上道典', onclick: () => (sfx.click(), back.remove()) });
  back.append(h('div.rules-head', h('b', { text: '道典' }), nav), body, h('div.rules-foot', close));
  document.getElementById('stage').append(back);
  back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
}
export function mount(root) {
  openRules();
  return {};
}
