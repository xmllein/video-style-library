// “复制给 AI”的各种文字：风格、动作、画面效果、镜头、口播动效、入库指令、开场白
import { SOURCES } from "../data/presets.mjs";
import { skinOf, isMix } from "../engine/mix.js";
import { MOVE } from "../engine/moves.js";
import { palette } from "./dom.js";

/** 库的文件夹名，写进给 AI 的路径里 */
export const HOME = "video-style-library";
/** 没写入库日期的条目都算这一天 */
export const FIRST = "2026-12-28";

SOURCES.mix = { name: "我的混搭" };
SOURCES.added = { name: "自己入库" };
export const GRADE = { A: "A 换题即用", B: "B 换题要改", C: "C 特定主题" };
export const sourceLink = (s) => SOURCES[s.src].url?.(s.ref);
const how = (s) => [s.how, SOURCES[s.src].how?.(s.ref)].filter(Boolean).join(" ");
const place = (u) => (/^https:/.test(u) ? u : `${HOME}/${u}`);

export const mineText = (m) => `【${m.type}】${m.name}（${m.id}，自己入库）\n${m.look ? `画面：${m.look}\n` : ""}${m.fit ? `适合：${m.fit}\n` : ""}${m.palette?.length ? `配色（取自样片）：${m.palette.join(" ")}\n` : ""}样片：${HOME}/previews/mine/${m.id}${m.still ? ".jpg" : ".mp4"}${m.move ? `\n白模动作：${m.move}` : ""}${m.src ? `\n出处：${m.src}` : ""}\n只参考样子，不照搬原片的文案、人脸和标志`;

export const todoText = (m) => `照 ${HOME}/入库方法.md，把库里的“${m.name}”（${m.id}）补全：${m.todo}。联系表在 ${HOME}/previews/mine/${m.id}-sheet.jpg。`;

export async function styleText(s) {
  if (s.mine) return mineText(s.mine);
  if (s.skin) {
    const T = Object.fromEntries(Object.entries(skinOf(s.skin).T).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]));
    return `【视频风格】${s.name}（${s.skin}）\n画面：${s.look}\n适合：${s.fit}\n配色：底 ${T.bg}，字 ${T.ink}，主色 ${T.accent}（字 ${T.onAccent}），辅色 ${T.accent2}，重点 ${T.alert || T.accent}\n字体：${T.font.split(",")[0].replace(/"/g, "")}；圆角 ${T.r}；线宽 ${T.lw}${T.fps ? `；动画每秒 ${T.fps} 格` : ""}\n用法：${isMix(s.skin) ? "混搭，" : `${HOME}/engine/skins.js 里的 "${s.skin}"，`}片单 JSON 写 "skin": "${s.skin}"，任意动作都能套`;
  }
  const S = SOURCES[s.src], colors = await palette(`previews/${s.id}.jpg`), link = sourceLink(s);
  return `【视频风格】${s.name}（${s.ref || s.id}）\n画面：${s.look}\n适合：${s.fit}\n${colors.length ? `配色（取自样片）：${colors.join(" ")}\n` : ""}做法：${how(s)}\n复用：${GRADE[s.grade]}\n来源：${S.name}${link ? " " + link : ""}${S.credit ? `\n署名：${S.credit}` : ""}`;
}

export const moveText = (m) => `【动作】${m.zh}（${m.slug}）\n动作：${m.desc}\n节奏：${m.beat}\n时长：${m.dur} 秒，横、竖、方都能用\n口播例句：${m.say}\n用法：${HOME}/engine/moves.js 里的 "${m.slug}"；片单 JSON：\n${JSON.stringify(m.trans ? { move: "（下一个动作）", trans: m.slug } : { move: m.slug, dur: m.dur, data: m.data }, null, 2)}\n只定位置和节奏，颜色、字体、质感用所选风格`;

export const atlasText = (a) => a.kind === "machine"
  ? `对画面做“${a.zh}”（${a.en}）处理：${a.text} 保留原来的人物、动作和构图，只改画面效果。Visual effect: ${a.en}.`
  : `把画面做成 ${a.decade.replace("s", " 年代")}“${a.zh}”（${a.en}）的效果：${a.text} 保留原来的人物、动作和构图，只改成像质感。Visual style: ${a.en}, ${a.decade}.`;

const ownText = (kind, s) => `【${kind}】${s.zh}（${s.id}）\n画面：${s.sum}\n适合：${s.use}\n时长：${s.dur}\n做法：${s.how}\n容易出错：${s.pits.join("；")}\n${s.move ? `现成白模：片单 JSON 写 "${MOVE_IS_TRANS.has(s.move) ? "trans" : "move"}": "${s.move}"\n` : ""}${s.layout ? `现成版式：片单 JSON 写 "layout": "${s.layout}"\n` : ""}${s.skin ? `现成皮肤：片单 JSON 写 "skin": "${s.skin}"\n` : ""}来源：本库自己从参考片拆出来的手法，可以商用；颜色、字体、文案用这条片自己的`;
const MOVE_IS_TRANS = new Set(["blur-dip", "to-corner-card", "frame-dock", "scroll-whip"]);
export const shotText = (s) => s.mine ? ownText("镜头", s) : `【镜头】${s.zh}（${s.id}）\n画面：${s.sum}\n适合：${s.use}\n时长：${s.dur}\n能量：${s.energy}\n做法：先读 ${HOME}/${s.md}，参数表和“已知坑”照着来；参考代码在 ${HOME}/${s.demo}\n${s.move ? `现成白模：片单 JSON 写 "move": "${s.move}"，能直接套皮肤导出\n` : ""}颜色、字体、文案用这条片自己的，只拿镜头和节奏\n来源：video-shotcraft（Vincentwei1021，Apache-2.0）https://vincentwei1021.github.io/video-shotcraft/`;

export const talkText = (s) => s.mine ? ownText("口播动效", s) : `【口播动效】${s.zh}（${s.id}）\n画面：${s.sum}\n适合：${s.use}\n要准备：${s.input.join("、")}\n时长：${s.dur}\n做法：先读 ${place(s.md)}，参数表和“已知坑”照着来；参考代码在 ${place(s.demo)}\n${s.move ? `相近的白模：片单 JSON 写 "${MOVE[s.move].trans ? "trans" : "move"}": "${s.move}"，能直接套皮肤导出\n` : ""}关键动作对到口播念出那个词的时刻；颜色、字体、文案用这条片自己的\n来源：video-talkcraft（Vincentwei1021）${s.page}\n许可：PolyForm Noncommercial 1.0.0，它的配方卡和代码只能非商用；客户片、带货片要用，先找作者授权`;

const ADD_ASK = {
  动作: "剥掉颜色和字体，做成白模动作，横、竖、方都能用，再套两套皮肤给我看",
  版式: "写清人、看板、标题条各占多大、谁先进场",
  风格: "写清底色、主色、字体、质感和换场，写到照着能做出来",
};
export const addText = (type) => `把我发的这段视频收进视频工作库，照 ${HOME}/入库方法.md 做。\n类型：${type}\n文件：（把视频或截图拖进来）\n看中的地方：（比如 第 12 到 16 秒，卡片连着翻过去那一下）\n要求：${ADD_ASK[type] || ADD_ASK.风格}。不要照搬原片的文案、人脸和标志。`;

export const briefText = () => `请用视频工作库做一条片。\n库在 https://github.com/xmllein/video-style-library ，本地没有就先 clone，再运行 node video-style-library/tools/serve.mjs。\n先读 ${HOME}/给AI看.md，再从 ${HOME}/目录.md 里挑：先定一套皮肤，再按口播逐句挑动作，然后排版式。写成片单存到 ${HOME}/films/，把做片页地址发给我。\n画幅：横 16:9\n口播稿：（贴在这里）`;
