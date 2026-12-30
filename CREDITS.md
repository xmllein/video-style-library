# 来源与许可

MIT 只覆盖本库的代码和自己写的文字。下面这些内容按各自的许可使用。

| 内容 | 来源 | 许可与用法 |
| --- | --- | --- |
| 动效手法（264 个动画、名称、释义、示例提示词） | [showheyohtaki/motion-prompt](https://github.com/showheyohtaki/motion-prompt)，© 2026 Shohei Ohtaki | MIT，原文件未改动，许可在 [vendor/motion-prompt/LICENSE](vendor/motion-prompt/LICENSE)。中文“用途”是本库补写的 |
| 镜头配方（124 张配方卡、参考代码、54 张封面和 96 张样片截图） | [Vincentwei1021/video-shotcraft](https://github.com/Vincentwei1021/video-shotcraft) | Apache-2.0，原文件未改动，许可在 `vendor/video-shotcraft/LICENSE`，手法出处在 `vendor/video-shotcraft/shots/ATTRIBUTION.md`。中文名是本库起的；样片在线播放，不存本地；它的截图、贴图、音频没有收录。`engine/moves-c.js` 的 8 个白模参考它的手法重写 |
| 口播动效（108 条的名称、分类） | [Vincentwei1021/video-talkcraft](https://github.com/Vincentwei1021/video-talkcraft)，Copyright (c) 2026 Vincent Wei | 原项目是 [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)，商用要先找作者授权。这里没有收录它的配方卡、代码和图片，只有本库自己写的说明和指向原仓库的链接；样片从原项目网站在线播放 |
| 年代史和机器技法的条目名称、分类 | [Lens & Look Atlas](https://atlas.letz.ai/) | 中文名和说明是本库自己写的。官方提示词和图例没有收录，点开时才向原站读取，图片许可各不相同，用前看“出处” |
| 年代和机器技法样片（`previews/era/`） | 本库用着色器生成，素材是 Higgsfield 生成的虚构人物 | 模拟的是外观，不是原工艺或原算法 |
| lemo-opuscar 样片（`previews/op-*`） | [Lemo-Opuscar by Lemomo (LemoLab)](https://github.com/lemomo-ai/lemo-opuscar) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，已裁剪、缩小、去声。风格文件是 CC BY-NC，没有收录，只用自己的话概括。片中第三方素材见下 |
| explainer-video 样片（`previews/ev-*`） | [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video) | MIT，许可在 [licenses/explainer-video-MIT.txt](licenses/explainer-video-MIT.txt) |
| stickman-video-director 样片（`previews/st-*`） | [doorlessai/stickman-video-director](https://github.com/doorlessai/stickman-video-director) | MIT，许可在 [licenses/stickman-video-director-MIT.txt](licenses/stickman-video-director-MIT.txt)。部分是本库作者用它做的片 |
| 作者的成片（`previews/my-*`） | 本库作者 | 只供看风格，不在 MIT 范围内。“实物连锁反应”“锻打火花”“蜡笔立体书”里的 3D 模型来自 [NVIDIA SimReady Assets](https://huggingface.co/datasets/nvidia/simready-assets)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，已转换格式、压缩贴图，部分改色 |
| AI 样片（`previews/ai-*`）、示范头像、雨巷素材（`content/demo/`） | Higgsfield 生成 | 人物为虚构 |
| 三层结构、动作白模化、风格混搭、个人指纹这几个想法 | 一条讲“视觉素材库”的口播视频 | 只借方法。代码、文案、配色、示例名称都是本库自己写的，没有收录原视频的画面、栏目名和形象 |
| 字体（`fonts/`） | 思源黑体、思源宋体（Noto CJK）、站酷快乐体、JetBrains Mono、League Spartan | SIL OFL 1.1，中文字体已裁剪字符，许可全文在 `fonts/OFL-*.txt` |

## lemo-opuscar 样片里的第三方素材

完整清单在原仓库每个风格目录的 CREDITS 里。画面用到实拍、地图或外部模型的有这三条：

- **字幕新闻**（`op-caption-news`）：实拍和照片来自 Wikimedia Commons，经原片裁剪、调色并加字幕。
  - [Te veel bijen in de Biesbosch…](https://commons.wikimedia.org/wiki/File:Te_veel_bijen_in_de_Biesbosch_door_bijenkasten_in_de_Noordwaard_-_Altena_TV.webm)，Altena TV，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
  - [Apis mellifera flying x40 SlowMotion01](https://commons.wikimedia.org/wiki/File:Apis_mellifera_flying_x40_SlowMotion01.webm)，Phonon.b，CC BY 4.0
  - [Slow Motion Bee Flight](https://commons.wikimedia.org/wiki/File:Slow_Motion_Bee_Flight_-_Close-up_video_of_honey_bees.webm)，Martin J. Calabrese，CC BY 3.0
  - [Bees flying in HD in slow motion](https://commons.wikimedia.org/wiki/File:Bees_flying_in_HD_in_slow_motion.webm)，Midsummer Bees，CC BY 3.0
  - [Three bee packages for Park](https://commons.wikimedia.org/wiki/File:Three_bee_packages_for_Park_(16272512611).jpg)，Virginia State Parks，[CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
  - 其余来自美国农业部和美国地质调查局，公有领域
- **立体地图解说**（`op-map-explainer`）：影像 [Sentinel-2 cloudless 2016](https://s2maps.eu) by EOX IT Services GmbH（含修改过的 Copernicus Sentinel 数据 2016 和 2017），CC BY 4.0；高程 AWS Terrain Tiles；航道 © OpenStreetMap contributors，ODbL 1.0。
- **产品拆解**（`op-teardown`）：键盘结构来自 [foostan/crkbd](https://github.com/foostan/crkbd)，CC BY 4.0，有简化。

认为哪条素材不该放在这里，请提 issue，会尽快处理。
