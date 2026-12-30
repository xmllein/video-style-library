// 做片页片单卡片里的“专业认知”：这个动作在做什么、节奏，以及相近的镜头配方、口播动效、动效手法。
// 对应关系在 data/move-know.json（人工排的，换动作或入库新动作时要补一行）。
import { MOVE, MOVES } from "../engine/moves.js";
import { LAYOUT, usesMove } from "../engine/layouts.js";
import { h, copy } from "./dom.js";
import { readJson } from "./store.js";

const [KNOW, shots, talk, acts] = await Promise.all(["move-know", "shots", "talk", "moves"].map((n) => readJson(`data/${n}.json`)));
{ const own = (await readJson("data/know-mine.json")) || {}; shots?.push(...(own.shots || [])); talk?.push(...(own.talk || [])); }
const SHOT = new Map((shots || []).map((s) => [s.id, s])), TALK = new Map((talk || []).map((s) => [s.id, s])), ACT = new Map((acts || []).map((a) => [a.zh, a]));
const KINDS = [
  { key: "shots", name: "镜头配方", tab: "shots", get: (id) => SHOT.get(id), say: "怎么拍：起停、快慢、错拍" },
  { key: "talk", name: "口播动效", tab: "talk", get: (id) => TALK.get(id), say: "讲到这一句时配什么" },
  { key: "acts", name: "动效手法", tab: "acts", get: (id) => ACT.get(id), say: "写提示词、沟通时的准确叫法" },
];
/** 这个动作相近的三类条目，去掉库里已经没有的 */
/** own 是片单里这一段自己写的（scene.know），排在前面；每类最多 5 个 */
export const knowOf = (slug, own) => Object.fromEntries(KINDS.map((k) => [k.key, [...new Set([...(own?.[k.key] || []), ...(slug ? (KNOW || {})[slug]?.[k.key] || [] : [])])].map(k.get).filter(Boolean).slice(0, 5)]));

/** 配方卡里“已知坑”那一节，一行一条。读过的记下来 */
const pits = new Map();
function pitsOf(md) {
  if (!pits.has(md)) pits.set(md, fetch(md).then((r) => (r.ok ? r.text() : "")).then((t) => (t.split(/^## 已知坑.*$/m)[1] || "").split(/^## /m)[0].split("\n").map((l) => l.replace(/^[-*]\s*/, "").replace(/\*\*/g, "").trim()).filter(Boolean)).catch(() => []));
  return pits.get(md);
}
const short = (s) => String(s || "").split(/[（(]/)[0].trim();
const line = (name, text) => text && h("p", {}, h("b", {}, name), text);
const link = (text, href) => h("a", { href, target: "_blank", rel: "noopener" }, text);

/** 点开一个条目后的说明 */
function detail(kind, x, slug) {
  const lib = (q) => link("在工作库里看", `index.html?q=${encodeURIComponent(q)}#${kind.tab}`);
  if (kind.key === "acts") return h("div", { class: "kd" },
    h("header", {}, h("b", {}, x.zh), h("span", {}, `${x.en} · ${x.cat}`)),
    line("意思", x.mean), line("用在", x.use), line("提示词", x.ask),
    h("div", { class: "kl" }, h("button", { class: "btn", onclick: () => copy(x.ask, "提示词已复制") }, "复制提示词"), lib(x.zh)));
  const pit = h("div", { class: "kp", hidden: true }, h("b", {}, "容易出错"));
  (x.mine ? Promise.resolve(x.pits || []) : pitsOf(x.md)).then((L) => { if (L.length) { pit.hidden = false; pit.append(h("ul", {}, L.map((t) => h("li", {}, t)))); } });
  return h("div", { class: "kd" },
    h("header", {}, h("b", {}, x.zh), h("span", {}, [x.cat, short(x.dur), short(x.energy) && "力度" + short(x.energy)].filter(Boolean).join(" · "))),
    x.move === slug && h("p", { class: "km" }, "这个动作就是它的白模，套皮肤就能导出。"),
    x.mine && h("p", { class: "km" }, `本库自己从参考片里拆出来的${x.layout ? `，对应版式“${LAYOUT[x.layout]?.zh}”` : x.skin ? `，对应皮肤 ${x.skin}` : x.move && x.move !== slug ? `，白模是“${MOVE[x.move]?.zh}”` : ""}。`),
    line("画面", x.sum), line("用在", x.use), x.input && line("要有", x.input.join("、")), line("做法", x.how),
    pit,
    kind.key === "talk" && !x.mine && h("p", { class: "km" }, "它的配方卡和代码只能非商用。"),
    h("div", { class: "kl" }, !x.mine && link("读配方卡", x.md), x.url && link("看样片", x.url), lib(x.zh)));
}

/** 干同一件事的其他动作：用途和口播类型重合最多的排前面，最多 5 个 */
export function alike(slug) {
  const m = MOVE[slug], hit = (x) => 2 * x.rel.filter((r) => m.rel.includes(r)).length + x.type.filter((t) => m.type.includes(t)).length;
  return MOVES.filter((x) => x.slug !== slug && !x.trans === !m.trans && x.rel.some((r) => m.rel.includes(r))).map((x) => [hit(x), x]).filter(([n]) => n >= 3).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, x]) => x);
}

/** 记住每一段展开了没有、点开了哪个条目；整栏重画后还在 */
const kept = new WeakMap();
/** 片单里一段的专业认知。s 是那一段；swap(编号) 把这一段换成另一个动作；open 是第一次画时展不展开；bare 是这种版式不显示动作，只讲版式和参考片手法 */
export function knowBox(s, { swap, open = true, bare = false } = {}) {
  const slug = s.move, m = MOVE[slug], K = knowOf(bare ? "" : slug, s.know), st = kept.get(s) || { open, pick: "" };
  kept.set(s, st);
  const out = h("div", {}), chips = [], same = bare ? [] : alike(slug), L = LAYOUT[s.layout || "full"];
  const show = (kind, x, el) => {
    const id = kind.key + ":" + (x.id || x.zh), same = st.pick === id;
    st.pick = same ? "" : id;
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c === el && !same)));
    out.replaceChildren(...(same ? [] : [detail(kind, x, slug)]));
  };
  const rows = KINDS.filter((k) => K[k.key].length).map((k) => h("div", { class: "kr" }, h("b", { title: k.say }, k.name), h("div", {}, K[k.key].map((x) => {
    const el = h("button", { class: "chip", "aria-pressed": "false", onclick: () => show(k, x, el) }, x.zh, x.move === slug && h("i", {}, "白模"));
    chips.push(el);
    if (st.pick === k.key + ":" + (x.id || x.zh)) { el.setAttribute("aria-pressed", "true"); out.replaceChildren(detail(k, x, slug)); }
    return el;
  }))));
  return h("details", { class: "know", open: st.open, ontoggle: (e) => (st.open = e.target.open) },
    h("summary", {}, h("b", {}, "专业认知"), h("span", {}, bare ? L.zh : [...m.rel, ...m.type.filter((t) => !m.rel.includes(t))].join(" · "))),
    bare ? h("p", {}, `${L.desc}。用在：${L.fit}。`) : [h("p", {}, m.desc + "。"), line("节奏", m.beat + "。"), !m.trans && line("例句", `“${m.say}”`)],
    s.from && h("p", { class: "kf" }, h("b", {}, "参考片"), s.from), rows, out,
    swap && same.length > 0 && h("div", { class: "kr ks" }, h("b", { title: "干同一件事的其他动作，点一下就换，文案要重填" }, "可换成"), h("div", {}, same.map((x) => h("button", { class: "chip", title: `${x.desc}。例句“${x.say}”`, onclick: () => swap(x.slug) }, x.zh)))));
}
/** 全部展开或收起 */
export const openAll = (scenes, open) => scenes.forEach((s) => kept.set(s, { pick: "", ...kept.get(s), open }));

// ───── 片单体检：把《给AI看.md》里“怎么选”的规矩逐条对一遍
const HEAVY = new Set(["slam-behind", "jump-punch", "number-burst", "intro-count", "bar-break", "letter-punch", "scale-tip"]);
/** 返回 [{ at: 第几段（从 0 数，整条片的问题是 -1）, text }] */
export function lint(film) {
  const S = film.scenes, out = [], say = (at, text) => out.push({ at, text }), shown = (x) => usesMove(x.layout), len = (x) => x.dur || MOVE[x.move].dur, n = (i) => `第 ${i + 1} 段`;
  S.forEach((x, i) => {
    const m = MOVE[x.move], prev = S[i - 1], caps = x.captions || (x.caption ? [x.caption] : []), chars = Math.round(caps.join("").replace(/\s/g, "").replace(/[A-Za-z]+/g, (w) => "x".repeat(Math.ceil(w.length / 3))).length); /* 英文单词三个字母算一个字 */
    if (prev && shown(x) && shown(prev) && prev.move === x.move) say(i, `${n(i)}和上一段都是“${m.zh}”，相邻两段换一个动作`);
    // 动作自带的秒数里已经留了落定后的停顿，短掉四分之一以上才算切掉
    if (shown(x) && len(x) < m.dur * .75) say(i, `${n(i)}只有 ${len(x)} 秒，“${m.zh}”走完要 ${m.dur} 秒，动作会被切掉`);
    /* 片单带着配音时，秒数是照真人声音定的，真人说得比每秒 6 个字快 */ if (chars / len(x) > (film.voice ? 9 : 6)) say(i, `${n(i)}字幕 ${chars} 个字只给了 ${len(x)} 秒，念不完，至少要 ${Math.ceil(chars / 5 * 10) / 10} 秒`);
    if (prev && (x.layout || "full") === (prev.layout || "full") && x.layout && shown(x) && (x.trans || "skin-wipe") !== "none") say(i, `${n(i)}和上一段同是“${LAYOUT[x.layout].zh}”，换场写成“直接切”，人和框才不跳`);
  });
  const heavy = S.map((x, i) => [x, i]).filter(([x]) => shown(x) && HEAVY.has(x.move));
  if (heavy.length > 3) say(heavy[3][1], `重音动作（砸、急推、冲破）用了 ${heavy.length} 处，一条片不超过三处`);
  const times = {};
  // 章节卡、片头片尾是结构件，重复出现是正常的
  S.forEach((x, i) => shown(x) && !MOVE[x.move].cat.startsWith("转场类") && (times[x.move] ||= []).push(i));
  for (const [k, L] of Object.entries(times)) if (L.length >= 3) say(L[2], `“${MOVE[k].zh}”用了 ${L.length} 次，一种动作在一条片里只当一次主角`);
  const lays = new Set(S.map((x) => x.layout || "full"));
  if (S.length >= 5 && lays.size < 3) say(-1, `${S.length} 段只用了 ${lays.size} 种版式，口播片至少换三种，满屏动作和带人的交替`);
  const parts = S.filter((x) => x.part).length;
  if (parts && parts < S.length) say(S.findIndex((x) => !x.part), `有 ${S.length - parts} 段没写章节，顶部进度条会断`);
  return out.sort((a, b) => a.at - b.at);
}
