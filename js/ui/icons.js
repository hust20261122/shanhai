// 简洁的线描 SVG 图标（使用 currentColor）
const S = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" class="ic" aria-hidden="true">${body}</svg>`;

export const ICON = {
  heart: S('<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill="currentColor"/>'),
  coin: S('<circle cx="12" cy="12" r="8.5" fill="currentColor" opacity=".9"/><rect x="9.2" y="9.2" width="5.6" height="5.6" fill="#f3e9d2" transform="rotate(0 12 12)"/>'),
  deck: S('<rect x="4" y="5" width="11" height="15" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 3h10.4A1.6 1.6 0 0 1 20 4.6V17" fill="none" stroke="currentColor" stroke-width="1.8"/>'),
  map: S('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  gear: S('<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  sword: S('<g transform="rotate(45 12 12)"><path d="M12 1.5l1.9 3V15h-3.8V4.5z" fill="currentColor"/><path d="M12 3.2V14.6" stroke="rgba(255,255,255,.55)" stroke-width=".7"/><rect x="7" y="15" width="10" height="2" rx="1" fill="currentColor"/><rect x="11" y="17" width="2" height="4" fill="currentColor"/><circle cx="12" cy="22" r="1.4" fill="currentColor"/></g>'),
  swords: S('<path d="M5 3.5l10 10M3.8 7.6V3.5h4.1M19 3.5l-10 10M16.1 3.5h4.1v4.1M8 17l-3 3M16 17l3 3M6.5 15.5l2 2M17.5 15.5l-2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  shield: S('<path d="M12 2.8l7.5 2.8v5.9c0 4.8-3.2 8.3-7.5 9.9-4.3-1.6-7.5-5.1-7.5-9.9V5.6z" fill="currentColor"/>'),
  shieldO: S('<path d="M12 2.8l7.5 2.8v5.9c0 4.8-3.2 8.3-7.5 9.9-4.3-1.6-7.5-5.1-7.5-9.9V5.6z" fill="none" stroke="currentColor" stroke-width="2"/>'),
  up: S('<path d="M12 4l6.5 7h-4v8.5h-5V11h-4z" fill="currentColor"/>'),
  down: S('<path d="M12 20l6.5-7h-4V4.5h-5V13h-4z" fill="currentColor"/>'),
  swirl: S('<path d="M12 12m-1.5 0a1.5 1.5 0 1 1 3 0a3 3 0 1 1-6 0a4.5 4.5 0 1 1 9 0a6 6 0 1 1-12 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  question: S('<path d="M9 9a3 3 0 1 1 4.2 2.7c-.8.4-1.2 1-1.2 1.9v.9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.3" fill="currentColor"/>'),
  zzz: S('<path d="M5 6h6l-6 7h6M13 12h5l-5 6h5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>'),
  run: S('<path d="M13.5 5.5a1.6 1.6 0 1 0 0-.01M10 21l2-5.5-2.5-2.5 1.5-4.5 3.5 3h3M9 9.5l-3 2.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'),
  star: S('<path d="M12 3l2.5 6 6.5.5-5 4.2 1.6 6.3L12 16.6 6.4 20l1.6-6.3-5-4.2 6.5-.5z" fill="currentColor"/>'),
  flame: S('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.2 2.2-5 3.4-7.6.4 1.6 1.2 2.6 2.3 3 0-3 1.6-5.6 3.8-7.2-.4 2.6.6 4.3 2.1 6.3 1.1 1.5 1.4 3 1.4 4.6C18.5 18.4 15.9 21 12 21z" fill="currentColor"/>'),
  drop: S('<path d="M12 3c3.5 4.6 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.4 6-11z" fill="currentColor"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  back: S('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  sound: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  book: S('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  potion: S('<path d="M9.5 3h5M10.2 3v4.2L6.3 13a6.2 6.2 0 1 0 11.4 0l-3.9-5.8V3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  pile: S('<rect x="5" y="4" width="12" height="16" rx="1.5" fill="currentColor" opacity=".35"/><rect x="7" y="6" width="12" height="16" rx="1.5" fill="currentColor"/>'),
  discard: S('<rect x="6" y="6" width="12" height="16" rx="1.5" fill="currentColor" transform="rotate(14 12 14)"/><rect x="6" y="4" width="12" height="16" rx="1.5" fill="currentColor" opacity=".4" transform="rotate(-8 12 12)"/>'),
  fire2: S('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.2 2.2-5 3.4-7.6.4 1.6 1.2 2.6 2.3 3 0-3 1.6-5.6 3.8-7.2-.4 2.6.6 4.3 2.1 6.3 1.1 1.5 1.4 3 1.4 4.6C18.5 18.4 15.9 21 12 21z" fill="currentColor"/>'),
  // 地图节点
  claw: S('<path d="M4.5 2.5C9 8 9 15 5 21.5 6.4 15 6.2 9 3 3.6zM11 1.5c4.6 6 4.6 13.5.5 21 1.5-7 1.2-13.7-2.1-19.9zM17.5 2.5C22 8 22 15 18 21.5 19.4 15 19.2 9 16 3.6z" fill="currentColor"/>'),
  demon: S('<path d="M3 2c1 4 3 6 5.5 7C9.6 7.6 10.7 7 12 7s2.4.6 3.5 2C18 8 20 6 21 2c1 5-.3 9-2.6 11 .4 4.4-2.6 8.5-6.4 8.5S5.2 17.4 5.6 13C3.3 11 2 7 3 2z" fill="currentColor"/><path d="M8.2 13.1l2.6 1.3M15.8 13.1l-2.6 1.3" stroke="#f6eedb" stroke-width="1.9" stroke-linecap="round"/><path d="M9.4 18.2l1-1.5 1.6 1.4 1.6-1.4 1 1.5" stroke="#f6eedb" stroke-width="1.3" fill="none" stroke-linejoin="round"/>'),
  cloud: S('<path d="M3.5 15.6a3.9 3.9 0 0 1 3.7-5.4 5.4 5.4 0 0 1 10.2 1A3.5 3.5 0 0 1 18 18.2H6.2a2.7 2.7 0 0 1-2.7-2.6z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M12.6 16.3a2.3 2.3 0 1 1 2.3-2.3c0 2.4-2.9 3.4-5 2.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 6.2l1.3-2.2M12 4.8V2.2M17 6.2l-1.3-2.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  cash: S('<circle cx="12" cy="12" r="9.6" fill="currentColor"/><circle cx="12" cy="12" r="7.4" fill="none" stroke="#f6eedb" stroke-width="1"/><rect x="9.1" y="9.1" width="5.8" height="5.8" fill="#f6eedb"/>'),
  camp: S('<path d="M12 2.2c.8 3 4.5 4.6 4.5 8.9a4.5 4.5 0 0 1-9 0c0-2.1 1-3.4 2.2-4.3.2 1.7.8 2.6 1.7 2.8-.4-2.5-.3-5.2.6-7.4z" fill="currentColor"/><path d="M4 21.2l16-4.2M20 21.2L4 17" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'),
  chest: S('<path d="M3 10.5c0-4 3-6.5 9-6.5s9 2.5 9 6.5z" fill="currentColor" opacity=".72"/><path d="M3 11h18v9.5H3z" fill="currentColor"/><rect x="10.2" y="9" width="3.6" height="5.4" rx=".9" fill="#f6eedb"/><circle cx="12" cy="12.4" r=".9" fill="currentColor"/>'),
};

// 敌人意图图标
export function intentIcon(i) {
  switch (i) {
    case 'atk':
      return ICON.sword;
    case 'atkdef':
      return ICON.sword + ICON.shield;
    case 'atkdebuff':
      return ICON.sword + ICON.swirl;
    case 'atkbuff':
      return ICON.sword + ICON.up;
    case 'def':
      return ICON.shield;
    case 'buff':
      return ICON.up;
    case 'debuff':
      return ICON.swirl;
    case 'special':
      return ICON.star;
    case 'escape':
      return ICON.run;
    case 'sleep':
      return ICON.zzz;
    default:
      return ICON.question;
  }
}
export const INTENT_NAME = { atk: '攻击', atkdef: '攻击并防御', atkdebuff: '攻击并施咒', atkbuff: '攻击并蓄力', def: '防御', buff: '蓄力', debuff: '施咒', special: '异术', escape: '逃跑', sleep: '沉睡', unknown: '未知' };
