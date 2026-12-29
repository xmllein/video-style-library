// 混搭：把已有皮肤拆成三层再重新组合，不用另写皮肤。
//   mix:底和字+卡片和线+配色      例 mix:clay+swiss+terminal；配色也可以写 4 个颜色 mix:clay+clay+0B0B0D-F5EFE2-FFB020-2FB8A6（底-字-主-辅）
// 糖果皮肤的按钮有五种固定颜色，混搭时改用普通按钮。皮肤里很多颜色写死在绘制代码中，所以在画布上拦截颜色，按“离哪个主题色最近”换成新配色。
import { SKINS, Skin } from "./skins.js";
import { rgb, css, mixc, over, contrast, dist, isDark, on, sat } from "./color.js";
const CARD = ["panel", "frame", "bar", "chip", "ring", "clipShape", "line", "mark", "dot", "win"], BASE = ["bg", "over", "wipe", "text", "ink", "person", "figure", "screen", "caption", "tint"], TOKENS = ["bg", "paper", "ink", "accent", "accent2", "dark", "dim", "alert", "hi", "figure"], KEEP = ["r", "chipR", "bar", "pad", "foot", "lw"];
export const PART_NAMES = { base: "底和字", card: "卡片和线", color: "配色" };
const LIGHT = new Set(["riso"]); // 油墨叠印只能印在浅色纸上
const own = (o, n) => { for (let p = Object.getPrototypeOf(o); p && p !== Skin.prototype; p = Object.getPrototypeOf(p)) if (Object.hasOwn(p, n)) return true; return false; };

/** 一套皮肤的基本配色 */
export const paletteOf = (T) => ({ bg: over(T.bg, "#FFFFFF"), ink: over(T.ink, T.bg), accent: over(T.accent, T.bg), accent2: over(T.accent2, T.bg), paper: over(T.paper, T.bg) });
/** 用新配色 P 推出皮肤 T 的整套颜色，并保证字看得清 */
export function theme(T, P, light) {
  let { bg, ink, accent, accent2, paper } = P; if (light && isDark(bg)) { [bg, ink] = [isDark(ink) ? "#F6F1E6" : mixc(ink, "#FFFFFF", .8), bg]; paper = null; } if (contrast(bg, ink) < 4.5) ink = on(bg, ink); const dk = isDark(bg), a = rgb(T.paper)[3], cut = Math.abs(rgb(over(T.paper, T.bg))[1] - rgb(T.bg)[1]) > 120;
  if (contrast(accent, bg) < 1.6 && sat(accent) > .25) accent = mixc(accent, ink, .4); if (contrast(accent, bg) < 1.35) accent = accent2 && contrast(accent2, bg) >= 1.35 ? accent2 : mixc(ink, bg, .2); if (!accent2 || contrast(accent2, bg) < 1.15 && dist(accent2, bg) < 40) accent2 = mixc(ink, bg, .18);
  if (!paper) paper = cut ? mixc(ink, bg, .1) : dk ? mixc(bg, ink, .09) : mixc(bg, "#FFFFFF", .6); const solid = paper; if (a < 1 && isDark(paper) === dk) paper = css([...rgb(paper).slice(0, 3), a]);
  const dark = dk ? mixc(bg, "#000000", .45) : isDark(ink) ? ink : mixc(ink, "#000000", .6), hiA = rgb(T.hi || T.accent)[3], alert = contrast(accent, bg) >= 2 ? accent : contrast(accent2, bg) >= 2 ? accent2 : ink;
  const C = { bg, ink, paper, onPaper: on(solid, ink, bg), accent, onAccent: on(accent, bg, ink), accent2, onAccent2: on(accent2, bg, ink), dark, onDark: on(dark, dk ? ink : bg), dim: mixc(bg, ink, .42), figure: dist(T.figure || T.dim, T.accent) < 40 ? accent : mixc(ink, bg, .25), hi: hiA < 1 ? css([...rgb(accent).slice(0, 3), Math.max(.28, hiA)]) : contrast(accent, ink) >= 3 ? accent : mixc(accent, bg, .55), alert, good: alert, mock: accent, mockDark: dk ? 1 : 0 };
  return C;
}
/** 旧颜色 → 新颜色。末尾加空格表示已经换过，不再换第二次 */
function mapper(T, C, calm) {
  const memo = new Map(), tk = TOKENS.filter((n) => T[n]).map((n) => [over(T[n], T.bg), over(C[n], C.bg)]), flip = isDark(T.bg) && !isDark(C.bg);
  return (s) => { if (typeof s !== "string" || s.endsWith(" ") || s === "transparent") return s; let v = memo.get(s); if (v) return v; const c = rgb(s), o = css(c.slice(0, 3)), white = Math.min(...c.slice(0, 3)) > 235, black = Math.max(...c.slice(0, 3)) < 25;
    if (c[3] < .9 && (white || black)) v = flip ? css(white ? [...rgb(C.ink).slice(0, 3), c[3]] : [0, 0, 0, c[3] * .4]) : s; else { const [a, b] = tk.reduce((m, x) => (dist(x[0], o) < dist(m[0], o) ? x : m)), A = rgb(a), B = rgb(b); const d = (c[0] + c[1] + c[2] - A[0] - A[1] - A[2]) / 3 * .5; v = css([...[0, 1, 2].map((i) => B[i] + d + (c[i] - A[i]) * .08), c[3]]); if (calm && c[3] > .5 && contrast(v, C.ink) < 3.2) v = css([...rgb(mixc(css(rgb(v).slice(0, 3)), C.bg, .72)).slice(0, 3), c[3]]); } if (memo.size > 600) memo.clear(); memo.set(s, (v += " ")); return v; };
}
const layer = (T, P, id, light) => { const C = theme(T, P, light); return { C, map: mapper(T, C), calm: mapper(T, C, 1), id }; };
const run = (k, L, fn, m = L.map) => { const o = k.tint, g = k.tag; k.setTint(m, L.id); try { return fn(); } finally { k.setTint(o, g); } };
function make(id, A, B, P, name) {
  const light = LIGHT.has(A.T.slug), LA = layer(A.T, P, id + "a", light), LB = layer(B.T, { ...P, bg: LA.C.bg, ink: LA.C.ink, paper: light && isDark(P.bg) ? null : P.paper }, id + "b"), s = Object.create(A), wrap = (src, L, n) => function (k, ...a) { const o = a[a.length - 1]; if (k.tint && o && typeof o === "object" && !Array.isArray(o) && /^(#|rgb)/.test(o.tone || "")) a[a.length - 1] = { ...o, tone: k.tint(o.tone) }; return run(k, L, () => src[n].apply(this, [k, ...a]), n === "screen" ? null : n === "bg" ? L.calm : L.map); };
  for (const p of [A, B]) for (let q = Object.getPrototypeOf(p); q !== Skin.prototype; q = Object.getPrototypeOf(q)) for (const n of Object.getOwnPropertyNames(q)) if (n !== "constructor" && !CARD.includes(n) && !BASE.includes(n) && !(n in s && p === B)) s[n] = p[n];
  for (const n of BASE) if (A[n]) s[n] = wrap(A, LA, n); for (const n of CARD) s[n] = B[n] ? wrap(B, LB, n) : undefined;
  if (B.T.slug === "clay") s.chip = wrap(Skin.prototype, LB, "chip"); if (A.T.slug === "terminal" && !isDark(LA.C.bg)) s.tint = undefined; const T = { ...A.T }; for (const n of KEEP) { delete T[n]; if (B.T[n] !== undefined) T[n] = B.T[n]; } for (const [n, v] of Object.entries(LA.C)) T[n] = typeof v === "string" ? v + " " : v; for (const n of ["paper", "onPaper"]) T[n] = LB.C[n] + " "; s.T = { ...T, noShade: isDark(LA.C.bg) ? 0 : 1, slug: id, name, mix: id }; return s;
}
const memo = new Map();
export const isMix = (id) => typeof id === "string" && id.startsWith("mix:");
export const parse = (id) => { const [a, b, c] = id.slice(4).split("+"); return { a, b: b || a, c: c || a }; };
export const mixId = (a, b, c) => `mix:${a}+${b}+${typeof c === "string" ? c : [c.bg, c.ink, c.accent, c.accent2].map((x) => over(x, c.bg).slice(1)).join("-")}`;
export const colorsOf = (c) => { if (SKINS[c]) return paletteOf(SKINS[c].T); const h = c.split("-").map((x) => "#" + x); return { bg: h[0], ink: h[1], accent: h[2], accent2: h[3] }; };
export const valid = (id) => { if (SKINS[id]) return true; if (!isMix(id)) return false; const { a, b, c } = parse(id); return !!(SKINS[a] && SKINS[b] && (SKINS[c] || /^([0-9a-f]{6}-){3}[0-9a-f]{6}$/i.test(c))); };
export const mixName = (id) => { const { a, b, c } = parse(id), n = (x) => SKINS[x]?.T.name || "自选配色"; return [`${n(a)}的底和字`, b !== a && `${n(b)}的卡片`, c !== a && `${SKINS[c] ? n(c) + "的配色" : n(c)}`].filter(Boolean).join(" + "); };
/** 按编号取皮肤；colors 是指纹里的配色，盖在最上面 */
export function skinOf(id, colors) {
  if (!valid(id)) id = "aurora"; const over = colors && id !== "gray" ? Object.fromEntries(Object.entries(colors).filter(([, v]) => v)) : null, has = over && Object.keys(over).length; if (!isMix(id) && !has) return SKINS[id];
  const key = id + (has ? JSON.stringify(over) : ""); if (memo.has(key)) return memo.get(key); const { a, b, c } = isMix(id) ? parse(id) : { a: id, b: id, c: id }, P = { ...colorsOf(c) }; if (has) { if (over.bg) { delete P.paper; if (!over.ink) P.ink = on(over.bg, P.ink); } Object.assign(P, over); }
  const s = make(key, SKINS[a], SKINS[b], P, isMix(id) ? mixName(id) : SKINS[id].T.name); s.T.id = id; if (memo.size > 200) memo.clear(); memo.set(key, s); return s;
}
/** 从选中的几套风格里两两组合。styles：[{id, name, colors?}]，没有 id 的只能当配色来源 */
export function combos(styles) { const o = []; for (const a of styles) for (const b of styles) { if (a === b || !a.id) continue; o.push({ kind: "换配色", a, b, id: mixId(a.id, a.id, b.id || b.colors), note: `${a.name}的画法，${b.name}的颜色` }); if (b.id) o.push({ kind: "换卡片", a, b, id: mixId(a.id, b.id, a.id), note: `${a.name}的底和字，${b.name}的卡片和线条` }); } const n = (x) => (x.kind === "换配色" ? 0 : 1); return o.sort((x, y) => n(x) - n(y)); }
