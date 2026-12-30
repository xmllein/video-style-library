// “自己的风格”里的三个分区：版式、风格混搭、我的指纹。app 的说明见 ui/tabs.js
import { PRESETS } from "../data/presets.mjs";
import { LAYOUTS, usesMove } from "../engine/layouts.js";
import { SKINS } from "../engine/skins.js";
import { skinOf, combos, mixName, paletteOf, parse } from "../engine/mix.js";
import { drawFilm, filmLength, DEMO } from "../engine/moves.js";
import { fitMe, meColors } from "../engine/me.js";
import { fromPalette } from "../engine/color.js";
import { h, btn, chip, row, select, copy, toast, palette, loadImage, download } from "./dom.js";
import { kitCanvas, media } from "./preview.js";
import { keepMe, keepSkins, toLibrary, today } from "./store.js";
import { HOME } from "./texts.js";
import { mineCard } from "./tabs.js";

const MAX_PARTS = 6;
/** 除了灰模以外的全部皮肤 */
const realSkins = () => Object.values(SKINS).filter((s) => s.T.slug !== "gray");

export default function ownTabs(app) {
  const { data, opt, film, go, draw } = app, skins = data.skins, me = data.me;
  const gridClass = () => "grid" + (opt.ratio === "9:16" ? " tall" : "");

  // ───── 版式
  const layoutText = (l) => `【版式】${l.zh}（${l.slug}）\n画面：${l.desc}\n用在：${l.fit}\n用法：片单 JSON 里给那一段写 "layout": "${l.slug}"${/head/.test(l.slug) || l.slug === "title-board" ? `，标题条文字写 "head": "…"` : ""}${l.slug === "talk-cards" ? `，浮卡文字写 "cards": ["…", "…"]` : ""}\n${usesMove(l.slug) ? "任意动作都能放进看板，横、竖、方会自动改排法" : "这种版式不显示动作"}`;
  const layoutFilm = (l) => ({ scenes: [{ move: "check-list", dur: 4, layout: l.slug, head: "三步做完一条片", cards: ["配色", "字体", "质感", "节奏"], captions: ["边讲边把要点列出来"] }] });
  function useLayout(l) {
    const f = film.get(), last = f.scenes[f.scenes.length - 1];
    if (!last) return toast("片单还是空的，先去动作白模加一个动作");
    if (l.slug === "full") delete last.layout; else last.layout = l.slug;
    f.ratio = opt.ratio;
    film.set(f);
    toast(`第 ${f.scenes.length} 段改成${l.zh}`);
  }
  const layouts = {
    name: "版式", layer: "自己的风格", dated: true, add: "版式", ph: "搜版式：左人右板、录屏、头像",
    intro: "决定人、看板、录屏、标题条各摆在哪。看板里能放任意一个动作，横、竖、方会自动改排法。一条口播片至少换三种，画面才不闷。",
    items: [...LAYOUTS, ...data.mine.filter((m) => m.type === "版式")],
    rows: [["分类", (l) => l.cat || "入库样片"]],
    hay: (l) => [l.slug, l.zh, l.name, l.desc, l.fit, l.cat, l.look].join(" ").toLowerCase(),
    group: (l) => l.cat || "入库样片", tall: () => opt.ratio === "9:16",
    extra: () => app.stageRows(),
    card: (l) => l.type ? mineCard(l) : h("article", { class: "card" },
      kitCanvas(opt.ratio, 4.6, 3, (k, t) => drawFilm(k, skinOf(opt.skin), layoutFilm(l), Math.min(t, 3.99))),
      h("div", { class: "b" },
        h("h3", {}, l.zh, h("span", { class: "tag" }, l.cat)),
        h("div", { class: "code" }, l.slug),
        h("p", {}, l.desc),
        h("dl", {}, h("dt", {}, "用在"), h("dd", {}, l.fit)),
        h("div", { class: "acts" }, btn("复制版式配置", () => copy(layoutText(l), "版式配置已复制"), 1), btn("用在片单最后一段", () => useLayout(l))))),
  };

  // ───── 风格混搭
  const pick = ["swiss", "ink", "collage"], colors = [];
  let kind = "全部";
  /** 当前的原料：选中的皮肤，加上只取颜色的成片 */
  const parts = () => [...pick.map((id) => ({ id, name: SKINS[id].T.name })), ...colors];
  const full = () => parts().length >= MAX_PARTS && (toast(`最多选 ${MAX_PARTS} 种，先去掉一个`), true);
  const presets = [...PRESETS, ...data.mine.filter((m) => m.type === "风格")];

  const swatch = (id) => { const T = skinOf(id).T; return h("div", { class: "sw", "aria-hidden": "true" }, ["bg", "ink", "accent", "accent2"].map((n) => h("i", { style: `background:${T[n]}` }))); };
  const mixText = (id, name) => { const T = skinOf(id).T, { a, b, c } = parse(id); return `【混搭风格】${name}（${id}）\n配方：${mixName(id)}\n底和字来自 ${SKINS[a].T.name}，卡片和线条来自 ${SKINS[b].T.name}，配色来自 ${SKINS[c]?.T.name || "自选的四个颜色"}\n配色：底 ${T.bg.trim()}，字 ${T.ink.trim()}，主色 ${T.accent.trim()}，辅色 ${T.accent2.trim()}\n用法：片单 JSON 写 "skin": "${id}"，任意动作和版式都能套`; };
  const deepText = () => `从视频工作库里混出几种新风格。\n\n先读 ${HOME}/给AI看.md 里“混出新风格”一节。这次用这几种做原料：\n${parts().map((s) => `- ${s.name}${s.id ? `（${s.id}）` : `（只取颜色：${[s.colors.bg, s.colors.ink, s.colors.accent, s.colors.accent2].join(" ")}）`}`).join("\n")}\n\n两两组合，每组先用一句话说清“拿了谁的什么、又拿了谁的什么”，再写成 engine/skins.js 里的一套新皮肤，要比单纯换颜色更进一步，比如一个的骨架配另一个的图形。每套做一张 12 格联系表给我挑，我点头的再留下。`;

  /** “收进我的库”：点了先让人起名，回车或确定才存；已经收下的显示“移出我的库” */
  function keepBtn(id, auto) {
    const box = h("span", { class: "keep" });
    const remove = async () => { skins.splice(skins.findIndex((s) => s.id === id), 1); await keepSkins(skins, id); toast("已移出"); draw(); };
    const ask = () => {
      const save = async () => {
        const name = input.value.trim() || auto;
        skins.push({ id, name, added: today() });
        toast((await keepSkins(skins)) ? `“${name}”已收进库` : `“${name}”只存在这个浏览器里，库没写进去`);
        draw();
      };
      const input = h("input", { type: "text", value: auto, "aria-label": "新风格的名字", onkeydown: (e) => { if (e.key === "Enter") save(); if (e.key === "Escape") idle(); } });
      box.replaceChildren(input, btn("确定", save, 1));
      input.select();
    };
    const idle = () => box.replaceChildren(skins.some((s) => s.id === id) ? btn("移出我的库", remove) : btn("收进我的库", ask, 1));
    idle();
    return box;
  }
  const mixCard = (id, name, note, tag) => h("article", { class: "card" },
    kitCanvas(opt.ratio, filmLength(DEMO) + .6, 6.9, (k, t) => drawFilm(k, skinOf(id), DEMO, t)),
    h("div", { class: "b" },
      h("h3", {}, name, tag && h("span", { class: "tag" }, tag)),
      swatch(id),
      h("p", {}, note),
      h("div", { class: "code" }, id),
      h("div", { class: "acts" }, keepBtn(id, name), btn("复制配置", () => copy(mixText(id, name), "混搭配置已复制")), btn("去套动作", () => { opt.skin = id; go("moves"); }), h("a", { class: "btn", href: `render.html?skin=${encodeURIComponent(id)}` }, "用它做片"))));
  const group = (name, list) => [h("h2", { class: "group" }, name, h("small", {}, String(list.length))), h("div", { class: gridClass() }, list)];

  async function addColors(id) {
    const p = presets.find((v) => v.id === id);
    if (!p || full() || colors.some((c) => c.key === p.id)) return;
    const pal = p.palette?.length ? p.palette : await palette(`previews/${p.id}.jpg`);
    if (!pal.length) return toast("这条没有样片，取不到颜色");
    colors.push({ key: p.id, name: p.name, colors: fromPalette(pal) });
    draw();
  }
  function togglePart(slug) {
    const i = pick.indexOf(slug);
    if (i >= 0) pick.splice(i, 1); else if (full()) return; else pick.push(slug);
    draw();
  }
  const mix = {
    name: "风格混搭", layer: "自己的风格", count: () => skins.length,
    intro: "挑 3 到 5 种喜欢的，两两组合出新的。“换配色”是一套的画法配另一套的颜色，“换卡片”是一套的底和字配另一套的卡片和线条。看中的收进库，之后动作、版式、做片都能用。",
    custom(root, bar) {
      const list = combos(parts()).filter((c) => kind === "全部" || c.kind === kind);
      bar.replaceChildren(
        row("原料", realSkins().map((s) => chip(s.T.name, pick.includes(s.T.slug), () => togglePart(s.T.slug)))),
        row("只取颜色", colors.map((c, i) => chip(`${c.name} ×`, true, () => { colors.splice(i, 1); draw(); })),
          select({ label: "从成片或预设取颜色", options: [["", "从成片或外部预设取颜色…"], ...presets.map((p) => [p.id, p.name])], onchange: addColors })),
        row("方式", ["全部", "换配色", "换卡片"].map((v) => chip(v, kind === v, () => { kind = v; draw(); }))),
        app.ratioRow(),
        row("更进一步", btn("复制混搭指令，交给 AI 重画", () => copy(deepText(), "混搭指令已复制"))));
      const out = [];
      if (skins.length) out.push(...group("已经收下的", skins.map((s) => mixCard(s.id, s.name, mixName(s.id), s.added || ""))));
      for (const k of ["换配色", "换卡片"]) {
        const some = list.filter((c) => c.kind === k);
        if (some.length) out.push(...group(k, some.map((c) => mixCard(c.id, `${c.a.name} × ${c.b.name}`, c.note, k))));
      }
      root.replaceChildren(...(out.length ? out : [h("p", { class: "empty" }, "至少选两种，其中一种要是上面“原料”里的。")]));
      return `${parts().length} 种原料，组合出 ${list.length} 种`;
    },
  };

  // ───── 我的指纹
  const FILM = { scenes: [
    { move: "title-rise", dur: 2.6, part: "开头", data: { title: "先定风格再动手", sub: "少返工的第一步" } },
    { move: "check-list", dur: 4, part: "审美", layout: "person-left", captions: ["先攒自己的素材"] },
    { move: "pair-mix", dur: 4.6, part: "混搭", layout: "title-board", head: "两两混出新的" }] };
  let base = "hud";
  const meText = () => `【我的指纹】\n${me.colors.on ? `配色：底 ${me.colors.bg}，字 ${me.colors.ink}，主色 ${me.colors.accent}，辅色 ${me.colors.accent2}\n` : ""}${me.brand ? `栏目名：${me.brand}，放在顶部左边\n` : ""}${me.bar ? "章节进度条：在顶部，每段片单写 part（章节名），当前章高亮\n" : ""}${me.timer ? "计时：顶部右边\n" : ""}${me.mascot ? `形象：${me.mascotAt}角，高 ${me.mascotSize}（短边按 1080 算），图片在 data/me.json 的 mascot\n` : ""}饱和度 ${me.sat}，亮度 ${me.bright}\n每条片都保留这几样，做片页会自动套上；数据在 ${HOME}/data/me.json`;
  /** 改了就存浏览器；redo 表示表单本身也要重画 */
  const change = (redo) => { keepMe(me); if (redo) draw(); };
  const field = (name, control, note) => h("label", { class: "f" }, h("span", {}, name), h("div", {}, control, note && h("small", {}, note)));
  const tick = (on, label, set) => h("span", { class: "check" }, h("input", { type: "checkbox", checked: !!on, onchange: (e) => set(e.target.checked) }), label);
  const range = (value, min, max, step, set) => {
    const shown = h("output", {}, String(value));
    const input = h("input", { type: "range", min, max, step, value, oninput: () => { shown.textContent = input.value; set(+input.value); change(); } });
    return h("span", { class: "rng" }, input, shown);
  };
  /** 形象图缩到 512 以内再存，免得指纹文件太大 */
  async function shrink(file) {
    const url = URL.createObjectURL(file), i = await loadImage(url);
    URL.revokeObjectURL(url);
    if (!i) return null;
    const s = Math.min(1, 512 / Math.max(i.width, i.height)), c = Object.assign(document.createElement("canvas"), { width: Math.round(i.width * s), height: Math.round(i.height * s) });
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  }
  async function setMascot(file) {
    const d = await shrink(file);
    if (!d) return toast("图片打不开");
    me.mascot = d;
    media.mascot = await loadImage(d);
    change(true);
  }
  async function importMe(file) {
    try {
      const v = fitMe(JSON.parse(await file.text()));
      for (const k of Object.keys(me)) delete me[k];
      Object.assign(me, v);
      media.mascot = await loadImage(me.mascot);
      change(true);
    } catch {
      toast("这个文件不是指纹");
    }
  }
  function colorsFrom(id) {
    const p = paletteOf(skinOf(id).T);
    Object.assign(me.colors, { on: true, bg: p.bg, ink: p.ink, accent: p.accent, accent2: p.accent2 });
    change(true);
  }
  const colorBox = (name, key) => h("label", { class: "col" }, h("input", { type: "color", value: me.colors[key], oninput: (e) => {
    me.colors[key] = e.target.value.toUpperCase();
    if (me.colors.on) return change();
    me.colors.on = true;
    change(true);
  } }), name);

  const own = {
    name: "我的指纹", layer: "自己的风格", count: () => (me.on ? "开" : "关"),
    intro: "每条片都带着的几样东西：自己的配色、栏目名、章节进度、形象、浓淡。打开以后，做片页的每条片都会自动套上，换什么风格都认得出是你的。",
    custom(root, bar) {
      bar.replaceChildren(
        row("底子", realSkins().map((s) => chip(s.T.name, base === s.T.slug, () => { base = s.T.slug; draw(); })), skins.map((s) => chip(s.name, base === s.id, () => { base = s.id; draw(); }))),
        app.ratioRow());
      const skinOptions = [...Object.values(SKINS).map((s) => [s.T.slug, s.T.name]), ...skins.map((s) => [s.id, s.name])];
      const form = h("div", { class: "box own" },
        field("总开关", tick(me.on, "做片时自动套上", (v) => { me.on = v; change(true); })),
        field("配色", h("div", { class: "cols" },
          tick(me.colors.on, "盖住风格自带的颜色", (v) => { me.colors.on = v; change(true); }),
          h("div", {}, colorBox("底", "bg"), colorBox("字", "ink"), colorBox("主色", "accent"), colorBox("辅色", "accent2")),
          select({ label: "从一套风格取颜色", options: [["", "从一套风格取颜色…"], ...skinOptions], onchange: (v) => v && colorsFrom(v) }))),
        field("栏目名", h("input", { type: "text", value: me.brand, maxlength: 16, placeholder: "不写就不显示", oninput: (e) => { me.brand = e.target.value.trim(); change(); } })),
        field("章节进度", tick(me.bar, "顶部显示，当前章高亮", (v) => { me.bar = v; change(); })),
        field("计时", tick(me.timer, "顶部右边显示时间", (v) => { me.timer = v; change(); })),
        field("形象", h("div", { class: "cols" },
          h("input", { type: "file", accept: "image/png,image/webp,image/jpeg,image/svg+xml", onchange: (e) => setMascot(e.target.files[0]) }),
          me.mascot && btn("去掉形象", () => { me.mascot = ""; media.mascot = null; change(true); }),
          select({ label: "形象放在哪", value: me.mascotAt, options: ["右下", "左下", "右上", "左上"].map((v) => [v, v]), onchange: (v) => { me.mascotAt = v; change(); } }),
          range(me.mascotSize, 80, 320, 10, (v) => (me.mascotSize = v))), "透明底的 PNG 最好，图片只存在你自己的机器上"),
        field("饱和度", range(me.sat, .4, 1.6, .05, (v) => (me.sat = v))),
        field("亮度", range(me.bright, .7, 1.3, .02, (v) => (me.bright = v))),
        h("div", { class: "acts" },
          btn("存进库", async () => toast((await toLibrary("data/me.json", me)) ? "已存进 data/me.json，AI 也能读到" : "没写进库，只存在这个浏览器里"), 1),
          btn("复制指纹说明", () => copy(meText(), "指纹说明已复制")),
          btn("导出文件", () => download(new Blob([JSON.stringify(me, null, 2)], { type: "application/json" }), "我的指纹.json")),
          h("label", { class: "btn" }, "导入文件", h("input", { type: "file", accept: ".json", hidden: true, onchange: (e) => importMe(e.target.files[0]) }))));
      // 预览总是按“打开”来画，关着也能先看效果
      const view = kitCanvas(opt.ratio, filmLength(FILM), 5.6, (k, t) => { const m = { ...me, on: true }; drawFilm(k, skinOf(base, meColors(m)), FILM, t, m); }, opt.ratio === "9:16" ? 620 : 540);
      root.replaceChildren(h("div", { class: "ownwrap" }, form, h("div", { class: "ownview" }, view, h("p", { class: "code" }, me.on ? "做片时会自动套上" : "现在是预览，总开关还没打开"))));
      return me.on ? "已打开" : "还没打开";
    },
  };

  return { layouts, mix, own };
}
