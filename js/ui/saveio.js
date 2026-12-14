// 存档导出 / 导入：把本机全部进度打包成一段存档码（或一个文本文件），换设备时粘贴恢复
import { h } from './dom.js';
import { modal, confirmBox, toast } from './overlays.js';
import { persistMeta, persistSettings, persistRun } from './state.js';
import { nav } from './nav.js';
import { snapshot, encodeSave, decodeSave, restoreSave } from '../core/save.js';
import { RUN_VERSION } from '../engine/run.js';
import { CHARACTERS } from '../data/characters.js';
import { ACTS } from '../data/enemies.js';
import { realmName } from '../engine/growth.js';
import { cnNum } from '../core/util.js';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (t, sep = '-') => {
  const d = new Date(t);
  return `${d.getFullYear()}${sep}${pad(d.getMonth() + 1)}${sep}${pad(d.getDate())}`;
};
const when = (t) => `${stamp(t)} ${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}`;

// 存档里有什么：局数、各主角修为、进行中的一局
export function describe(o) {
  const m = o.meta;
  const t = m.totals || {};
  const out = [t.runs ? `已游历 ${t.runs} 局 · 功成 ${t.wins || 0} 次` : '尚未走完过一局'];
  const g = Object.entries(m.grow || {})
    .filter(([id, x]) => CHARACTERS[id] && x?.lv)
    .map(([id, x]) => `${CHARACTERS[id].title} ${realmName(x.lv)}`);
  if (g.length) out.push('修为：' + g.join(' · '));
  const r = o.run;
  if (r && r.v !== RUN_VERSION) out.push('进行中的一局来自旧版本，不会保留');
  else if (r && CHARACTERS[r.char] && !['victory', 'defeat'].includes(r.screen)) {
    const ch = CHARACTERS[r.char];
    out.push(`进行中：${r.daily ? '每日一卷 · ' : ''}${ch.title}·${ch.name} · ${ACTS[r.act]?.name || ''} 第${cnNum(Math.max(1, r.floor || 1))}层`);
  }
  if (o.t) out.push('导出于 ' + when(o.t));
  return out;
}

// 先把内存里的最新进度落盘（战斗动画进行中不存半个动作，用上一次的存档）
function current() {
  persistMeta();
  persistSettings();
  if (!nav.cur?.busy?.()) persistRun();
  return snapshot();
}

async function copyText(text, ta) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  try {
    ta.focus();
    ta.select();
    return document.execCommand('copy');
  } catch (e) {
    return false;
  }
}

// 手机上优先走系统分享（可存到「文件」或发给自己），电脑上直接下载
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'text/plain' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '山海墨卷存档' });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

export async function exportSave() {
  const o = current();
  let code;
  try {
    code = await encodeSave(o);
  } catch (e) {
    return toast('导出失败：' + e.message, 2400);
  }
  const info = describe(o);
  const ta = h('textarea.save-code', { readonly: true, spellcheck: 'false', rows: 4 });
  ta.value = code;
  ta.addEventListener('focus', () => ta.select());
  const body = h(
    'div.save-io',
    h('div.save-sum', info.map((l) => h('div', { text: l }))),
    ta,
    h('div.save-note', { text: `存档码共 ${code.length} 字。复制下来或存成文件，在另一台设备的「设置 → 存档 → 导入」里即可恢复。` }),
  );
  modal({
    title: '导出存档',
    body,
    buttons: [
      {
        label: '存为文件',
        onClick: () => {
          const text = ['山海墨卷 · 存档', ...info, '在游戏「设置 → 存档 → 导入」中选择这个文件，或粘贴下面这一行，即可恢复。', '', code, ''].join('\n');
          saveFile(`shanhai-save-${stamp(o.t, '')}.txt`, text).then((ok) => ok && toast('已存为文件'));
          return false;
        },
      },
      {
        label: '复制',
        onClick: () => {
          copyText(code, ta).then((ok) => toast(ok ? '已复制存档码' : '复制失败，请在文本框里全选后手动复制', ok ? 1600 : 2600));
          return false;
        },
      },
      { label: '完成', primary: true },
    ],
  });
}

export function importSave() {
  const ta = h('textarea.save-code', { spellcheck: 'false', rows: 4, placeholder: '在此粘贴存档码' });
  const file = h('input', { type: 'file', accept: '.txt,text/plain', style: { display: 'none' } });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > 4e6) return toast('这不是存档文件', 2000);
    ta.value = await f.text();
    toast('已读取文件');
  });
  const tools = h('div.save-tools');
  if (navigator.clipboard?.readText) {
    tools.append(
      h('button.chip', {
        text: '从剪贴板粘贴',
        onclick: async (e) => {
          e.stopPropagation();
          try {
            ta.value = await navigator.clipboard.readText();
          } catch (err) {
            toast('读不到剪贴板，请在文本框里直接粘贴', 2400);
          }
        },
      }),
    );
  }
  tools.append(h('button.chip', { text: '选择存档文件', onclick: (e) => (e.stopPropagation(), file.click()) }), file);
  const body = h(
    'div.save-io',
    h('div.save-note', { html: '粘贴存档码，或选择导出的存档文件。<br><b>导入会覆盖本机的全部进度、记录与设置。</b>' }),
    ta,
    tools,
  );
  let busy = false;
  const m = modal({
    title: '导入存档',
    body,
    buttons: [
      { label: '取消' },
      {
        label: '导入',
        primary: true,
        onClick: () => {
          if (busy) return false;
          busy = true;
          decodeSave(ta.value)
            .then(async (o) => {
              m.close();
              const ok = await confirmBox(`用这份存档覆盖本机进度？<br><small>${describe(o).join('<br>')}</small>`, '覆盖并载入', '取消');
              if (!ok) return;
              restoreSave(o);
              toast('已导入，正在重新载入…');
              setTimeout(() => location.reload(), 500);
            })
            .catch((e) => toast(ta.value.trim() ? e.message : '请先粘贴存档码或选择文件', 2400))
            .finally(() => (busy = false));
          return false;
        },
      },
    ],
  });
}
