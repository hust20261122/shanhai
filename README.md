# 山海墨卷

《山海经》妖兽 × 五行符箓的水墨风卡牌构筑（roguelike deckbuilder）。纯前端、零依赖、无需构建，装到手机主屏后可完全离线游玩。

- 三位主角：剑修·凌霜（飞剑）、丹修·炎昭（丹炉）、灵修·青芜（灵种）
- 五行相生：顺着 木→火→土→金→水 出牌即相生，触发牌上「木生」等效果并攒一点「势」；势整场累积、不会断，满 5 点五行归一（灵力、抽牌、全体伤害）
- 三卷地图（青丘 / 昆仑 / 归墟），每卷 12 层 + 首领；十重「天劫」难度
- 跨局成长：每局得分化为主角的「修为」，炼气→筑基→结丹……逐级突破，开局更从容（生命、金币、丹药、法宝、开局有势、归一更强……）；打过的牌收进「藏经阁」，4 级起可带入开局，同一张收录满 3 局即「参悟」，带入时已升级
- 自动存档，随时退出、随时继续；横屏竖屏都能玩
- 每日一卷：每天一张固定的山海图，主角三人轮换，记录当日最好成绩
- 水墨画出来的山海经异兽（38 只，按原文「拼」出九首、一足、六足四翼……）与三位主角立绘；148 张牌各有一幅现画的水墨小景（寒江孤影、金戈铁马、龙戏珠……）；卡面、状态、地图节点都是图标
- 宋元浅绛山水的画面：每个场景的背景按墨分五色现画（远山淡、近山浓，皴擦、苔点、松针、留白云雾、孤舟芦苇；归墟是旋涡与卷浪，山海图上一条蜿蜒的河）；面板是绫绢装裱加回纹边，按钮是一笔浓墨或朱砂，顶栏黑漆描金；50 件法宝、16 种丹药各画一件器物（铜镜、葫芦、宝塔、编钟……），15 个奇遇各有一幅插图；地图节点是一圈圆相、精英是一方朱印，「结束回合」也是盖印
- 出牌预演（斩杀印、伤害斜纹）、动画中可预约出牌、妖兽回合点按快进、主角与首领台词
- 点选或悬停手牌时旁边浮出释义：完整描述加上其中每个词条的解释；牌面上状态与流派机制直接写名字（寒霜 2、飞剑 +1），「木生」写明接在哪一行之后触发；灵品青玉框、仙品鎏金框（回纹角花、黑漆金字名牌、金箔底，流光定时扫过）；数值随局势变化的牌，基数写在签里，公式另起一行
- 省电：闲置 15 秒画面完全静止、60 秒后音频挂起；设置里有「省电模式」

体验与性能评审见 [REVIEW.md](REVIEW.md)。

## 本地运行

在本目录启动任意静态服务器即可（ES 模块不能直接用 file:// 打开）：

```bash
python3 -m http.server 8124
```

然后浏览器打开 http://localhost:8124 。

## 装到手机（离线）

把整个 `shanhai/` 目录（`tools/` 可不传）部署到任意 HTTPS 静态托管，例如 Firebase Hosting、GitHub Pages、Cloudflare Pages。手机浏览器打开后：

- iPhone（Safari）：分享 → 添加到主屏幕
- Android（Chrome）：菜单 → 安装应用 / 添加到主屏幕

首次打开会由 Service Worker 缓存全部资源（约 2.8 MB），之后断网也能玩（飞机上 OK）。

## 修改后

- 改了任何文件，部署前运行 `python3 tools/gen_sw.py`，更新离线缓存版本号。
- 新增了界面上的汉字，运行 `python3 tools/build_fonts.py` 重新裁剪字体（需要 `uv`，原始字体放在 `tools/fonts-src/`，不入库，下载地址见脚本开头）。
- 图标：`uv run --no-project --with fonttools python3 tools/make_icons.py`（macOS）。

## 开发工具

- 平衡模拟（macOS 自带 JavaScriptCore，无需 Node）：

  ```bash
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tools/sim.js -- 150 all 0
  ```

  参数依次为：局数、角色（sword / alchemy / spirit / all）、天劫等级、修为等级（可省，默认 1，用来看成长后的强度）。每个角色还会按卷列出五行数据：每战相生几次、几成战斗能打出五行归一。机器人策略很简单，胜率远低于真人，主要用来发现报错和看哪个敌人过强。
- 地址后加 `?debug` 会把当前战斗暴露为 `window.__combat`，方便在控制台调试。
- 异兽图谱：本地起服务后打开 `tools/beasts.html`（`?big` 大图，`?ids=lili,kui` 只看几只），调 `js/ui/beasts.js` 里的造型参数时用；`?cards` 看全部卡牌插画（`?cards&ids=jian_zhan,qinglong` 只看几张，标题栏显示总耗时和最慢的一张），改 `js/ui/cardink.js` 的场景表时用。
- 山水背景：打开 `tools/shanshui.html`（`?t=title,kunlun` 只看几个主题，`?p` 竖屏尺寸，`?s=` 换种子，`?z=` 缩放；标题栏显示总耗时），调 `js/ui/shanshui.js` 时用。
- 法宝图谱：打开 `tools/relics.html`，摆出全部法宝与丹药图标（`?ids=hulu,bagua` 只看几件），改 `js/ui/relicink.js` 时用。
- 卡面排版：打开 `tools/cards.html`，按游戏里的样式摆出全部卡牌（含升级版），描述放不下的标红框，标题栏显示放不下的张数（`?bad` 只看这些，`?up` 只看升级版，`?ids=` 只看几张）。改卡牌文字或 `css/card.css` 后看一眼。

## 结构

```
index.html            入口
css/                  base / card / combat / screens / compact（小屏字号补偿）/ skin（装裱、笔刷按钮、朱印等皮肤层）
js/core/              随机数、五行、存档等基础模块
js/engine/            纯逻辑引擎（战斗、地图、一局流程），可无界面运行
js/data/              卡牌、敌人、法宝、丹药、角色、奇遇、台词（barks.js）
js/ui/                舞台缩放、程序化水墨美术（山水背景在 shanshui.js，异兽与主角在 beasts.js，卡牌插画与奇遇小景在 cardink.js，法宝丹药在 relicink.js，笔刷、装裱、朱印在 skin.js）、合成音效、闲置省电（idle.js）、各个界面
tools/                字体裁剪、图标、Service Worker 生成、模拟器
DESIGN.md             设计文档
```

## 授权

字体均为 SIL Open Font License 1.1：马善政楷书（Ma Shan Zheng）、志莽行书（Zhi Mang Xing）、霞鹜文楷（LXGW WenKai）。美术与音效全部由代码实时生成。仅供个人使用。
