// 我的指纹：每条片都带的那几样东西。配色在 mix.js 的 skinOf 里换，这里画栏目名、章节进度、计时、形象，并调整幅画面的浓淡。
import { clamp, E, seg } from "./kit.js";
export const ME = { on: false, colors: { on: false, bg: "#0B0B0D", ink: "#F5EFE2", accent: "#FFB020", accent2: "#2FB8A6" }, brand: "", bar: true, timer: false, mascot: "", mascotAt: "右下", mascotSize: 150, sat: 1, bright: 1 };
export const fitMe = (m) => ({ ...ME, ...m, colors: { ...ME.colors, ...m?.colors } });
export const meColors = (m) => (m?.on && m.colors?.on ? { bg: m.colors.bg, ink: m.colors.ink, accent: m.colors.accent, accent2: m.colors.accent2 } : null);
const TOP = (m) => m?.on && (m.brand || m.bar || m.timer);
/** 顶栏占的高度，动作和版式会让开 */
export const headRoom = (k, m) => (TOP(m) ? (k.port ? 0 : 56) : 0);
/** 章节：每段片单的 part 相同就算一章；没写 part 就按段数分 */
export const parts = (f, len) => { const o = []; let a = 0; f.scenes.forEach((s, i) => { const d = s.dur || len(s), n = s.part || ""; const l = o[o.length - 1]; if (l && (n ? l.name === n : false)) l.b += d; else o.push({ name: n, a, b: a + d }); a += d; }); return o; };
export function drawMe(k, s, m, list, t, total) {
  if (!m?.on) return; const c = k.c, x0 = k.port ? 70 : 60, w = k.W - x0 * 2, y = k.port ? 118 : 44, z = k.port ? 38 : 27, img = k.media.mascot;
  c.save(); c.globalAlpha = 1; let L = x0, R = x0 + w; const label = (str, x, align, tone, a = 1) => k.g(() => s.text(k, str, 0, 0, z, { align, tone, flat: 1 }), { x, y, a });
  if (TOP(m)) {
    if (m.brand) { label(m.brand, L, "left", "ink"); L += s.tw(k, m.brand, z) + 34; } if (m.timer) { const f = (v) => `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(Math.floor(v % 60)).padStart(2, "0")}`; label(f(t), R, "right", "ink", .75); R -= z * 3.4; }
    if (m.bar && list.length) { const g = 10, W = R - L - g * (list.length - 1), sum = list.reduce((a, p) => a + (p.b - p.a), 0); let x = L; list.forEach((p) => { const pw = W * (p.b - p.a) / sum, q = clamp((t - p.a) / (p.b - p.a)), h = 7, named = p.name && !k.port, Y = y + (named ? 14 : 0); c.save(); c.globalAlpha = .35; c.fillStyle = s.col("dim"); k.rr(x, Y - h / 2, pw, h, s.T.r ? h / 2 : 0); c.fill(); c.restore(); if (q > 0) { c.fillStyle = s.col(s.T.alert ? "alert" : "accent"); k.rr(x, Y - h / 2, Math.max(h, pw * q), h, s.T.r ? h / 2 : 0); c.fill(); } if (named) k.g(() => s.text(k, p.name, 0, 0, s.fit(k, p.name, 24, pw), { tone: "ink", flat: 1, align: "left" }), { x, y: Y - 22, a: q > 0 && q < 1 ? 1 : .5 }); x += pw + g; }); if (k.port) { const p = list.find((p) => t >= p.a && t < p.b); if (p?.name) k.g(() => s.text(k, p.name, 0, 0, 36, { tone: "ink", flat: 1, align: "left" }), { x: L, y: y + 42, a: .9 }); } }
  }
  if (img) { const h = m.mascotSize || 150, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, W = h * iw / ih, right = m.mascotAt.includes("右"), top = m.mascotAt.includes("上"), X = right ? k.W - (k.port ? 40 : 36) - W : k.port ? 40 : 36, Y = top ? (k.port ? 190 : 84) : k.H - (k.port ? 190 : 34) - h, p = E.back(seg(t, .2, .8)); k.g(() => c.drawImage(img, -W / 2, -h, W, h), { x: X + W / 2, y: Y + h + Math.sin(t * 2.4) * 5, r: Math.sin(t * 1.7) * .03, s: p }); }
  c.restore(); k.grade(m.sat, m.bright);
}
