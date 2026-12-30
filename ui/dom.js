// 图鉴页和做片页共用的小工具：造节点、提示、复制、按钮、选择片、下拉、筛选行
export const $ = (s, root = document) => root.querySelector(s);

/** 造一个节点。on 开头的属性当事件，style 当内联样式；值是 null 或 false 的属性跳过，true 写成空属性 */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

let toastTimer;
export function toast(text, ms = 2000) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), ms);
}

/** 弹一个确认框：点确定给 true；点取消、按 Esc 给 false */
export function confirmBox(title, text, ok = "确定") {
  return new Promise((done) => {
    const d = h("dialog", { class: "ask" }, h("b", {}, title), h("p", {}, text),
      h("div", { class: "acts" }, h("button", { class: "btn", autofocus: true, onclick: () => d.close("no") }, "取消"), h("button", { class: "btn main", onclick: () => d.close("yes") }, ok)));
    d.addEventListener("close", () => { d.remove(); done(d.returnValue === "yes"); });
    document.body.append(d);
    d.showModal();
  });
}

/** 复制到剪贴板。window.lastCopy 留给检查脚本读 */
export async function copy(text, done = "已复制") {
  window.lastCopy = text;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = h("textarea", { style: "position:fixed;opacity:0" });
    box.value = text;
    document.body.append(box);
    box.select();
    document.execCommand("copy");
    box.remove();
  }
  toast(done);
}

export const btn = (label, onclick, main) => h("button", { class: "btn" + (main ? " main" : ""), onclick }, label);

/** 选择片：按下的那个是深色。n 是右边的小数字 */
export const chip = (label, on, onclick, n) => h("button", { class: "chip", "aria-pressed": String(!!on), onclick }, label, n != null && h("i", {}, String(n)));

/** 筛选区的一行：左边是名字，右边是一排控件 */
export const row = (label, ...kids) => h("div", { class: "row" }, h("b", {}, label), h("div", { class: "opts" }, kids));

/**
 * 下拉。options 的每一项是 [值, 文字]，或 { group: 组名, options: [[值, 文字], …] }。
 * 全站的下拉都从这里造，样子在 ui/base.css 的 select 一节。
 */
export function select({ label, value = "", options, onchange, ...attrs }) {
  const opt = ([v, text]) => h("option", { value: v }, text);
  const el = h("select", { "aria-label": label, ...attrs, onchange: (e) => onchange(e.target.value, e.target) },
    options.map((o) => (Array.isArray(o) ? opt(o) : h("optgroup", { label: o.group }, o.options.map(opt)))));
  el.value = value;
  return el;
}

/** 打勾的开关，文字跟在后面 */
export const check = (label, on, onchange) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: !!on, onchange: (e) => onchange(e.target.checked) }), label);

/** 读一张图，读不出来给 null */
export const loadImage = (url) => new Promise((done) => {
  if (!url) return done(null);
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = url;
});

/** 从样片海报取 5 个主色 */
export async function palette(src) {
  const i = await loadImage(src);
  if (!i) return [];
  const c = Object.assign(document.createElement("canvas"), { width: 48, height: 27 }).getContext("2d");
  c.drawImage(i, 0, 0, 48, 27);
  const d = c.getImageData(0, 0, 48, 27).data, buckets = {};
  for (let j = 0; j < d.length; j += 4) {
    const b = (buckets[[d[j] >> 5, d[j + 1] >> 5, d[j + 2] >> 5].join()] ||= [0, 0, 0, 0]);
    b[0] += d[j]; b[1] += d[j + 1]; b[2] += d[j + 2]; b[3]++;
  }
  const byUse = Object.values(buckets).sort((a, b) => b[3] - a[3]).map((v) => v.slice(0, 3).map((x) => Math.round(x / v[3]))), out = [];
  for (const v of byUse) {
    if (!out.every((w) => Math.hypot(...w.map((x, j) => x - v[j])) > 60)) continue;
    out.push(v);
    if (out.length === 5) break;
  }
  return out.map((v) => "#" + v.map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase());
}

/** 让浏览器下载一个文件 */
export function download(blob, name) {
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
