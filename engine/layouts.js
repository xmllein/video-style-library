// 版式：一段画面里，人、看板、录屏、标题条各摆在哪。动作画进看板（子画布），所以任意动作能放进任意版式。
// at(R, k) 返回各块的位置，R 是可用区域。block：face 人像竖框、board 看板、avatar 圆头像、head 标题条、screen 录屏、talk 满屏口播、cards 侧边卡
import { Kit, E, seg, lerp } from "./kit.js";
const G = 30, cut = (R, p, side) => (side ? [{ ...R, w: R.w * p - G / 2 }, { ...R, x: R.x + R.w * p + G / 2, w: R.w * (1 - p) - G / 2 }] : [{ ...R, h: R.h * p - G / 2 }, { ...R, y: R.y + R.h * p + G / 2, h: R.h * (1 - p) - G / 2 }]);
const corner = (R, k, p = .3) => { const h = Math.min(R.w, R.h) * (k.port ? .28 : p); return { x: R.x + R.w - h * .9, y: R.y + R.h - h * .92, w: h, h }; };
export const LAYOUTS = [
  ["full", "满屏动作", "没有人，动作自己占满画面", "片头、金句、换段；一条片里最常用", "动作", (R) => ({})],
  ["person-left", "左人右板", "人像竖框在左，看板在右；竖屏时板在上、人在下", "边讲边看步骤、清单、数据", "人＋看板", (R, k) => { if (k.port) { const [a, b] = cut(R, .56); return { board: a, face: b }; } const [a, b] = cut(R, .32, 1); return { face: a, board: b }; }],
  ["person-right", "右人左板", "看板在左，人像竖框在右；竖屏时人在上、板在下", "和左人右板交替用，避免一直一个样", "人＋看板", (R, k) => { if (k.port) { const [a, b] = cut(R, .42); return { face: a, board: b }; } const [a, b] = cut(R, .68, 1); return { board: a, face: b }; }],
  ["half", "人板对半", "人和看板各占一半", "对比、两边都重要的一段", "人＋看板", (R, k) => { const [a, b] = cut(R, .5, !k.port); return { face: a, board: b }; }],
  ["corner-board", "整屏板＋头像压角", "看板铺满，圆头像压在右下角", "内容多、要看清细节，但人不能消失", "人＋看板", (R, k) => ({ board: R, avatar: corner(R, k) })],
  ["head-bar", "头像＋标题条＋大屏", "左上圆头像接一条标题，下面是大看板", "一章里反复讲同一个主题，标题一直挂着", "人＋看板", (R, k) => { const h = k.port ? 170 : 132, o = { ...R, y: R.y + h + G * .8, h: R.h - h - G * .8 }; return { avatar: { x: R.x, y: R.y, w: h, h }, head: { x: R.x + h + 24, y: R.y + h * .14, w: R.w - h - 24, h: h * .72 }, board: o }; }],
  ["title-board", "标题条＋看板", "上面一条标题，下面整块看板，没有人", "演示、列表、图鉴翻页", "动作", (R, k) => { const h = k.port ? 130 : 100; return { head: { ...R, h }, board: { ...R, y: R.y + h + G * .7, h: R.h - h - G * .7 } }; }],
  ["talk", "满屏口播", "人占满画面，只有字幕", "开头第一句、转折、结尾", "人", (R, k) => ({ talk: { x: 0, y: 0, w: k.W, h: k.H }, noBoard: 1 })],
  ["talk-cards", "口播＋侧边浮卡", "人占满画面，关键词卡从两侧依次飘出", "口播里点到几个词，不想切走", "人", (R, k) => ({ talk: { x: 0, y: 0, w: k.W, h: k.H }, cards: R, noBoard: 1 })],
  ["screen-note", "录屏＋说明板", "录屏占大头，旁边一块小看板补说明", "教操作：左边做，右边记重点", "录屏", (R, k) => { const [a, b] = cut(R, k.port ? .52 : .64, !k.port); return { screen: a, board: b }; }],
  ["screen-face", "满屏录屏＋头像", "录屏铺满，圆头像压在右下角", "长一点的实操演示", "录屏", (R, k) => ({ screen: R, avatar: corner(R, k), noBoard: 1 })],
].map(([slug, zh, desc, fit, cat, at]) => ({ slug, zh, desc, fit, cat, at }));
export const LAYOUT = Object.fromEntries(LAYOUTS.map((l) => [l.slug, l]));
export const usesMove = (slug) => !LAYOUT[slug || "full"]?.at({ x: 0, y: 0, w: 100, h: 100 }, { W: 100, H: 100 }).noBoard;
/** 版式的可用区域：给顶栏和字幕让位 */
const room = (k) => { const x = k.port ? 56 : 50, y = (k.port ? 190 : 50) + (k.head || 0), b = k.cap ? (k.port ? 440 : 158) : k.port ? 180 : 50; return { x, y, w: k.W - x * 2, h: k.H - y - b }; };
const sub = (k, id, w, h) => { const r = `${Math.max(1, Math.round(w))}:${Math.max(1, Math.round(h))}`, px = Math.max(60, Math.round(Math.min(w, h) * k.k)); k.subs ||= new Map(); let q = k.subs.get(id); if (!q) k.subs.set(id, (q = new Kit(document.createElement("canvas"), r, px))); else if (q.ratio !== r || Math.abs(q.k - px / 1080) > 1e-6) q.resize(r, px); q.sub = 1; q.media = k.media; q.raw = k.raw; return q; };
const people = (k, s, X, Y, w, h) => { const c = k.c, m = k.media.talk || k.media.avatar; if (m && s.T.real !== 0) { if (s.T.filter) c.filter = s.T.filter; k.img(m, X, Y, w, h, .5, (m.videoHeight || m.height) > (m.videoWidth || m.width) * 1.3 ? .28 : .62); c.filter = "none"; s.tint?.(k, X, Y, w, h); } else { c.fillStyle = s.col("dim"); c.fillRect(X, Y, w, h); s.figure(k, X + w / 2, Y + h * 1.02, Math.min(h * .86, w * 1.5)); } };
/** board(子画布) 由 moves.js 传进来，负责画动作。still 为真时不做进场（上一段也是这个版式） */
export function drawLayout(k, s, x, t, board, still) {
  const L = LAYOUT[x.layout], R = room(k), P = L.at(R, k), c = k.c, go = (a, d = .5) => (still ? 1 : E.out(seg(t, a, a + d))), slide = (b, p, dx, dy, fn) => p > 0 && k.g(fn, { x: (1 - p) * dx, y: (1 - p) * dy, a: Math.min(1, p * 1.6) });
  if (P.talk) people(k, s, P.talk.x, P.talk.y, P.talk.w, P.talk.h);
  if (P.board) slide(P.board, go(.08), 0, 90, () => s.win(k, P.board.x, P.board.y, P.board.w, P.board.h, (X, Y, w, h) => { const q = sub(k, "board", w, h); board(q); k.c.drawImage(q.cv, X, Y, w, h); }));
  if (P.screen) slide(P.screen, go(.05), 0, 70, () => s.win(k, P.screen.x, P.screen.y, P.screen.w, P.screen.h));
  if (P.face) slide(P.face, go(0), k.port ? 0 : (P.face.x < k.W / 2 ? -160 : 160), k.port ? 120 : 0, () => s.win(k, P.face.x, P.face.y, P.face.w, P.face.h, (X, Y, w, h) => people(k, s, X, Y, w, h)));
  if (P.head) slide(P.head, go(.15), 120, 0, () => { const b = P.head, txt = x.head || "这一段讲什么"; s.panel(k, b.x, b.y, b.w, b.h, { tone: "accent" }); s.text(k, txt, b.x + b.h * .45, b.y + b.h / 2, s.fit(k, txt, b.h * .5, b.w - b.h * .9), { tone: "onAccent", align: "left", flat: 1 }); });
  if (P.avatar) { const b = P.avatar, p = still ? 1 : E.back(seg(t, .25, .75)); s.person(k, b.x + b.w / 2, b.y + b.h / 2 + b.h / 2 * p, b.h * p, { circle: 1 }); }
  if (P.cards) { const list = (x.cards?.length ? x.cards : ["第一个词", "第二个词", "第三个词"]).slice(0, 6), b = P.cards, z = k.port ? 52 : 50, h = z * 2; list.forEach((w, i) => { const p = E.back(seg(t, .4 + i * .55, .85 + i * .55)); if (p <= 0) return; const cw = Math.min(s.tw(k, w, z) + z * 1.4, k.port ? b.w * .62 : b.w * .27), left = i % 2 === 0, n = Math.ceil(list.length / 2), row = Math.floor(i / 2), y = k.port ? b.y + b.h * .52 + (i + .5) * Math.min(h * 1.25, b.h * .48 / list.length) : b.y + b.h * (row + (left ? .7 : 1)) / (n + .8), cx = left ? b.x + cw / 2 : b.x + b.w - cw / 2; k.g(() => { s.panel(k, -cw / 2, -h / 2, cw, h, { tone: i % 2 ? "accent" : "paper" }); s.text(k, w, 0, 0, s.fit(k, w, z, cw * .86), { tone: i % 2 ? "onAccent" : "onPaper", flat: 1 }); }, { x: cx + (1 - p) * (left ? -90 : 90), y: y + Math.sin(t * 1.6 + i) * 6, s: lerp(.8, 1, p), a: p }); }); }
}
