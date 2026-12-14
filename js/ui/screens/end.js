// 终局：功德圆满 / 身死道消
import { h, anim, wait } from '../dom.js';
import { stage } from '../stage.js';
import { app, meta, persistMeta, dropRun } from '../state.js';
import { score } from '../../engine/run.js';
import { growthOf, addXp, collectRun, realmName, xpNeed, perkText } from '../../engine/growth.js';
import { CARDS } from '../../data/cards.js';
import { MAX_ASC } from '../../engine/asc.js';
import { CHARACTERS } from '../../data/characters.js';
import { ENEMIES, ACTS } from '../../data/enemies.js';
import { landscape, enso } from '../art.js';
import { sfx } from '../audio.js';
import { deckView } from '../overlays.js';
import { go, music } from '../nav.js';
import { cnNum, fmtTime } from '../../core/util.js';
import { ENDING } from '../../data/barks.js';
import { enemyName } from '../../data/omens.js';

export function recordRun(run, won, abandoned = false) {
  if (run.recorded) return run.recorded;
  const sc = score(run, won);
  const c = (meta.chars[run.char] ||= { runs: 0, wins: 0, maxAsc: 0, bestFloor: 0, best: 0 });
  c.runs++;
  let unlocked = false;
  if (won) {
    c.wins++;
    if (run.asc >= (c.maxAsc || 0) && run.asc < MAX_ASC) {
      c.maxAsc = run.asc + 1;
      unlocked = true;
    }
  }
  c.bestFloor = Math.max(c.bestFloor || 0, run.floor);
  c.best = Math.max(c.best || 0, sc);
  const t = meta.totals;
  t.runs++;
  if (won) t.wins++;
  t.unity += run.stats.unity;
  t.kills += run.stats.kills;
  t.playMs += run.stats.playMs;
  let killer = null;
  if (!won && run.combat) {
    const e = run.combat.enemies.find((x) => x.alive) || run.combat.enemies[0];
    if (e) killer = ENEMIES[e.id] ? enemyName(e) : null;
  }
  meta.history.unshift({ char: run.char, asc: run.asc, won, act: run.act, floor: run.floor, score: sc, date: Date.now(), killer, abandoned, hit: run.stats.maxHit || 0, hitBy: run.stats.maxHitBy || '' });
  meta.history = meta.history.slice(0, 30);
  if (run.daily) {
    meta.daily ||= {};
    const d = meta.daily[run.daily];
    if (!d || (won && !d.won) || (!d.won && run.floor > d.floor) || (won === d.won && sc > d.score)) meta.daily[run.daily] = { floor: run.floor, won, score: sc, char: run.char };
    // 只留最近 30 天
    const keys = Object.keys(meta.daily).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete meta.daily[k];
  }
  // 修为：本局功德即修为；藏经阁收录牌组里的牌
  const g = growthOf(meta, run.char);
  const before = { lv: g.lv, xp: g.xp };
  const ups = addXp(g, sc);
  const fresh = collectRun(meta, run);
  persistMeta();
  run.recorded = { score: sc, unlocked, killer, before, after: { lv: g.lv, xp: g.xp }, ups, fresh };
  return run.recorded;
}

export function mount(root, params = {}) {
  // 存档在第一次进入时就清掉了；转屏 / 窗口变化会重新挂载本屏，这时从 params 里取回这一局，直接显示结果不再重播动画
  const run = app.run || params.run;
  if (!run) return go('title', {}, { instant: true });
  const again = params.run === run;
  params.run = run;
  const won = run.screen === 'victory';
  const rec = recordRun(run, won);
  dropRun();
  music(won ? 'calm' : null);
  if (!again) setTimeout(() => (won ? sfx.victory() : sfx.gong()), 200);
  const ch = CHARACTERS[run.char];
  const bg = h('div.scr-bg.mist' + (won ? '' : '.dark'), { style: { backgroundImage: `url(${landscape(won ? 'title' : 'night', stage.W, stage.H, 9)})` } });
  const big = h('div.end-big' + (won ? '.won' : '.lost'), { text: won ? '功德圆满' : '身死道消' });
  const sub = h('div.end-sub', {
    text: won ? `${ch.title}·${ch.name}，三卷山海，尽收墨中。` : `殒于${ACTS[run.act].title} 第${cnNum(run.floor)}层${rec.killer ? `，败于「${rec.killer}」之手` : ''}。`,
  });
  const s = run.stats;
  const stat = (k, v) => h('div.end-stat', h('small', { text: k }), h('b', { text: v }));
  const grid = h(
    'div.end-grid',
    stat('层数', run.floor),
    stat('击杀', s.kills),
    stat('大妖', s.elites),
    stat('首领', s.bosses),
    stat('相生', s.sheng),
    stat('五行归一', s.unity),
    stat('造成伤害', s.dmgDealt),
    stat('用时', fmtTime(s.playMs)),
  );
  // 墓志 / 功德录：这一局最得意的一击 + 主角的最后一句话
  const best = s.maxHit ? `此行最得意的一击：「${s.maxHitBy || '一击'}」<b>${s.maxHit}</b> 点${s.maxHit >= (meta.totals.maxHit || 0) && s.maxHit >= 20 ? '<span class="seal-s">平生最高</span>' : ''}` : '';
  const words = ENDING[run.char]?.[won ? 'won' : 'lost'];
  const epi = h('div.end-epi', { html: `${best ? `<div>${best}</div>` : ''}${words ? `<q>${words}</q><cite>—— ${ch.name}</cite>` : ''}` });
  const scoreEl = h('div.end-score', h('small', { text: '修为' }), h('b', { text: '+0' }));
  const grow = rec.before ? growPanel(rec, ch, again) : null;
  const note = h('div.end-note', { html: rec.unlocked ? `<span class="seal-s">解锁</span> ${ch.name}的天劫第${cnNum(run.asc + 1)}重已开启` : run.asc ? `天劫 ${run.asc}` : '' });
  const btns = h(
    'div.end-btns',
    h('button.btn', { text: '查看牌组', onclick: () => deckView({ title: '终局牌组', cards: run.deck }) }),
    h('button.btn', { text: '回到卷首', onclick: () => (sfx.click(), go('title')) }),
    h('button.btn.primary', { text: '再入山海', onclick: () => (sfx.click(), go('charselect')) }),
  );
  // 标题在上、按钮钉在底部，中间放不下时滚动；横屏分左右两栏（战绩 | 修为）
  const body = h('div.end-body', h('div.end-col', grid, epi), h('div.end-col', scoreEl, ...(grow ? [grow.el] : []), note));
  const panel = h('div.end-panel' + (won ? '' : '.lost'), h('div.end-head', big, sub), body, btns);
  root.append(bg, h('div.rw-veil' + (won ? '' : '.dark')), panel);
  if (grow) grow.follow = (el) => {
    const over = el.offsetTop + el.offsetHeight - (body.scrollTop + body.clientHeight);
    if (over > 0) body.scrollTo({ top: body.scrollTop + over + 8, behavior: 'smooth' });
  };
  if (again) {
    scoreEl.querySelector('b').textContent = '+' + rec.score;
    return { destroy: () => grow?.stop() };
  }
  big.animate([{ opacity: 0, letterSpacing: '40px', filter: 'blur(8px)' }, { opacity: 1, letterSpacing: '14px', filter: 'blur(0)' }], { duration: 1200, easing: 'ease-out' });
  grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 700, fill: 'backwards' });
  epi.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 1300, fill: 'backwards' });
  // 分数滚动
  const target = rec.score;
  const t0 = performance.now() + 900;
  const tick = (t) => {
    const k = Math.max(0, Math.min(1, (t - t0) / 1200));
    scoreEl.querySelector('b').textContent = '+' + Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(tick);
    else {
      if (rec.unlocked) note.animate([{ transform: 'scale(1.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 400 });
      grow?.play();
    }
  };
  requestAnimationFrame(tick);
  return { destroy: () => grow?.stop() };
}

// 修为条：本局修为注入，逐级突破，列出新得的加成与藏经阁新收录的牌
function growPanel(rec, ch, done = false) {
  const realm = h('b.eg-realm', { text: realmName(rec.before.lv) });
  const lvEl = h('small.eg-lv', { text: `第 ${rec.before.lv} 级` });
  const num = h('span.eg-num');
  const fill = h('i.eg-fill');
  const ups = h('div.eg-ups');
  const el = h('div.end-grow', { style: { '--c': ch.color } }, h('div.eg-head', h('span.eg-who', { text: `${ch.name}的境界` }), realm, lvEl, num), h('div.eg-bar', fill), ups);
  if (rec.fresh.length) {
    const SHOW = 8;
    const names = rec.fresh.slice(0, SHOW).map((id) => `「${CARDS[id].name}」`).join('');
    const more = rec.fresh.length > SHOW ? `等 ${rec.fresh.length} 张` : '';
    el.append(h('div.eg-coll', { html: `<span class="seal-s">藏经阁</span>新收录 ${names}${more}<small>　开局可带入（见择一道统）</small>` }));
  }
  const ratio = (lv, xp) => Math.min(1, xp / xpNeed(lv));
  const show = (lv, xp) => {
    fill.style.transform = `scaleX(${ratio(lv, xp)})`;
    num.textContent = `${xp} / ${xpNeed(lv)}`;
  };
  const upLine = (u) => h('div.eg-up', { html: `<b>突破 · ${realmName(u.lv)}</b>${u.perks.map((p) => `<span>${perkText(p)}</span>`).join('')}` });
  const api = { el, play, stop: () => (stopped = true), follow: null };
  if (done) {
    for (const u of rec.ups) ups.append(upLine(u));
    realm.textContent = realmName(rec.after.lv);
    lvEl.textContent = `第 ${rec.after.lv} 级`;
    show(rec.after.lv, rec.after.xp);
  } else show(rec.before.lv, rec.before.xp);
  let stopped = false;
  async function grow(from, to) {
    await anim(fill, [{ transform: `scaleX(${from})` }, { transform: `scaleX(${to})` }], { duration: 300 + 700 * (to - from), easing: 'ease-out' });
  }
  async function play() {
    let lv = rec.before.lv,
      xp = rec.before.xp;
    for (const u of rec.ups) {
      if (stopped) return;
      await grow(ratio(lv, xp), 1);
      lv = u.lv;
      xp = 0;
      realm.textContent = realmName(lv);
      lvEl.textContent = `第 ${lv} 级`;
      show(lv, 0);
      sfx.relic();
      el.classList.remove('burst');
      void el.offsetWidth;
      el.classList.add('burst');
      const line = upLine(u);
      ups.append(line);
      api.follow?.(line);
      line.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 400 });
      await wait(450);
    }
    if (stopped) return;
    await grow(ratio(lv, xp), ratio(rec.after.lv, rec.after.xp));
    show(rec.after.lv, rec.after.xp);
  }
  return api;
}
