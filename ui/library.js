// 图鉴页（index.html）的入口：读数据，画分区标签、筛选区和卡片列表。
// 分区怎么筛、卡片长什么样，写在 ui/tabs.js 和 ui/own.js；这里只管通用的筛选、分组和分批出卡片。
import { SKINS, loadFonts } from "../engine/skins.js";
import { isMix, mixName } from "../engine/mix.js";
import { MOVE } from "../engine/moves.js";
import { $, h, btn, chip, row, select, check, copy, loadImage, toast, confirmBox } from "./dom.js";
import { media, preview, setPaused, resetPreviews } from "./preview.js";
import { loadMe, loadSkins, loadFilm, keepFilm, readJson } from "./store.js";
import { FIRST, addText, briefText, styleText } from "./texts.js";
import libraryTabs from "./tabs.js";
import ownTabs from "./own.js";

const json = (url) => fetch(url).then((r) => r.json());
const [origins, atlas, acts, machine, shots, talk, mine, me, skins] = await Promise.all([
  readJson("data/origins.json").then((v) => v || {}), json("data/atlas.json"), json("data/moves.json"), json("data/machine.json"), json("data/shots.json"), json("data/talk.json"),
  readJson("data/mine.json").then((v) => v || []), loadMe(), loadSkins()]);
// 本库自己从参考片拆出来的镜头配方和口播动效，排在最前面
const own = (await readJson("data/know-mine.json")) || {}; shots.unshift(...(own.shots || [])); talk.unshift(...(own.talk || []));
await Promise.all([
  loadImage(me.mascot).then((i) => (media.mascot = i)), loadFonts().catch(() => {}),
  loadImage("content/demo/avatar.jpg").then((i) => (media.avatar = i)), loadImage("content/demo/street.jpg").then((i) => (media.street = i))]);

// ───── 状态
/** 当前皮肤和画幅，动作、版式、混搭几个分区共用 */
const opt = { skin: "gray", ratio: "16:9" };
let tab = "styles";
/** 每个分区各记各的筛选：{ 行名: 选中的值, time, sort, check, quick } */
const state = {};
const picked = () => (state[tab] ||= {});
/** 片单存在浏览器里，做片页接着用 */
const film = { get: () => { const f = loadFilm(); return f?.scenes ? f : { scenes: [] }; }, set: (f) => { keepFilm(f); drawTray(); } };

const ratioRow = () => row("画幅", [["16:9", "横"], ["9:16", "竖"], ["1:1", "方"]].map(([r, name]) => chip(name, opt.ratio === r, () => { opt.ratio = r; draw(); })));
const skinRow = () => {
  const use = (id) => () => { opt.skin = id; draw(); };
  return row("皮肤", Object.values(SKINS).map((s) => chip(s.T.name, opt.skin === s.T.slug, use(s.T.slug))), skins.map((s) => chip(s.name, opt.skin === s.id, use(s.id))),
    // 从“去套动作”带过来、还没收下的混搭
    isMix(opt.skin) && !skins.some((s) => s.id === opt.skin) && chip(mixName(opt.skin), true, use("gray")));
};

const app = { data: { origins, atlas, acts, machine, shots, talk, mine, me, skins }, opt, film, go, find, draw, ratioRow, stageRows: () => [ratioRow(), skinRow()] };
const TABS = { ...libraryTabs(app), ...ownTabs(app) };
const LAYERS = [["审美", ["styles", "atlas"]], ["专业认知", ["shots", "talk", "acts"]], ["自己的风格", ["moves", "layouts", "mix", "own"]]];

// ───── 筛选
/** 搜索用的文字和每一行的计数都只算一次；条目换了（比如收下新的混搭）就重算 */
const hayOf = new WeakMap(), countsOf = new WeakMap();
const hay = (T, x) => { let s = hayOf.get(x); if (s === undefined) hayOf.set(x, (s = T.hay(x))); return s; };
const has = (T, x, words) => { const s = hay(T, x); return words.every((w) => s.includes(w)); };
const wordsOf = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
/** 一行里每个值各有多少条：[[值, 条数], …]。order 给了就按它排 */
function counts(T, name, of, order) {
  let cache = countsOf.get(T.items);
  if (!cache) countsOf.set(T.items, (cache = new Map()));
  if (!cache.has(name)) {
    const m = new Map();
    for (const x of T.items) for (const v of [].concat(of(x))) m.set(v, (m.get(v) || 0) + 1);
    cache.set(name, order ? order.filter((v) => m.has(v)).map((v) => [v, m.get(v)]) : [...m]);
  }
  return cache.get(name);
}
/** 视频风格的条目里有收下的混搭，混搭变了就重排 */
let skinsSeen = "";
function refreshStyles() {
  const now = skins.map((s) => s.id + s.name).join();
  if (now === skinsSeen) return;
  skinsSeen = now;
  TABS.styles.items = TABS.styles.fresh();
}

// 入库时间：筛选和排序，风格、动作、版式三个分区共用
const dayOf = (x) => x.added || FIRST;
const daysAgo = (day) => (Date.now() - new Date(day + "T00:00:00")) / 864e5;
const inTime = (x, v) => !v || (v === "7" || v === "30" ? daysAgo(dayOf(x)) < +v : dayOf(x).startsWith(v));
function timeRow(T, s) {
  const months = [...new Set(T.items.map((x) => dayOf(x).slice(0, 7)))].sort().reverse(), n = (v) => T.items.filter((x) => inTime(x, v)).length;
  const options = [["7", "最近 7 天"], ["30", "最近 30 天"], ...months.map((m) => [m, `${+m.slice(0, 4)} 年 ${+m.slice(5, 7)} 月`])];
  return row("入库时间", chip("全部", !s.time, () => toggle("time", null), T.items.length), options.map(([v, name]) => chip(name, s.time === v, () => toggle("time", v), n(v))));
}

function matches(T) {
  const s = state[tab] || {}, words = wordsOf($("#q").value);
  return T.items.filter((x) => has(T, x, words)
    && (!T.dated || inTime(x, s.time))
    && (T.rows || []).every(([name, of]) => !s[name] || [].concat(of(x)).includes(s[name]))
    && (T.selects || []).every(([name, of]) => !s[name] || of(x) === s[name])
    && (!s.check || T.check[1](x))
    && (!s.quick || T.quick.find((q) => q[0] === s.quick)[1](x)));
}
/** 搜的词在别的分区也有，就给个入口，点了带着词过去 */
function elsewhere() {
  const q = $("#q").value.trim(), words = wordsOf(q);
  if (!words.length) return [];
  const hits = Object.entries(TABS).filter(([k, T]) => k !== tab && !T.custom).map(([k, T]) => [k, T, T.items.filter((x) => has(T, x, words)).length]).filter((x) => x[2]);
  return hits.length ? [h("span", { class: "also" }, "别的分区"), ...hits.map(([k, T, n]) => chip(T.name, false, () => { state[k] = {}; find(k, q); }, n))] : [];
}
/** 点选择片：再点一次同一个就取消 */
function toggle(key, value) { const s = picked(); s[key] = s[key] === value ? null : value; draw(); }

// ───── 画
function drawTabs() {
  $("#tabs").replaceChildren(...LAYERS.map(([layer, keys]) => h("div", { class: "layer" }, h("b", {}, layer), h("div", { class: "seg" }, keys.map((k) => {
    const T = TABS[k];
    return h("button", { role: "tab", "aria-selected": String(k === tab), onclick: () => go(k) }, T.name, h("span", {}, String(T.count ? T.count() : T.items.length)));
  })))));
}

function drawFilters(T, s) {
  const rows = (T.rows || []).map(([name, of, order]) => row(name,
    chip("全部", !s[name], () => toggle(name, null), T.items.length),
    counts(T, name, of, order).map(([v, n]) => chip(v, s[name] === v, () => toggle(name, v), n)),
    name === "来源" && (T.also || []).map(([label, k]) => chip(label + " →", false, () => { state[k] = {}; go(k); }, TABS[k].items.length))));
  const more = (T.selects || T.check || T.quick) && row("筛选",
    (T.quick || []).map(([name, of]) => chip(name, s.quick === name, () => toggle("quick", name), T.items.filter(of).length)),
    (T.selects || []).map(([name, of]) => select({ label: name, value: s[name] || "", options: [["", name], ...counts(T, name, of).map(([v, n]) => [v, `${v}（${n}）`])], onchange: (v) => { picked()[name] = v || null; draw(); } })),
    T.check && check(T.check[0], s.check, (on) => { picked().check = on; draw(); }));
  $("#filters").replaceChildren(...(T.extra ? T.extra() : []), ...(T.dated ? [timeRow(T, s)] : []), ...rows, ...(more ? [more] : []));
  $("#sortbar").replaceChildren(...(T.dated ? [
    select({ label: "排序", value: s.sort || "", options: [["", "原来的顺序"], ["new", "最新入库在前"], ["old", "最早入库在前"]], onchange: (v) => { picked().sort = v; draw(); } }),
    btn("复制入库指令", () => copy(addText(T.add), "入库指令已复制，连同视频一起发给 AI"))] : []));
}

/** 先出一屏，剩下的滚到底再补，免得几百张卡片一起造 */
const PAGE = 48;
let stopFilling = null;
function drawList(T, s) {
  const found = matches(T), list = $("#list");
  $("#count").replaceChildren(`显示 ${found.length} / ${T.items.length}`, ...elsewhere());
  stopFilling?.();
  resetPreviews();
  list.replaceChildren();
  window.fillAll = () => {};
  if (!found.length) return list.append(h("p", { class: "empty" }, "没有符合的条目。去掉一个筛选条件，或换个词试试。"));

  const byDay = T.dated && s.sort, groups = new Map();
  if (byDay) found.sort((a, b) => (s.sort === "new" ? -1 : 1) * dayOf(a).localeCompare(dayOf(b)));
  for (const x of found) { const g = byDay ? `${dayOf(x)} 入库` : T.group(x); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); }
  const jobs = [];
  for (const [name, items] of groups) {
    const grid = h("div", { class: "grid" + (T.tall?.() ? " tall" : "") });
    if (T.order) items.sort(T.order);
    jobs.push(() => list.append(h("h2", { class: "group" }, name, h("small", {}, String(items.length))), grid));
    for (const x of items) jobs.push(() => grid.append(T.card(x)));
  }
  let i = 0;
  const end = h("div", { class: "end" });
  const fill = () => {
    for (const stop = Math.min(jobs.length, i + PAGE); i < stop; i++) jobs[i]();
    list.append(end);
    if (i >= jobs.length) { near.disconnect(); end.remove(); }
  };
  const near = new IntersectionObserver((e) => e[0].isIntersecting && fill(), { rootMargin: "900px" });
  stopFilling = () => near.disconnect();
  fill();
  if (i < jobs.length) near.observe(end);
  window.fillAll = () => { while (i < jobs.length) fill(); };
}

/** 整页重画。只改了搜索词时用 drawList 就够 */
function draw() {
  refreshStyles();
  const T = TABS[tab], s = state[tab] || {}, q = $("#q");
  drawTabs();
  q.hidden = !!T.custom;
  q.placeholder = T.ph || "";
  $("#intro").textContent = T.intro;
  if (!T.custom) { drawFilters(T, s); return drawList(T, s); }
  stopFilling?.();
  stopFilling = null;
  resetPreviews();
  window.fillAll = () => {};
  $("#sortbar").replaceChildren();
  $("#count").textContent = T.custom($("#list"), $("#filters"));
}

function go(k) { tab = k; $("#q").value = ""; history.replaceState(0, "", "#" + k); draw(); scrollTo(0, 0); }
/** 换到分区 k，并带上搜索词 */
function find(k, q) { tab = k; $("#q").value = q; history.replaceState(0, "", "#" + k); draw(); scrollTo(0, 0); }

/** 底部的片单条 */
function drawTray() {
  const f = film.get(), el = $("#tray");
  el.hidden = !f.scenes.length;
  const names = f.scenes.map((s) => MOVE[s.move]?.zh).filter(Boolean), reset = async () => {
    if (!(await confirmBox("重置回默认片单？", `现在片单里的 ${f.scenes.length} 个动作会换回默认示范片，自己加的和在做片页改过的文案找不回来。`, "重置"))) return;
    const d = await readJson("content/example.json");
    if (!d) return toast("默认片单没读到");
    film.set(d);
    toast("已换回默认片单");
  };
  el.replaceChildren(h("span", { title: names.join("、") }, `片单 ${f.scenes.length} 个动作：${names.slice(0, 6).join("、")}${names.length > 6 ? " 等" : ""}`), h("a", { class: "btn main", href: "render.html?film=1" }, "去做片"), btn("清空", () => film.set({ scenes: [] })), btn("重置回默认", reset));
}

// ───── 顶栏
$("#brief").onclick = () => copy(briefText(), "开场白已复制，把口播稿贴进去发给 AI");
let typing;
$("#q").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(() => drawList(TABS[tab], state[tab] || {}), 160); });
const pauseLabel = () => ($("#pause").textContent = preview.paused ? "播放预览" : "暂停预览");
$("#pause").onclick = () => { setPaused(!preview.paused); pauseLabel(); };
pauseLabel();
addEventListener("hashchange", () => { const k = location.hash.slice(1); if (TABS[k] && k !== tab) go(k); });

if (TABS[location.hash.slice(1)]) tab = location.hash.slice(1);
// 做片页的“在工作库里看”带着搜索词过来
$("#q").value = new URLSearchParams(location.search).get("q") || "";
drawTray();
draw();
// 留给检查脚本（tools/check.mjs）和控制台用
Object.assign(window, { libraryReady: true, opt, redraw: draw, TABS, goTab: go, allStyleText: () => Promise.all(TABS.styles.items.map(styleText)) });
