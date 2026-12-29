// 颜色小工具：解析、对比度、从 4 个颜色推出整套主题
export const rgb = (s) => { s = String(s).trim(); if (s[0] === "#") { let h = s.slice(1); if (h.length < 5) h = [...h].map((c) => c + c).join(""); const n = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16)); return [n[0], n[1], n[2], isNaN(n[3]) ? 1 : n[3] / 255]; } const m = s.match(/[\d.]+/g)?.map(Number); return m ? [m[0], m[1], m[2], m[3] ?? 1] : [0, 0, 0, 1]; };
const two = (v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0").toUpperCase();
export const css = ([r, g, b, a = 1]) => (a >= .995 ? "#" + two(r) + two(g) + two(b) : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`);
export const mixc = (a, b, p) => { const A = rgb(a), B = rgb(b); return css([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * p)); };
export const over = (c, base) => { const C = rgb(c); return C[3] >= 1 ? css(C) : mixc(base, css(C.slice(0, 3)), C[3]); };
export const lum = (c) => { const [r, g, b] = rgb(c).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
export const dist = (a, b) => { const A = rgb(a), B = rgb(b); return Math.hypot(...[0, 1, 2].map((i) => A[i] - B[i])); };
export const sat = (c) => { const v = rgb(c).slice(0, 3); return (Math.max(...v) - Math.min(...v)) / 255; };
export const isDark = (c) => lum(c) < .2;
/** 在底色 bg 上能看清的颜色：先用给的几个，都不够清楚就用黑或白 */
export const on = (bg, ...want) => want.find((c) => c && contrast(c, bg) >= 4.5) || [...want.filter(Boolean), "#FFFFFF", "#111111"].sort((a, b) => contrast(b, bg) - contrast(a, bg))[0];
/** 从样片主色里分出 底、字、主、辅 */
export const fromPalette = (L) => { const bg = L[0], ink = on(bg, ...[...L.slice(1)].sort((a, b) => contrast(b, bg) - contrast(a, bg))), rest = L.slice(1).filter((c) => c !== ink).sort((a, b) => sat(b) - sat(a)), accent = rest[0] || mixc(ink, bg, .3); return { bg, ink, accent, accent2: rest[1] || mixc(ink, bg, .25) }; };
