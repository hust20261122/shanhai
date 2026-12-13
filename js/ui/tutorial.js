// 新手引导：高亮某个元素并给出说明气泡
import { h, anim } from './dom.js';
import { stage, rectOf } from './stage.js';
import { sfx } from './audio.js';

export function coach(steps) {
  return new Promise((res) => {
    let i = 0;
    const wrap = h('div.coach');
    const hole = h('div.coach-hole');
    const bub = h('div.coach-bub');
    wrap.append(hole, bub);
    stage.el.append(wrap);
    wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 });
    const show = () => {
      const st = steps[i];
      const r = st.rect || (st.el && st.el.isConnected ? rectOf(st.el) : { x: stage.W / 2 - 80, y: stage.H / 2 - 80, w: 160, h: 160 });
      const pad = 10;
      const x = Math.max(4, r.x - pad),
        y = Math.max(4, r.y - pad),
        w = Math.min(stage.W - 8, r.w + pad * 2),
        hh = Math.min(stage.H - 8, r.h + pad * 2);
      Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' });
      bub.innerHTML = '';
      bub.append(
        h('div.coach-text', { html: st.text }),
        h(
          'div.coach-btns',
          h('span.coach-n', { text: `${i + 1} / ${steps.length}` }),
          i < steps.length - 1 ? h('button.btn.ghost.small', { text: '跳过', onclick: (e) => (e.stopPropagation(), done()) }) : null,
          h('button.btn.primary.small', { text: i < steps.length - 1 ? '下一条' : '开始战斗', onclick: (e) => (e.stopPropagation(), next()) }),
        ),
      );
      const bw = Math.min(stage.W - 32, 520);
      bub.style.width = bw + 'px';
      const bh = bub.offsetHeight;
      let bx = Math.max(16, Math.min(stage.W - bw - 16, x + w / 2 - bw / 2));
      let by = y - bh - 18;
      if (by < 70) by = y + hh + 18;
      if (by + bh > stage.H - 10) by = Math.max(70, (stage.H - bh) / 2);
      bub.style.left = bx + 'px';
      bub.style.top = by + 'px';
      anim(bub, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
    };
    const next = () => {
      sfx.page();
      i++;
      if (i >= steps.length) done();
      else show();
    };
    const done = () => {
      wrap.remove();
      res();
    };
    wrap.addEventListener('click', (e) => e.stopPropagation());
    show();
  });
}
