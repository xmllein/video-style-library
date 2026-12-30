# 视频工作库

做视频用的素材库。挑一套风格，挑几个动作，排好版式，在浏览器里直接导出 MP4。

**在线打开：<https://xmllein.github.io/video-style-library/>**

> A browser-based library for making short videos: 16 renderable skins, 79 motion templates, 11 layouts, 326 live visual effects and 264 named motion techniques. Pick, preview, edit the text and export an MP4 in Chrome. Your files stay in the browser. The interface is in Chinese.

## 里面有什么

| 层 | 分区 | 数量 |
| --- | --- | --- |
| 审美 | 视频风格 | 107，其中 16 套皮肤能直接套动作导出 |
| 审美 | 年代史与机器技法 | 527 = 年代史 333 + 机器技法 194，326 种有样片、能直接套 |
| 专业认知 | 动效手法 | 264，循环小动画加提示词 |
| 专业认知 | 镜头配方 | 150，每个有参数表、易错点和参考代码，来自 video-shotcraft |
| 专业认知 | 口播动效 | 108，按口播挑字卡、标注、数据和转场，来自 video-talkcraft，本库只放说明和链接 |
| 自己的风格 | 动作白模 | 79，去掉颜色字体只留骨架 |
| 自己的风格 | 版式 | 11，人、看板、录屏怎么摆 |
| 自己的风格 | 风格混搭 | 挑几种两两组合，看中的收进库 |
| 自己的风格 | 我的指纹 | 配色、栏目名、章节进度、形象、浓淡，每条片自动带上 |

## 做一条片

1. 在“动作白模”里点“加入片单”，再点“去做片”。
2. 改文案、字幕、版式、章节、换场，放进自己的录屏和口播。
3. 先点“先试 1 秒”，没问题再点“导出 MP4”。

用电脑上的 Google Chrome 打开。素材只在浏览器里读，不上传。

现成的例子：[三层方法示范](https://xmllein.github.io/video-style-library/render.html?load=films/三层方法示范.json)。

“整段视频换年代”模式：选一条视频和一种画面效果，导出处理后的整段。

## 在线版和本地版的区别

在线版能预览、改、导出。片单、混搭和指纹只存在你的浏览器里，也可以下载成文件。

想让 AI 帮忙排片，或者往库里加自己的素材，用本地版。需要 Node.js 22 或更新的版本，不用装依赖：

```bash
git clone https://github.com/xmllein/video-style-library.git
```

```bash
node video-style-library/tools/serve.mjs
```

然后打开 `http://localhost:5173/`。服务只监听本机，换端口用 `PORT=5174`。

页面顶部“复制给 AI 的开场白”，贴上口播稿发给 Claude Code 之类的工具，它会读 [给AI看.md](给AI看.md) 和 [目录.md](目录.md)，把片单写进 `films/`。

## 往里加东西

| 加什么 | 改哪里 |
| --- | --- |
| 样片（风格、动作、版式） | `node tools/add.mjs 文件 --type 风格 --name 名字`，需要 ffmpeg，步骤见 [入库方法.md](入库方法.md) |
| 新皮肤 | `engine/skins.js`：继承 `Skin`，改颜色字体；说明写进 `data/skins-info.mjs`，示范片写进 `data/skin-demos.mjs` |
| 新动作 | `engine/moves-b.js`：加一条 `add(...)`，只用 `s.text` `s.panel` `s.line` 等方法，不写颜色 |
| 新版式 | `engine/layouts.js` |
| 新画面效果 | `engine/eras.js` 或 `engine/machine.js`：加一条 `e("slug", "GLSL")`，再跑 `node tools/era-render.mjs slug` 出样片 |
| 新预设 | `data/presets.mjs` 加一条，样片放 `previews/编号.mp4` 和 `.jpg` |

`目录.md`、`catalog.json`、`data/films.json` 自动生成，不要手改。

检查脚本要先 `npm install`，并装好 Chrome（路径不在默认位置时用 `CHROME=` 指定）。先启动服务，再跑 `node tools/check.mjs 输出目录 look`，后一项还可以写 `moves`、`talk`、`own`、`studio`、`out`、`out2`。

## 许可

代码和本库自己写的文字用 [MIT](LICENSE)。样片、字体和外部预设各有各的许可，用之前看 [CREDITS.md](CREDITS.md)。
