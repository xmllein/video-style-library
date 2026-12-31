// 做片页（render.html）的入口：左边预览，右边改片单，最后在浏览器里编码成 MP4。
// 两种模式：film 动作片单；video 整段视频换年代。
import { Kit, CLIPS, clipOf, clipTime, picsReady, picOf } from "../engine/kit.js";
import { SKINS, loadFonts } from "../engine/skins.js";
import { MOVES, MOVE, drawFilm, filmLength } from "../engine/moves.js";
import { demoOf } from "../data/skin-demos.mjs";
import { Era, LOOKS } from "../engine/eras.js";
import { skinOf, valid, isMix, mixName } from "../engine/mix.js";
import { LAYOUTS, LAYOUT, usesMove } from "../engine/layouts.js";
import { meColors } from "../engine/me.js";
import { parseAdts, writeMp4 } from "../engine/mp4.js";
import { $, h, toast, select, download, loadImage, confirmBox } from "./dom.js";
import { loadMe, loadSkins, loadFilm, keepFilm, readJson, toLibrary, HOSTED } from "./store.js";
import { knowBox, openAll, lint } from "./know.js";
import { drawCover, COVER_PIC } from "./cover.js";

const Q = new URLSearchParams(location.search);
const [atlas, me, mySkins] = await Promise.all([Promise.all(["atlas", "machine"].map((n) => readJson(`data/${n}.json`))).then((v) => v.flat().filter(Boolean)), loadMe(), loadSkins()]);
const looks = atlas.filter((a) => a.slug in LOOKS);
const RATIOS = { "16:9": [16, 9], "9:16": [9, 16], "1:1": [1, 1], "4:5": [4, 5] };

/** 把读进来的片单整理成能画的样子：去掉不认识的动作和版式，补全动作的默认数据 */
function fit(raw) {
  const o = structuredClone(raw);
  o.scenes = (o.scenes || [])
    .map((s) => (s.layout && !usesMove(s.layout) && !MOVE[s.move] ? { ...s, move: "title-rise" } : s))
    .filter((s) => MOVE[s.move] && !MOVE[s.move].trans)
    .map(({ layout, ...s }) => ({ ...s, ...(LAYOUT[layout] && layout !== "full" && { layout }), data: { ...structuredClone(MOVE[s.move].data), ...s.data } }));
  o.ratio = o.ratio in RATIOS ? o.ratio : "16:9";
  o.skin = valid(o.skin) ? o.skin : "aurora";
  o.look = LOOKS[o.look] ? o.look : "";
  return o;
}

// ───── 开场用哪份片单：地址里指定的库文件 > 图鉴页带来的片单 > 某套皮肤的示范片 > 例子
const wanted = /^films\/[^\/\\]+\.json$/.test(Q.get("load") || "") ? Q.get("load") : "", loaded = wanted && (await readJson(wanted));
const carried = Q.has("film") && loadFilm()?.scenes?.length ? loadFilm() : null;
const skinDemo = () => { const { poster, ...f } = demoOf(Q.get("skin")); return { ...f, skin: Q.get("skin") }; };
/** 默认片单：照参考片拆出来的那一条。“重置回默认”也回到它 */
const getDefault = () => fetch("content/example.json", { cache: "no-store" }).then((r) => r.json());
let film = fit(loaded || carried || (Q.has("skin") && skinDemo()) || (await getDefault()));
/** 从库里哪个文件打开的；片名没改时“存进库”会覆盖它 */
let openedFrom = loaded ? wanted : "";
let mode = Q.has("era") ? "video" : "film", look = LOOKS[Q.get("era")] ? Q.get("era") : film.look, px = 1080, fps = 30;
let t = 0, playing = false, busy = false;

// ───── 素材：都留在本机浏览器里，不上传
const M = { exact: true, avatar: null, screen: null, body: null, street: null, footage: null, talk: null, cut: null, mascot: await loadImage(me.mascot) }, names = {};
let audio = null, audioEl = null, ownAudio = false, barWas = null;
/** 片单自带的配音（film.voice，只认 content/ 下的文件）。用户自己选了声音就不动；片单没带就清掉上一份自带的 */
async function useVoice() {
  if (ownAudio) return;
  const src = /^content\/[\w\-\/]+\.(m4a|mp3)$/.test(film.voice || "") ? film.voice : "";
  if (src === (names.voice || "")) return;
  names.voice = src;
  audioEl?.pause();
  audio = audioEl = null;
  delete names.audio;
  if (!src) return;
  try {
    const c = new AudioContext(), buf = await c.decodeAudioData(await (await fetch(src)).arrayBuffer());
    c.close();
    if (names.voice !== src || ownAudio) return;
    audio = buf;
    audioEl = new Audio(src);
    names.audio = `片单自带的配音（${buf.duration.toFixed(0)} 秒）。改了秒数或字幕就对不上，换成自己的`;
  } catch { names.voice = ""; }
}
const needImage = (url) => loadImage(url).then((i) => i || Promise.reject(new Error("图片打不开")));
const loadVideo = (url) => new Promise((done, fail) => {
  const v = document.createElement("video");
  v.muted = v.playsInline = true;
  v.preload = "auto";
  v.onloadeddata = () => done(v);
  v.onerror = () => fail(new Error("视频打不开，请换成 H.264 的 MP4"));
  v.src = url;
});
const defaults = Promise.all([loadFonts(), loadVideo("content/demo/avatar.mp4").then((v) => (M.avatar = v)), loadVideo("content/demo/avatar-cut.webm").then((v) => (M.cut = v)).catch(() => {}), loadVideo("content/demo/screen.mp4").then((v) => (M.screen = v)).catch(() => {}), needImage("content/demo/street.jpg").then((v) => (M.street = v)), loadVideo("content/demo/street.mp4").then((v) => (M.footage = v))]);
/** 这一刻在场的段落（换场时前后两段都算）用到的立体片段，拨到对应的那一格 */
async function seekClips(s) {
  for (const x of film.scenes) { MOVE[x.move]?.warm?.(); for (const u of [x.data?.clip, x.data?.clip2]) if (/\.jpg$/.test(u || "")) picOf(u); }
  await picsReady();
  let a = 0;
  for (const x of film.scenes) {
    const m = MOVE[x.move], b = a + sceneLength(x), v = usesMove(x.layout) && s > a - .5 && s < b + .5 && clipOf({ ...m.data, ...x.data }.clip);
    if (v) {
      if (v.readyState < 2 && !v.error) await new Promise((done) => { const end = () => { clearTimeout(timer); done(); }, timer = setTimeout(end, 4000); v.addEventListener("loadeddata", end, { once: true }); v.addEventListener("error", end, { once: true }); });
      if (v.readyState >= 2) await seekVideo(v, clipTime(v.duration, Math.max(0, Math.min(s - a, b - a)), m.clipFrom || 0));
    }
    a = b;
  }
}
/** 把视频拨到第 s 秒，等它真的到了再往下画；3 秒没到也放行 */
function seekVideo(v, s) {
  if (!(v instanceof HTMLVideoElement)) return;
  const at = Math.max(0, Math.min(s, v.duration - .001));
  if (Math.abs(v.currentTime - at) < .002 && !v.seeking) return;
  return new Promise((done) => {
    let over = false;
    const finish = () => { if (!over) { over = true; clearTimeout(timer); done(); } }, timer = setTimeout(finish, 3000);
    v.addEventListener("seeked", finish, { once: true });
    v.currentTime = at;
  });
}

// ───── 画面
const view = $("#view"), out = view.getContext("2d"), filmCanvas = document.createElement("canvas"), glCanvas = document.createElement("canvas"), kit = new Kit(filmCanvas, film.ratio, px);
let era, noGL = false;
const NO_GL = "这个浏览器没有 WebGL2，只能看到原画面。请用电脑上的 Chrome 打开。";
const sceneLength = (s) => s.dur || MOVE[s.move].dur;
const length = () => (mode === "film" ? Math.max(.1, filmLength(film)) : M.footage?.duration || 1);

function sizes() {
  const [a, b] = RATIOS[film.ratio], W = a >= b ? Math.round(px * a / b / 2) * 2 : px, H = a >= b ? px : Math.round(px * b / a / 2) * 2;
  for (const c of [view, glCanvas]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  if (kit.ratio !== film.ratio || Math.abs(kit.k - px / 1080) > 1e-6) kit.resize(film.ratio, px);
  return [W, H];
}
async function paint(at) {
  await defaults;
  const [W, H] = sizes();
  let src;
  if (mode === "film") {
    // 有些画面效果自己会改时间（抽帧、卡顿），片子的时间要跟着走
    const s = look ? Math.max(0, Math.min(length() - .01, LOOKS[look].tm ? at : Era.time(look, at))) : at, mine = film.me === false ? null : me;
    kit.media = M;
    await Promise.all([seekClips(s), ...["avatar", "screen", "body", "talk", "cut"].map((n) => M[n] && seekVideo(M[n], s % (M[n].duration || 1)))]);
    drawFilm(kit, skinOf(film.skin, mine && meColors(mine)), film, s, mine);
    src = filmCanvas;
  } else {
    src = M.footage;
    await seekVideo(src, look ? Math.max(0, Era.time(look, at)) % (src.duration || 1) : at);
  }
  if (look && !era && !noGL) try { era = new Era(glCanvas); } catch { noGL = true; }
  if (look && noGL) { if (busy) throw new Error(NO_GL); toast(NO_GL); say(NO_GL); }
  if (look && era) { era.draw(look, src, at); out.drawImage(glCanvas, 0, 0); }
  else if (src === filmCanvas) out.drawImage(filmCanvas, 0, 0);
  else { const w = src.videoWidth, g = src.videoHeight, k = Math.max(W / w, H / g); out.drawImage(src, (W - w * k) / 2, (H - g * k) / 2, w * k, g * k); }
}
/** 画第 at 秒。正在画的时候又来新的，只留最后一个 */
let want = null, drawing = false;
/** 封面的预览画布和底图。本机选的图放 coverOwn，只在这次打开里有效 */
const coverEl = h("canvas", { class: "cover" });
let coverOwn = null, coverBg = null, coverKey = "";
async function show(at = t) {
  want = at;
  if (drawing) return;
  drawing = true;
  try { while (want != null) { const x = want; want = null; await paint(x); } }
  catch (e) { say("画面出错：" + e.message); console.error(e); }
  drawing = false;
  label();
}

// ───── 播放条
const seek = $("#seek"), timeEl = $("#time"), playBtn = $("#play");
/** 片单里每一段的节点，form() 重画时更新；label() 用它标出正在放的那一段 */
let sceneEls = [];
function label() {
  const total = length();
  timeEl.textContent = `${t.toFixed(1)} / ${total.toFixed(1)} 秒`;
  if (+seek.max !== total) seek.max = total;
  seek.value = t;
  let from = 0;
  sceneEls.forEach((el, i) => { const to = from + sceneLength(film.scenes[i]); el.classList.toggle("on", mode === "film" && t >= from && t < to); from = to; });
}
function stop() { playing = false; playBtn.textContent = "播放"; audioEl?.pause(); }
seek.oninput = (e) => { stop(); t = +e.target.value; show(); };
playBtn.onclick = async () => {
  if (playing) return stop();
  if (busy) return;
  playing = true;
  playBtn.textContent = "暂停";
  if (t >= length() - .05) t = 0;
  const start = performance.now() - t * 1000;
  if (audioEl) { audioEl.currentTime = t; audioEl.play().catch(() => {}); }
  while (playing) {
    t = (performance.now() - start) / 1000;
    if (t >= length()) { t = length() - .01; stop(); }
    await show();
    await new Promise(requestAnimationFrame);
  }
};

// ───── 表单
const say = (text) => { const el = $("#say"); if (el) el.textContent = text; };
const keep = () => keepFilm(film);
/** 片单改了：存浏览器，重画当前这一格 */
const touch = () => { keep(); checkup(); show(Math.min(t, length() - .01)).then(() => mode === "film" && showCover()); };
const field = (name, control) => h("label", { class: "f" }, h("span", {}, name), control);
const button = (label, onclick, attrs = {}) => h("button", { class: "btn", ...attrs, onclick }, label);
const input = (attrs) => h("input", { type: "text", ...attrs });
/** 多行输入框，一行一条 */
const lines = (value, attrs, set) => { const el = h("textarea", { ...attrs, oninput: (e) => set(e.target.value.split("\n").map((v) => v.trim()).filter(Boolean), e.target.value) }); el.value = value; return el; };

function filePick(slot, name, accept, note) {
  const pick = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const url = URL.createObjectURL(f);
      if (slot === "audio") {
        const c = new AudioContext();
        audio = await c.decodeAudioData(await f.arrayBuffer());
        c.close();
        audioEl = new Audio(url);
        ownAudio = true;
        names.audio = f.name;
        toast(`声音 ${audio.duration.toFixed(1)} 秒，片子 ${length().toFixed(1)} 秒`);
      } else {
        M[slot] = await (f.type.startsWith("video") ? loadVideo(url) : needImage(url));
        names[slot] = f.name;
        if (slot === "talk" || slot === "avatar") M.cut = null; if (slot === "screen" || slot === "avatar") kit.store.clear();
        t = Math.min(t, length() - .01);
      }
      show();
    } catch (x) {
      toast(x.message || "文件打不开");
    }
  };
  return field(name, h("div", {}, h("input", { type: "file", accept, "aria-label": name, onchange: pick }), note && h("div", { class: "code" }, names[slot] || note)));
}

const DATA_NAMES = { title: "标题", sub: "副标题", tag: "贴条", pre: "前半句", words: "滚动的词", a: "前/左", b: "后/右", lines: "每行一句", text: "环绕文字", inner: "缝里的话", to: "结果", from: "来源", unit: "单位", label: "标签", items: "条目", line: "说明", value: "百分比", top: "水面上", end: "结尾", center: "中心", turn: "拐点", back: "背面", front: "正面", note: "小字", who: "出处", pick: "选第几个", zoom: "推近倍数", button: "按钮", toast: "提示", name: "名字", clip: "立体片段", next: "下一幕", hit: "重点", post: "后半句", done: "点完后", out: "混出来的", left: "左边", right: "右边" };
/** 按数据的样子自动生成输入框：字符串、数字、一行一条的列表、名称加数字的表 */
function dataField(data, key) {
  const v = data[key], name = DATA_NAMES[key] || key;
  if (key === "clip") return field(name, select({ value: v, options: CLIPS, onchange: (src) => { data[key] = src; touch(); } }));
  if (typeof v === "number") {
    // “选第几个”给人看的是从 1 数，存的是从 0 数
    const nth = key === "pick";
    return field(name, h("input", { type: "number", step: "any", value: nth ? v + 1 : v, oninput: (e) => {
      if (e.target.value === "") return;
      data[key] = nth ? Math.max(0, Math.min(data.items.length, +e.target.value) - 1) : +e.target.value;
      touch();
    } }));
  }
  if (!Array.isArray(v)) {
    if (typeof v === "object") return null;
    return field(name, lines(v, { rows: 1 }, (_, raw) => { data[key] = raw; touch(); }));
  }
  const table = Array.isArray(v[0]);
  return field(name, lines(table ? v.map((r) => r.join(" ")).join("\n") : v.join("\n"), { rows: v.length }, (rows) => {
    if (!rows.length) return;
    data[key] = table ? rows.map((s) => { const p = s.split(/[,，\s]+/); return [p[0], ...v[0].slice(1).map((_, i) => +p[i + 1] || 0)]; }) : rows;
    touch();
  }));
}

const realMoves = MOVES.filter((m) => !m.trans);
const MOVE_OPTIONS = [...new Set(realMoves.map((m) => m.cat))].map((cat) => ({ group: cat, options: realMoves.filter((m) => m.cat === cat).map((m) => [m.slug, m.zh]) }));
const TRANS_OPTIONS = [["skin-wipe", "皮肤自带换场"], ...MOVES.filter((m) => m.trans && m.slug !== "skin-wipe").map((m) => [m.slug, m.zh]), ["none", "直接切"]];
const LAYOUT_OPTIONS = LAYOUTS.map((l) => [l.slug, l.zh]);
const LOOK_OPTIONS = [["", "不加"], ...[...new Set(looks.map((a) => a.decade))].map((d) => ({ group: d, options: looks.filter((a) => a.decade === d).map((a) => [a.slug, a.zh]) }))];
const KEEP_ON_MOVE_CHANGE = ["layout", "head", "cards", "part", "trans", "captions", "caption"];

/** 片单里的一段 */
function sceneBox(s, i) {
  const m = MOVE[s.move], startsAt = () => film.scenes.slice(0, i).reduce((a, x) => a + sceneLength(x), 0);
  const redo = () => { form(); touch(); };
  const move = (d) => { const j = i + d; if (j < 0 || j >= film.scenes.length) return; [film.scenes[i], film.scenes[j]] = [film.scenes[j], film.scenes[i]]; redo(); };
  const changeMove = (v) => { film.scenes[i] = { ...Object.fromEntries(KEEP_ON_MOVE_CHANGE.filter((k) => s[k]).map((k) => [k, s[k]])), move: v, dur: MOVE[v].dur, data: structuredClone(MOVE[v].data) }; redo(); };
  const remove = () => { if (film.scenes.length < 2) return toast("至少留一个动作"); film.scenes.splice(i, 1); redo(); };
  const icon = (label, title, onclick) => button(label, onclick, { class: "btn icon", title, "aria-label": title });
  return h("div", { class: "sc" },
    h("header", {}, h("b", {}, String(i + 1)), select({ label: "动作", value: s.move, options: MOVE_OPTIONS, onchange: changeMove }),
      icon("看", "看这一段", () => { stop(); t = startsAt() + Math.min(1.8, sceneLength(s) * .6); show(); }), icon("↑", "上移", () => move(-1)), icon("↓", "下移", () => move(1)), icon("×", "删掉", remove)),
    (usesMove(s.layout) || s.from) && knowBox(s, { swap: changeMove, open: film.scenes.length <= 4, bare: !usesMove(s.layout) }),
    field("版式", select({ value: s.layout || "full", options: LAYOUT_OPTIONS, onchange: (v) => { if (v === "full") delete s.layout; else s.layout = v; redo(); } })),
    h("div", { class: "code" }, `${LAYOUT[s.layout || "full"].desc}。用在：${LAYOUT[s.layout || "full"].fit}`),
    ["head-bar", "title-board"].includes(s.layout) && field("标题条", input({ value: s.head || "", placeholder: "这一段讲什么", oninput: (e) => { s.head = e.target.value; touch(); } })),
    s.layout === "talk-cards" && field("浮卡", lines((s.cards || []).join("\n"), { rows: 3, placeholder: "一行一张，最多 6 张" }, (rows) => { s.cards = rows; touch(); })),
    usesMove(s.layout) ? Object.keys(s.data).map((k) => dataField(s.data, k)) : h("div", { class: "code" }, "这种版式不显示动作"),
    field("字幕", lines((s.captions || (s.caption ? [s.caption] : [])).join("\n"), { rows: 1, placeholder: "一行一句，按字数分配时间" }, (rows) => { delete s.caption; delete s.capAt; if (rows.length) s.captions = rows; else delete s.captions; touch(); })),
    field("秒数", h("input", { type: "number", min: .8, step: .1, value: sceneLength(s), oninput: (e) => { if (+e.target.value >= .8) { s.dur = +e.target.value; touch(); } } })),
    field("章节", input({ value: s.part || "", placeholder: "相同的算一章，用在顶部进度条", oninput: (e) => { const v = e.target.value.trim(); if (v) s.part = v; else delete s.part; touch(); } })),
    i > 0 && field("换场", select({ value: s.trans || "skin-wipe", options: TRANS_OPTIONS, onchange: (v) => { s.trans = v; redo(); } })),
    i > 0 && h("div", { class: "code" }, s.trans === "none" ? "不加换场，直接切。讲同一主题的连续几段用它，人和框不动" : MOVE[s.trans || "skin-wipe"].desc + "。" + MOVE[s.trans || "skin-wipe"].beat));
}

// ───── 库里的片单
let films = [];
const listFilms = async () => (films = (await readJson(HOSTED ? "data/films.json" : "api/films")) || []);
function open(data, file) { stop(); film = fit(data); look = film.look; openedFrom = file; kit.store.clear(); t = Math.min(1.6, length() / 2); form(); touch(); useVoice().then(form); }
/** 存成 films/片名.json。从库里打开的片单，片名没改就覆盖原文件；否则另存，不会盖掉别的片单 */
async function store() {
  const name = (film.title || "片单").replace(/[\/\\\x00-\x1f]/g, " ").trim().replace(/^\.+/, "").slice(0, 50) || "片单", file = `films/${name}.json`;
  const saved = await toLibrary(file, film, file === openedFrom);
  if (!saved) return toast(HOSTED ? "线上版不能存文件，请点“下载片单”" : "没写进库，请先下载片单");
  openedFrom = saved;
  await listFilms();
  form();
  toast(`已存成 ${saved}`);
}
async function readFilmFile(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!fit(d).scenes.length) throw 0;
    open(d, "");
  } catch {
    toast("这个文件不是片单");
  }
}

// ───── 右边的五块：外观、封面、素材、片单、导出
const box = (title, ...kids) => h("section", { class: "box" }, h("h2", {}, title), kids);
function lookBox() {
  const isFilm = mode === "film";
  const skinOptions = [...Object.values(SKINS).map((s) => [s.T.slug, s.T.name]), ...mySkins.map((s) => [s.id, `${s.name}（我的混搭）`]), ...(isMix(film.skin) && !mySkins.some((s) => s.id === film.skin) ? [[film.skin, mixName(film.skin)]] : [])];
  const fingerprint = me.on
    ? h("span", { class: "check" }, h("input", { type: "checkbox", checked: film.me !== false, onchange: (e) => { if (e.target.checked) delete film.me; else film.me = false; touch(); } }), "带上 ", h("a", { href: "index.html#own" }, "去改"))
    : h("a", { href: "index.html#own" }, "还没打开，去设置");
  return box("外观",
    isFilm && field("皮肤", select({ value: film.skin, options: skinOptions, onchange: (v) => { film.skin = v; kit.store.clear(); touch(); } })),
    field("画面效果", select({ value: look, options: LOOK_OPTIONS, onchange: (v) => { look = film.look = v; keep(); show(); } })),
    isFilm && field("分栏进度条", h("span", { class: "check" }, h("input", { type: "checkbox", checked: !!film.bar, "aria-label": "分栏进度条", onchange: (e) => { if (e.target.checked) film.bar = barWas || { label: "", from: 0 }; else { barWas = film.bar; delete film.bar; } touch(); form(); } }), "顶上一排章节格，讲到哪格亮哪格"), film.bar && input({ value: film.bar.label || "", placeholder: "左边的栏目名，可不填", "aria-label": "栏目名", oninput: (e) => { film.bar = { ...(film.bar === true ? {} : film.bar), label: e.target.value }; touch(); } })),
    isFilm && field("片名", input({ value: film.title || "", placeholder: "用作文件名", oninput: (e) => { film.title = e.target.value; keep(); } })),
    field("画幅", select({ value: film.ratio, options: [["16:9", "横 16:9"], ["9:16", "竖 9:16"], ["1:1", "方 1:1"], ["4:5", "竖 4:5"]], onchange: (v) => { film.ratio = v; touch(); } })),
    isFilm && field("我的指纹", fingerprint));
}
// ───── 封面：片单里的 cover。底图写 content/ 下的一张图，或 frame:秒数（拿片子那一秒的画面）；本机选的图只留在这次打开里
async function coverImage() {
  const pic = film.cover?.pic || "", key = [pic, film.ratio, film.skin, px].join("|");
  if (coverOwn) return coverOwn;
  if (key === coverKey) return coverBg;
  if (pic.startsWith("frame:")) {
    if (playing || busy || drawing) return coverBg;
    drawing = true;
    try { kit.mute = true; /* 封面底图不带字幕 */ await paint(Math.max(0, Math.min(length() - .01, parseFloat(pic.slice(6)) || 0))); coverBg = h("canvas", { width: view.width, height: view.height }); coverBg.getContext("2d").drawImage(view, 0, 0); kit.mute = false; await paint(t); }
    finally { kit.mute = false; drawing = false; }
  } else coverBg = COVER_PIC.test(pic) ? await loadImage(pic) : null;
  coverKey = key;
  return coverBg;
}
async function showCover() {
  if (!film.cover) return;
  const bg = await coverImage().catch(() => null), [W, H] = sizes(), mine = film.me === false ? null : me;
  coverEl.width = W; coverEl.height = H;
  drawCover(coverEl.getContext("2d"), W, H, film.cover, bg, skinOf(film.skin, mine && meColors(mine)).col("accent"));
}
function coverBox() {
  const cv = film.cover, set = (k, v) => { if (v) cv[k] = v; else delete cv[k]; keep(); showCover(); };
  if (!cv) return box("封面", h("div", { class: "code" }, "发到平台上用的那张图：一张底图，压上大字"), button("加封面", () => { film.cover = { pic: `frame:${t.toFixed(1)}`, title: film.title || "" }; keep(); form(); }));
  const pickOwn = async (e) => { const f = e.target.files[0]; if (!f) return; coverOwn = await loadImage(URL.createObjectURL(f)); if (!coverOwn) return toast("图片打不开"); names.cover = f.name; form(); };
  const title = h("textarea", { rows: 2, placeholder: "一行一句，最多三行；*两个星号中间* 是重点色", oninput: (e) => set("title", e.target.value.split("\n").map((v) => v.trim()).filter(Boolean).join("\n")) }); title.value = cv.title || "";
  showCover();
  return box("封面", coverEl,
    field("大字", title),
    field("小字", input({ value: cv.sub || "", placeholder: "可不填", oninput: (e) => set("sub", e.target.value.trim()) })),
    field("角标", input({ value: cv.tag || "", placeholder: "左上角的小牌，可不填", oninput: (e) => set("tag", e.target.value.trim()) })),
    field("底图", h("div", {}, input({ value: cv.pic || "", placeholder: "content/covers/名字.jpg 或 frame:秒数", oninput: (e) => { coverOwn = null; delete names.cover; set("pic", e.target.value.trim()); } }), h("div", { class: "code" }, names.cover ? `正在用本机的 ${names.cover}，只在这次打开里有效` : "写库里的图，或 frame:12.5 拿片子第 12.5 秒的画面"))),
    field("取景", h("input", { type: "range", min: 0, max: 1, step: .05, value: cv.focus ?? .5, "aria-label": "底图横向取景", oninput: (e) => { cv.focus = +e.target.value; keep(); showCover(); } })),
    h("div", { class: "acts" },
      button("用当前画面", () => { coverOwn = null; delete names.cover; cv.pic = `frame:${t.toFixed(1)}`; keep(); form(); }),
      h("label", { class: "btn" }, "选本机图片", h("input", { type: "file", accept: "image/*", hidden: true, onchange: pickOwn })),
      button("下载封面", async () => { await showCover(); coverEl.toBlob((b) => download(b, `${film.title || "片子"}-封面.png`), "image/png"); }),
      button("去掉封面", () => { delete film.cover; coverOwn = null; delete names.cover; keep(); form(); })));
}
const assetBox = () => box("素材", h("div", { class: "code" }, "文件只在本机浏览器里读，不上传"),
  mode === "film"
    ? [filePick("screen", "录屏", "video/*,image/*", "不选就用库里“视频风格”那一页的滚动录屏"), filePick("talk", "口播人像", "video/*,image/*", "人像竖框和满屏口播用，不选就用头像"), filePick("avatar", "头像", "video/*,image/*", "不选就用示范人物（AI 虚构）"), filePick("body", "透明人像", "video/webm,image/png,image/webp", "抠好像的 PNG 或 WebM，替换剪影")]
    : filePick("footage", "视频", "video/*", "不选就用示范素材"),
  filePick("audio", "声音", "audio/*,video/*", "口播或配乐，从头对齐"));
/** 片单体检的结果，片单一改就重算；点一条跳到那一段 */
const checkEl = h("div", { class: "lint" });
function checkup() {
  const L = mode === "film" ? lint(film) : [];
  const jump = (i) => { const el = sceneEls[i]; if (!el) return; stop(); t = film.scenes.slice(0, i).reduce((a, x) => a + sceneLength(x), 0) + Math.min(1.8, sceneLength(film.scenes[i]) * .6); show(); el.scrollIntoView({ block: "center", behavior: "smooth" }); };
  checkEl.replaceChildren(h("b", {}, L.length ? `体检：${L.length} 处可以改` : "体检：没发现问题"), ...L.map((x) => h("button", { onclick: () => jump(x.at) }, x.text)));
  checkEl.classList.toggle("ok", !L.length);
}
function scenesBox() {
  const add = () => { const m = MOVE["count-up"]; film.scenes.push({ move: m.slug, dur: m.dur, data: structuredClone(m.data) }); form(); touch(); };
  const list = film.scenes.map(sceneBox);
  sceneEls = list;
  const fold = (open) => button(open ? "认知全展开" : "全收起", () => { openAll(film.scenes, open); form(); });
  const reset = async () => { if (!(await confirmBox("重置回默认片单？", `现在这 ${film.scenes.length} 段和改过的文案都会换回默认示范片，没存进库或下载的改动找不回来。素材和导出设置不动。`, "重置"))) return; open(await getDefault(), ""); toast("已换回默认片单"); };
  return box(`片单 · ${film.scenes.length} 段`, checkEl, h("div", { class: "acts" }, fold(true), fold(false), button("重置回默认", reset)), list, button("加一段", add));
}
const exportBox = () => box("导出",
  field("清晰度", select({ value: px, options: [[720, "720p"], [1080, "1080p"], [2160, "4K"]], onchange: (v) => { px = +v; show(); } })),
  field("帧率", select({ value: fps, options: [[24, "24"], [30, "30"], [60, "60"]], onchange: (v) => (fps = +v) })),
  h("div", { class: "acts" }, button("导出 MP4", () => run().catch(fail), { class: "btn main", id: "go" }), button("先试 1 秒", () => run(Math.max(0, t - .5), Math.min(length(), t + .5)).catch(fail)), button("停止", () => run.stop?.())),
  h("progress", { id: "p", max: 1, value: 0, hidden: true }),
  h("p", { id: "say" }),
  mode === "film" && h("div", { class: "acts" },
    button("存进库", store),
    films.length > 0 && select({ label: "打开库里的片单", options: [["", "打开库里的片单…"], ...films.map((f) => [f.file, f.name])], onchange: async (v) => { const d = v && (await readJson(v)); if (d) open(d, v); } }),
    button("下载片单", () => download(new Blob([JSON.stringify(film, null, 2)], { type: "application/json" }), "片单.json")),
    h("label", { class: "btn" }, "读片单", h("input", { type: "file", accept: ".json", hidden: true, onchange: (e) => readFilmFile(e.target.files[0]) }))));

/** 重画右边整栏。只在结构变了的时候调（换模式、加减段、换版式），改文字不用 */
function form() {
  $("#mode").replaceChildren(...[["film", "动作片单"], ["video", "整段视频换年代"]].map(([k, name]) => h("button", { "aria-selected": String(k === mode), onclick: () => { stop(); mode = k; t = 0; form(); show(); } }, name)));
  sceneEls = [];
  $("#side").replaceChildren(...[lookBox(), mode === "film" && coverBox(), assetBox(), mode === "film" && scenesBox(), exportBox()].filter(Boolean));
  checkup();
  label();
}

// ───── 导出
function fail(e) { busy = false; $("#go").disabled = false; say("没有导出：" + e.message); console.error(e); }
/** 从 from 到 to 这一段的声音，编成 AAC。没放声音就垫一段静音 */
async function soundtrack(from, to) {
  const n = Math.ceil((to - from) * 48000);
  if (!audio) {
    const s = parseAdts(new Uint8Array(await fetch("engine/silence.aac").then((r) => r.arrayBuffer()))), packets = [];
    while (packets.length < Math.ceil(n / 1024) + 3) packets.push(...s.packets.slice(2));
    return { ...s, packets };
  }
  const cfg = { codec: "mp4a.40.2", sampleRate: 48000, numberOfChannels: 2, bitrate: 192000, aac: { format: "adts" } };
  if (!window.AudioEncoder || !(await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) throw new Error("这个浏览器不能编码 AAC 声音，请用电脑上最新的 Chrome 导出，或先去掉声音。");
  const ctx = new OfflineAudioContext(2, n + 4096, 48000), src = ctx.createBufferSource();
  src.buffer = audio;
  src.connect(ctx.destination);
  src.start(0, Math.min(from, audio.duration));
  const buf = await ctx.startRendering(), parts = [];
  let bad;
  const enc = new AudioEncoder({ output: (c) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); parts.push(d); }, error: (e) => (bad = e) });
  enc.configure(cfg);
  for (let i = 0; i < buf.length; i += 4800) {
    const m = Math.min(4800, buf.length - i), d = new Float32Array(m * 2);
    d.set(buf.getChannelData(0).subarray(i, i + m));
    d.set(buf.getChannelData(1).subarray(i, i + m), m);
    const a = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d });
    enc.encode(a);
    a.close();
  }
  await enc.flush();
  if (bad) throw bad;
  const all = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of parts) { all.set(x, o); o += x.length; }
  return parseAdts(all);
}
/** 挑一个这台机器能用的 H.264 编码配置，先试硬件 */
async function videoConfig(W, H) {
  for (const hardwareAcceleration of ["prefer-hardware", "no-preference"]) for (const codec of ["avc1.640033", "avc1.64002A", "avc1.4D0028"]) {
    const c = { codec, width: W, height: H, framerate: fps, bitrate: Math.round(W * H * fps * (px > 1080 ? .09 : .16)), hardwareAcceleration, avc: { format: "avc" }, latencyMode: "quality" };
    if ((await VideoEncoder.isConfigSupported(c).catch(() => ({}))).supported) return c;
  }
  throw new Error("这个浏览器不能编码 H.264，请用 Google Chrome。");
}
/** 让出一下主线程，进度条才画得出来 */
const breathe = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

async function run(from = 0, to = length()) {
  if (busy) return;
  if (!window.VideoEncoder) throw new Error("请用电脑上的 Google Chrome 打开（地址要是 https 或 localhost），这个浏览器不能编码。");
  stop();
  busy = true;
  $("#go").disabled = true;
  let halt = false;
  run.stop = () => (halt = true);
  const n = Math.max(1, Math.round((to - from) * fps)), [W, H] = sizes(), bar = $("#p");
  bar.hidden = false;
  const snd = await soundtrack(from, to), cfg = await videoConfig(W, H), chunks = [];
  let avcC, bad;
  const enc = new VideoEncoder({ error: (e) => (bad = e), output: (c, meta) => {
    const d = new Uint8Array(c.byteLength);
    c.copyTo(d);
    chunks.push({ data: d, key: c.type === "key", frame: Math.round(c.timestamp * fps / 1e6) });
    const x = meta?.decoderConfig?.description;
    if (x) avcC ||= new Uint8Array(ArrayBuffer.isView(x) ? x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) : x.slice(0));
  } });
  enc.configure(cfg);
  const began = performance.now();
  for (let i = 0; i < n && !halt; i++) {
    await paint(from + i / fps);
    const frame = new VideoFrame(view, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
    enc.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();
    while (enc.encodeQueueSize > 6 && !bad) await new Promise((r) => setTimeout(r, 3));
    if (bad) throw bad;
    if (i % 6 === 5 || i === n - 1) {
      bar.value = (i + 1) / n;
      const ms = (performance.now() - began) / (i + 1);
      say(`第 ${i + 1} / ${n} 帧，还要约 ${Math.ceil(ms * (n - i - 1) / 1000)} 秒。请让这个标签页留在前台。`);
      await breathe();
    }
  }
  if (halt) { enc.close(); busy = false; $("#go").disabled = false; return say("已停止，没有保存文件。"); }
  await enc.flush();
  enc.close();
  const mp4 = writeMp4({ chunks, avcC, w: W, h: H, fps }, snd, 0, n / fps), blob = mp4 instanceof Blob ? mp4 : new Blob([mp4], { type: "video/mp4" });
  const name = `${mode === "film" ? film.title || "风格片" : "年代片"}-${mode === "film" ? (isMix(film.skin) ? "混搭" : film.skin) : look || "原样"}-${film.ratio.replace(":", "x")}.mp4`;
  window.lastBlob = blob;
  if (!run.quiet) download(blob, name);
  busy = false;
  $("#go").disabled = false;
  say(`完成：${name}，${(blob.size / 1e6).toFixed(1)} MB，${(n / fps).toFixed(1)} 秒，用时 ${((performance.now() - began) / 1000).toFixed(0)} 秒。文件在“下载”文件夹。`);
  return blob;
}

// ───── 开场
await listFilms();
if (Q.get("load") && !loaded) toast("没找到这份片单");
form();
await defaults;
useVoice().then(form);
t = Math.min(1.6, length() / 2);
await show();
/** 留给检查脚本（tools/check.mjs）和控制台用 */
window.studio = {
  run, paint, length, canvas: view,
  get film() { return film; },
  set(o) {
    if (o.px) px = o.px;
    if (o.fps) fps = o.fps;
    if (o.film) { film = fit(o.film); look = film.look; }
    if (o.look !== undefined) look = film.look = o.look;
    if (o.me) Object.assign(me, o.me);
    if (o.skin) film.skin = o.skin;
    if (o.ratio) film.ratio = o.ratio;
    if (o.mode) mode = o.mode;
    if (o.quiet) run.quiet = 1;
    form();
  },
};
