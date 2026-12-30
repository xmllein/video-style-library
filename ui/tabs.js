// 图鉴的六个分区：视频风格、年代史与机器技法、镜头配方、口播动效、动效手法、动作白模。
// 每个分区是一份说明：items 条目，rows 一排排选择片，selects 下拉，check 打勾项，quick 快捷片，
// hay 搜索时比对的文字，group 按什么分组，card 怎么画一张卡片。筛选和列表由 ui/library.js 统一处理。
import { PRESETS, SOURCES, USES, CATS } from "../data/presets.mjs";
import { SKIN_INFO } from "../data/skins-info.mjs";
import { demoOf, posterOf, demoLine } from "../data/skin-demos.mjs";
import { SKINS } from "../engine/skins.js";
import { skinOf, isMix, mixName } from "../engine/mix.js";
import { MOVES, MOVE, DEMO, drawMove, drawFilm, filmLength } from "../engine/moves.js";
import { LOOKS } from "../engine/eras.js";
import { h, btn, chip, row, copy, toast } from "./dom.js";
import { video, kitCanvas, actCanvas, shotVideo } from "./preview.js";
import { GRADE, sourceLink, mineText, todoText, styleText, moveText, atlasText, shotText, talkText } from "./texts.js";

/** 把一个条目的几个字段拼成搜索用的小写文字 */
export const text = (o, ...keys) => keys.map((k) => (Array.isArray(o[k]) ? o[k].join(" ") : o[k] || "")).join(" ").toLowerCase();

// ───── 卡片的零件
const card = (mediaEl, ...body) => h("article", { class: "card" }, mediaEl, h("div", { class: "b" }, body));
const title = (name, tag, tagClass = "") => h("h3", {}, name, tag && h("span", { class: "tag " + tagClass }, tag));
const code = (s) => h("div", { class: "code" }, s);
/** 说明表：[名字, 内容] 一对一行，内容为空的跳过 */
const facts = (...pairs) => h("dl", {}, pairs.filter((p) => p && p[1]).map(([k, ...v]) => [h("dt", {}, k), h("dd", {}, v)]));
const acts = (...kids) => h("div", { class: "acts" }, kids);
const out = (href, label) => h("a", { href, target: "_blank", rel: "noreferrer" }, label);
/** 点开才填内容的折叠块 */
const more = (label, fill) => {
  const d = h("details", {}, h("summary", {}, label));
  d.addEventListener("toggle", () => { if (d.open && d.children.length === 1) { const box = h("div"); d.append(box); fill(box); } });
  return d;
};

/** 自己入库的样片，风格、动作、版式三个分区共用 */
export const mineCard = (m) => card(
  m.still ? h("img", { class: "media", src: `previews/mine/${m.id}.jpg`, alt: m.name, loading: "lazy", decoding: "async" }) : video(`previews/mine/${m.id}.mp4`, `previews/mine/${m.id}.jpg`),
  title(m.name, m.todo || m.type, m.todo ? "todo" : ""),
  code(`${m.id} · ${m.added} 入库`),
  m.look && h("p", {}, m.look),
  facts(["适合", m.fit], m.src && ["出处", /^https:/.test(m.src) ? out(m.src, "打开来源") : m.src, m.credit ? `（${m.credit}）` : ""], m.move && ["白模", MOVE[m.move]?.zh || m.move]),
  acts(btn("复制配置", () => copy(mineText(m), "配置已复制"), 1), m.todo && btn("复制补全指令", () => copy(todoText(m), "指令已复制"))));

const era = (a) => {
  if (a.kind === "machine") return "机器技法";
  const y = parseInt(a.decade);
  return y < 1890 ? "早期摄影" : y < 1930 ? "默片与手工印相" : y < 1960 ? "彩色胶片与黄金时代" : y < 1990 ? "电视、录像与实验" : y < 2010 ? "数字早期" : "网络与 AI";
};
const span = (d) => (d <= 3 ? "3 秒以内" : d <= 4 ? "3–4 秒" : "4 秒以上");
const power = (s) => (/^低/.test(s.energy) ? "低" : /^高/.test(s.energy) ? "高" : /^中高/.test(s.energy) ? "中高" : /^中/.test(s.energy) ? "中" : "随用法变");

/** 年代史条目的官方提示词和图例，展开时才向原站读 */
async function official(a, box) {
  box.textContent = "正在向原站读取…";
  const safe = (u) => { try { const x = new URL(u, "https://atlas.letz.ai"); return x.protocol === "https:" ? x.href : null; } catch { return null; } };
  try {
    const j = await fetch(`https://atlas.letz.ai/api/public/atlas/effects/${a.slug}`).then((r) => r.json()), e = j.effect || j, p = j.prompt || e.prompt;
    const prompt = typeof p === "string" ? p : p ? p.text || JSON.stringify(p, null, 1) : "";
    const pics = [e.image && { src: e.image, page: e.sourceUrl, title: e.caption, artist: e.credit }, ...(j.gallery || []).slice(0, 1)].filter(Boolean);
    box.textContent = "";
    if (prompt) box.append(h("pre", { lang: "en" }, prompt), btn("复制官方提示词", () => copy(prompt, "官方提示词已复制")));
    if (pics.length) box.append(h("div", { class: "pics" }, pics.map((x) => h("figure", {},
      h("img", { src: safe(x.src), loading: "lazy", decoding: "async", alt: x.title || a.en, referrerpolicy: "no-referrer" }),
      h("figcaption", {}, [x.title, x.artist, x.license].filter(Boolean).join(" · "), " ", safe(x.page) && out(safe(x.page), "出处"))))));
    if (!box.childNodes.length) box.textContent = "原站这一条没有提示词。";
  } catch {
    box.textContent = "读取失败，可能没有联网。可以点“原页面”查看。";
  }
}

/**
 * app 是 ui/library.js 传来的：data 各份数据，opt 当前皮肤和画幅，film 片单存取，
 * go(分区) 换分区，find(分区, 词) 带着搜索词过去，draw() 重画。
 */
export default function libraryTabs(app) {
  const { data, opt, film, go, find, draw } = app;
  const mine = (type) => data.mine.filter((m) => m.type === type);

  // ───── 视频风格
  const styleItems = () => [
    ...Object.entries(SKIN_INFO).map(([id, x]) => ({ id: "skin-" + id, skin: id, name: SKINS[id].T.name, cat: "录屏包装", src: "skin", ...x })),
    ...data.skins.map((m) => ({ id: m.id, skin: m.id, name: m.name, cat: "录屏包装", src: "mix", look: `${mixName(m.id)}。`, fit: "看配方里两套各自适合什么", uses: [], grade: "A", added: m.added })),
    ...mine("风格").map((m) => ({ ...m, src: "added", mine: m, cat: m.cat || "入库样片", grade: "B", ref: m.src })),
    ...PRESETS,
  ];
  /** 皮肤卡片的画面：照某条成片做的皮肤先放原片，可以切到套上皮肤的示范片。返回画面和它下面那行说明 */
  function skinMedia(s) {
    const demo = opt.same ? DEMO : demoOf(s.skin);
    const cv = kitCanvas("16:9", filmLength(demo) + .6, posterOf(demo), (k, t) => { k.cap = false; drawFilm(k, skinOf(s.skin), demo, t); });
    const from = !opt.same && data.origins[s.skin], origin = typeof from === "string" ? { preset: from } : from, P = origin && PRESETS.find((p) => p.id === origin.preset);
    const note = h("div", { class: "demo" });
    const say = (raw) => note.replaceChildren(h("b", {}, raw ? "原片" : "示范片"), raw
      ? `${origin.name || `“${P.name}”`}的片段，这套皮肤是照它做的。${origin.name ? `同一条片也在“${SOURCES[P.src].name}”里，叫${P.name}` : `在“${SOURCES[P.src].name}”里也能找到`}`
      : demoLine(demo, MOVE));
    if (!P) { say(false); return { media: cv, note }; }
    const v = video(`previews/${P.id}.mp4`, `previews/${P.id}.jpg`);
    const swap = h("button", { class: "btn", onclick: () => { const raw = v.hidden; v.hidden = !raw; cv.hidden = raw; swap.textContent = raw ? "看皮肤示范" : "看原片"; say(raw); } }, "看皮肤示范");
    cv.hidden = true;
    say(true);
    return { media: h("div", { class: "swap" }, v, cv, swap), note };
  }
  const styles = {
    name: "视频风格", layer: "审美", dated: true, add: "风格", ph: "搜风格：名字、代号、用途，比如 水墨、产品、数据",
    intro: "决定画面长什么样：颜色、字体、质感。“自制换皮”16 套各放一条符合它题材的示范片，卡片上写着片名和用到的动作；想只比颜色和质感，把“示范片”切到“同一条片对比”。自制换皮和自己收下的混搭能直接套在任意动作上导出，其余是做过的成片和外部预设，复制配置就能照着做。",
    items: styleItems(), fresh: styleItems,
    extra: () => [row("示范片", chip("各讲各的题材", !opt.same, () => { opt.same = false; draw(); }), chip("同一条片对比", !!opt.same, () => { opt.same = true; draw(); }))],
    also: [["video-shotcraft", "shots"], ["video-talkcraft", "talk"]],
    rows: [["来源", (s) => SOURCES[s.src].name], ["分类", (s) => s.cat, CATS], ["用来", (s) => s.uses, USES], ["复用", (s) => GRADE[s.grade]]],
    hay: (s) => text(s, "id", "name", "cat", "look", "fit", "uses", "ref", "how") + SOURCES[s.src].name.toLowerCase(),
    group: (s) => SOURCES[s.src].name,
    card(s) {
      if (s.mine) return mineCard(s.mine);
      const S = SOURCES[s.src], M = s.skin && skinMedia(s), link = sourceLink(s);
      return card(M ? M.media : video(`previews/${s.id}.mp4`, `previews/${s.id}.jpg`),
        title(s.name, s.cat),
        M && M.note,
        code(`${s.skin || s.ref || s.id} · ${GRADE[s.grade]}${s.era ? " · " + s.era : ""}`),
        h("p", {}, s.look),
        facts(["适合", s.fit], ["来源", link ? out(link, S.name) : S.name, S.credit ? `（${S.credit}）` : ""]),
        acts(btn("复制风格配置", async () => copy(await styleText(s), "风格配置已复制"), 1),
          s.skin && h("a", { class: "btn", href: `render.html?skin=${encodeURIComponent(s.skin)}`, title: "带着这条示范片去做片页，文案可以改" }, "用它做片"),
          s.skin && btn("去套动作", () => { opt.skin = s.skin; go("moves"); })));
    },
  };

  // ───── 动作白模
  function addToFilm(m) {
    const f = film.get(), prev = f.scenes[f.scenes.length - 1], scene = { move: m.slug, dur: m.dur, data: structuredClone(m.data) };
    if (prev?.next) { scene.trans = prev.next; delete prev.next; }
    f.scenes.push(scene);
    f.skin = opt.skin;
    f.ratio = opt.ratio;
    film.set(f);
    toast(`已加入片单，第 ${f.scenes.length} 个`);
  }
  function useAsTransition(m) {
    const f = film.get();
    if (!f.scenes.length) return toast("先加一个动作，再选换场");
    f.scenes[f.scenes.length - 1].next = m.slug;
    film.set(f);
    toast("下一个加入的动作会用这个换场");
  }
  const moves = {
    name: "动作白模", layer: "自己的风格", dated: true, add: "动作", ph: "搜动作：名字、用途、口播例句，比如 翻页、打叉、排名",
    intro: "只存动作：位置、时间、节奏，不存颜色和字体，所以先用灰块看。选一套皮肤，所有动作立刻换上；挑好的动作加进片单，去做片页改文案、导出。",
    items: [...MOVES, ...mine("动作")],
    rows: [["时长", (m) => span(m.dur), ["3 秒以内", "3–4 秒", "4 秒以上"]], ["关系", (m) => m.rel || []], ["主类型", (m) => (Array.isArray(m.type) ? m.type : [])], ["分类", (m) => m.cat || "入库样片"]],
    hay: (m) => text(m, "slug", "zh", "cat", "rel", "type", "desc", "beat", "say") + JSON.stringify(m.data),
    group: (m) => m.cat || "入库样片", tall: () => opt.ratio === "9:16",
    extra: () => app.stageRows(),
    card: (m) => m.id ? mineCard(m) : card(
      kitCanvas(opt.ratio, m.dur + .5, m.trans ? 1.12 : m.dur * .9, (k, t) => { k.cap = false; drawMove(k, skinOf(opt.skin), m, Math.min(t, m.dur)); }),
      title(m.zh, `${m.dur} 秒`),
      code(`${m.slug} · ${m.cat}`),
      h("p", {}, m.desc),
      facts(["节奏", m.beat], ["适合", `“${m.say}”`]),
      acts(btn("复制动作配置", () => copy(moveText(m), "动作配置已复制"), 1), m.trans ? btn("用作换场", () => useAsTransition(m)) : btn("加入片单", () => addToFilm(m)))),
  };

  // ───── 年代史与机器技法
  const atlas = {
    name: "年代史与机器技法", layer: "审美", ph: "搜画面效果：中文名或英文名",
    intro: "从 1820 年代到今天的画面效果，加上边缘检测、抖动、网点这类机器算出来的效果。带样片的可以直接套在你自己的视频上导出；说明是自己写的，条目和官方提示词来自 Lens & Look Atlas，展开时才向原站读取。",
    items: [...data.atlas, ...data.machine],
    rows: [["目录", (a) => (a.kind === "machine" ? "机器技法" : "年代史")]],
    selects: [["全部年代和章节", (a) => a.decade], ["全部分类", era]],
    check: ["只看有样片的", (a) => a.slug in LOOKS],
    hay: (a) => text(a, "slug", "zh", "en", "decade", "text"),
    group: (a) => a.decade,
    /** 同一组里有样片的排前面 */
    order: (a, b) => (b.slug in LOOKS) - (a.slug in LOOKS),
    card(a) {
      const has = a.slug in LOOKS;
      return card(has && video(`previews/era/${a.slug}.mp4`, `previews/era/${a.slug}.jpg`),
        title(a.zh, a.decade),
        code(a.en),
        h("p", {}, a.text),
        acts(btn("复制提示词", () => copy(atlasText(a), "提示词已复制"), has), has && h("a", { class: "btn", href: `render.html?era=${a.slug}` }, "套到我的视频"), h("a", { class: "btn", href: `https://atlas.letz.ai/effect/${a.slug}`, target: "_blank", rel: "noreferrer" }, "原页面")),
        more("官方提示词和图例", (box) => official(a, box)));
    },
  };

  /** 自己拆的条目没有样片：有白模就放白模，是版式就画版式，是皮肤就用皮肤画一个看板动作 */
  const ownView = (x) => { const m = MOVE[x.move] || (x.skin && MOVE["bento-light"]); if (m) return kitCanvas(opt.ratio, m.dur + .5, m.trans ? 1.12 : m.dur * .9, (k, t) => { k.cap = false; drawMove(k, skinOf(x.skin || opt.skin), m, Math.min(t, m.dur)); }); return null; };
  // ───── 镜头配方
  const shots = {
    name: "镜头配方", layer: "专业认知", ph: "搜镜头：中文名、英文名、用途，比如 推近、转场、数据",
    intro: `${data.shots.length} 个调好参数的镜头，每个都有配方卡：意图、参数表、容易出错的地方和参考代码。来自 video-shotcraft（Apache-2.0），中文名是本库起的。复制镜头配置发给 AI 就能照着做；带“能直接套”的已经剥成白模，可以换皮肤导出。样片从原项目网站在线播放，滚到眼前自动播，点一下暂停。`,
    items: data.shots,
    rows: [["用在", (s) => s.cat]],
    check: ["只看能直接套皮肤的", (s) => !!s.move],
    selects: [["全部能量", power]],
    hay: (s) => text(s, "id", "card", "zh", "cat", "sum", "use", "energy") + " video-shotcraft 镜头配方",
    group: (s) => s.cat,
    card: (s) => card(s.mine ? ownView(s) : shotVideo(s),
      title(s.zh, s.mine ? "自己拆的" : s.move && "能直接套"),
      code(s.id),
      h("p", {}, s.sum),
      facts(["适合", s.use], ["时长", s.dur]),
      acts(btn("复制镜头配置", () => copy(shotText(s), "镜头配置已复制"), 1), s.move && btn("去套皮肤", () => find("moves", s.move)), s.skin && btn("去看皮肤", () => find("styles", s.skin)), s.mine ? more("做法和容易出错的地方", (box) => box.append(facts(["做法", s.how], ["容易出错", s.pits.join("；")]))) : h("a", { class: "btn", href: s.md, target: "_blank" }, "看配方卡"))),
  };

  // ───── 口播动效
  const talk = {
    name: "口播动效", layer: "专业认知", ph: "搜口播动效：中文名、英文名、用途，比如 数字、引用、关注",
    intro: `${data.talk.length} 个给口播讲解配的动效：字卡、标注、数据、截图、转场、运镜。来自 video-talkcraft，说明是本库自己写的。原项目的配方卡和代码只能非商用，客户片、带货片要用先找作者授权。带“有相近白模”的可以改用本库自己的白模，不受这条限制。样片从原项目网站在线播放，滚到眼前自动播，点一下暂停。`,
    items: data.talk,
    rows: [["用在", (s) => s.cat], ["手上有", (s) => s.input.map((x) => x.replace(/\(.*/, ""))]],
    check: ["只看有相近白模的", (s) => !!s.move],
    selects: [["全部能量", power]],
    hay: (s) => text(s, "id", "zh", "cat", "sum", "use", "input") + " video-talkcraft 口播动效",
    group: (s) => s.cat,
    card: (s) => card(s.mine ? ownView(s) : shotVideo(s, "talk"),
      title(s.zh, s.mine ? "自己拆的" : s.move && "有相近白模"),
      code(s.id),
      h("p", {}, s.sum),
      facts(["适合", s.use], ["要准备", s.input.join("、")], ["时长", s.dur]),
      acts(btn("复制动效配置", () => copy(talkText(s), "动效配置已复制"), 1), s.move && btn("去看白模", () => find("moves", s.move)), s.layout && btn("去看版式", () => find("layouts", s.layout)), s.mine ? more("做法和容易出错的地方", (box) => box.append(facts(["做法", s.how], ["容易出错", s.pits.join("；")]))) : h("a", { class: "btn", href: s.md, target: "_blank" }, "看配方卡"))),
  };

  // ───── 动效手法
  const acts2 = {
    name: "动效手法", layer: "专业认知", ph: "搜动效名、释义、提示词",
    intro: "264 个动效的名字和样子，写提示词、跟 AI 或剪辑沟通时直接用。来自 motion-prompt（Shohei Ohtaki，MIT），动画在本页实时运行，中文用途是补写的。",
    items: data.acts,
    quick: [["运镜", (a) => a.cat === "镜头运动" || a.cat === "角度与构图" || a.cat === "拍摄方式与时间效果"], ["光影", (a) => a.pack === "photo"], ["物理动效", (a) => a.cat === "运动细节" || a.cat === "动效技巧"], ["转场", (a) => a.cat.includes("转场")]],
    selects: [["全部包", (a) => a.pack], ["全部分类", (a) => a.cat]],
    hay: (a) => text(a, "zh", "en", "mean", "ask", "use", "cat", "group", "tags", "pack"),
    group: (a) => a.group,
    card: (a) => card(actCanvas(a),
      title(a.zh, a.group),
      code(`${a.en} · ${a.pack} ${String(a.i + 1).padStart(2, "0")} · ${a.cat}`),
      h("p", {}, a.mean),
      h("div", { class: "ask" }, a.ask),
      acts(btn("复制示例提示词", () => copy(a.ask, "提示词已复制"), 1), btn("复制中文名", () => copy(a.zh, "名字已复制"))),
      more("更多：用途、要点", (box) => box.append(facts(["用途", a.use], ["英文要点", h("span", { lang: "en" }, Array.isArray(a.spec) ? a.spec.join("; ") : typeof a.spec === "object" ? JSON.stringify(a.spec) : a.spec)])))),
  };

  return { styles, atlas, shots, talk, acts: acts2, moves };
}
