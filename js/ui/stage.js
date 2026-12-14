// 逻辑舞台：固定逻辑宽度（竖屏 720，手机竖屏 600）或高度（横屏 780），整体缩放适配屏幕
export const stage = {
  el: null,
  phone: false,
  W: 720,
  H: 1280,
  scale: 1,
  portrait: true,
  ox: 0,
  oy: 0,
};
const listeners = new Set();
export const onResize = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function initStage() {
  stage.el = document.getElementById('stage');
  fit();
  let t = null;
  // 正在输入文字时不重排：手机弹出键盘会缩小视口，重排会让界面重建、关掉输入框所在的弹窗
  const typing = () => !!document.activeElement?.matches?.('textarea, input[type=text]');
  const later = () => {
    clearTimeout(t);
    t = setTimeout(function tick() {
      if (typing()) return void (t = setTimeout(tick, 400)); // 输完再排
      const before = `${stage.W}x${stage.H}`;
      fit();
      if (before !== `${stage.W}x${stage.H}`) listeners.forEach((f) => f());
    }, 120);
  };
  addEventListener('resize', later);
  addEventListener('orientationchange', later);
  window.visualViewport?.addEventListener('resize', later);
}

function fit() {
  const vp = document.getElementById('viewport');
  const r = vp.getBoundingClientRect();
  const vw = Math.max(320, r.width);
  const vh = Math.max(320, r.height);
  const portrait = vw / vh < 0.95;
  let W, H;
  // 手机竖屏：逻辑宽度收窄到 600（平板仍是 720），整体放大约两成，字、牌、节点都更大
  const phone = portrait && vw < 500;
  if (portrait) {
    W = phone ? 600 : 720;
    H = Math.round(Math.min(1640, Math.max(1080, (W * vh) / vw)));
  } else {
    H = vh < 520 ? 700 : 780;
    W = Math.round(Math.min(1640, Math.max(1040, (H * vw) / vh)));
  }
  const scale = Math.min(vw / W, vh / H);
  stage.W = W;
  stage.H = H;
  stage.scale = scale;
  stage.portrait = portrait;
  stage.phone = phone;
  stage.ox = r.left + (vw - W * scale) / 2;
  stage.oy = r.top + (vh - H * scale) / 2;
  const el = stage.el;
  el.style.width = W + 'px';
  el.style.height = H + 'px';
  el.style.transform = `translate(${(vw - W * scale) / 2}px, ${(vh - H * scale) / 2}px) scale(${scale})`;
  el.classList.toggle('portrait', portrait);
  el.classList.toggle('landscape', !portrait);
  // 手机等小屏：整体缩放后小字难读，开启紧凑字号补偿
  el.classList.toggle('compact', scale < 0.75);
  el.classList.toggle('phone', phone);
  document.documentElement.style.setProperty('--W', W + 'px');
  document.documentElement.style.setProperty('--H', H + 'px');
}

// 屏幕坐标 → 舞台逻辑坐标
export function toStage(cx, cy) {
  return { x: (cx - stage.ox) / stage.scale, y: (cy - stage.oy) / stage.scale };
}
// 元素在舞台中的逻辑矩形
export function rectOf(el) {
  const r = el.getBoundingClientRect();
  const a = toStage(r.left, r.top);
  return { x: a.x, y: a.y, w: r.width / stage.scale, h: r.height / stage.scale, cx: a.x + r.width / stage.scale / 2, cy: a.y + r.height / stage.scale / 2 };
}
