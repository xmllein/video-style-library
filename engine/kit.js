// 画布小工具。画面只由时间决定，同一秒永远画出同一帧。
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, p) => a + (b - a) * p, seg = (t, a, b) => clamp((t - a) / (b - a));
export const E = { out: (p) => 1 - (1 - p) ** 3, in: (p) => p ** 3, io: (p) => (p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2), expo: (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)), back: (p) => p <= 0 ? 0 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, spring: (p) => (p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(11 * p)) };
export const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const isCJK = (ch) => /[\u2e80-\uffef]/.test(ch);
/** 库里能插进片单的立体片段（片单里写 data.clip）。只认这几条，别的路径不读 */
export const CLIPS = [["content/clips/turnaround.mp4", "火柴人纸城"], ["content/clips/popup-book.mp4", "蜡笔立体书"], ["content/clips/warehouse.mp4", "实物连锁反应"], ["content/clips/house.mp4", "积木工地"], ["content/clips/cinema.mp4", "积木放映室"], ["content/clips/desk.mp4", "积木书桌"], ["content/clips/painter.mp4", "积木画室"], ["content/clips/robot.mp4", "暗房小机器人"], ["previews/my-one-take.mp4", "一镜到底穿梭"], ["previews/ev-fern-3d-crime-room.mp4", "三维现场"], ["previews/ev-machine-cutaway-3d.mp4", "机械剖视"], ["previews/ev-macbook-3d-showcase.mp4", "笔记本揭幕"]];
const clips = new Map();
/** 库里自己的封面图（previews 下的 jpg）和实景静图（content/stills 下的 jpg），第一次用时才读；picsReady 等手上这些都读完，导出前调一次 */
const pics = new Map();
export function picOf(src) { if (!/^(previews|content\/stills)\/[\w\-\/]+\.jpg$/.test(src)) return null; let p = pics.get(src); if (!p) { const img = new Image(); p = { img, done: new Promise((ok) => { img.onload = img.onerror = ok; }) }; img.src = src; pics.set(src, p); } return p.img.complete && p.img.naturalWidth ? p.img : null; }
export const picsReady = () => Promise.all([...pics.values()].map((p) => p.done));
/** 取一条立体片段的视频节点，第一次用时才开始读 */
export function clipOf(src) { if (!CLIPS.some(([u]) => u === src)) return null; let v = clips.get(src); if (!v) { v = document.createElement("video"); v.muted = v.playsInline = v.loop = true; v.preload = "auto"; v.src = src; clips.set(src, v); } return v; }
/** 这一段走到第 t 秒时，片段该放到哪：从 from 秒起播，放完倒着放回来，接缝不跳 */
export const clipTime = (dur, t, from = 0) => { const d = Math.max(.1, dur - .05), u = Math.max(0, t - from) % (d * 2); return u > d ? d * 2 - u : u; };
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** 让画布能临时换色：k.tint 有值时，写进来的颜色先过一遍它（混搭和指纹用） */
const patch = (c, k) => { if (c.sl) return; c.sl = 1; const P = CanvasRenderingContext2D.prototype; for (const n of ["fillStyle", "strokeStyle", "shadowColor"]) { const d = Object.getOwnPropertyDescriptor(P, n); Object.defineProperty(c, n, { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, k.tint && typeof v === "string" ? k.tint(v) : v); } }); } for (const n of ["createLinearGradient", "createRadialGradient"]) c[n] = function (...a) { const g = P[n].apply(this, a), m = k.tint; if (m) { const f = g.addColorStop; g.addColorStop = (o, s) => f.call(g, o, m(s)); } return g; }; };
/** 一块画布加当前时间。W、H 是设计尺寸（短边 1080），真实像素由 scale 决定 */
export class Kit {
  constructor(canvas, ratio = "16:9", px = 1080) { this.cv = canvas; this.store = new Map(); this.media = {}; this.t = this.raw = 0; this.resize(ratio, px); }
  resize(ratio, px) {
    const [a, b] = ratio.split(":").map(Number); this.W = a >= b ? Math.round(1080 * a / b) : 1080; this.H = a >= b ? 1080 : Math.round(1080 * b / a); this.k = px / 1080; this.ratio = ratio;
    this.cv.width = Math.round(this.W * this.k / 2) * 2; this.cv.height = Math.round(this.H * this.k / 2) * 2; this.c = this.main = this.cv.getContext("2d", { willReadFrequently: false }); this.u = 10.8; this.store.clear(); this.land = this.W > this.H * 1.2; this.port = this.H > this.W * 1.2;
  }
  setTint(map, tag) { this.tint = map; this.tag = tag; if (map) patch(this.c, this); }
  /** 换皮肤时清掉缓存的图层 */
  use(s) { if (this.skin !== s) { this.skin = s; this.store.clear(); } }
  /** 整幅画面调饱和度和亮度 */
  grade(sat = 1, bright = 1) { if (Math.abs(sat - 1) < .005 && Math.abs(bright - 1) < .005) return; const c = this.main; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "copy"; c.filter = `saturate(${sat}) brightness(${bright})`; c.drawImage(this.cv, 0, 0); c.restore(); }
  begin(t) { this.raw = t; this.t = t; this.c = this.main; this.c.setTransform(this.k, 0, 0, this.k, 0, 0); this.c.globalAlpha = 1; this.c.globalCompositeOperation = "source-over"; this.c.filter = "none"; this.c.shadowColor = "transparent"; this.c.clearRect(0, 0, this.W, this.H); }
  /** 只画一次、反复用的整屏图层（纸纹、网格） */
  still(key, fn, w = this.W, h = this.H) { key += this.tag || ""; if (!this.store.has(key)) { const cv = mk(w * this.k, h * this.k), c = cv.getContext("2d"), o = this.c; c.scale(this.k, this.k); if (this.tint) patch(c, this); this.c = c; fn(c, w, h); this.c = o; this.store.set(key, cv); } return this.store.get(key); }
  put(cv, x = 0, y = 0, w = this.W, h = this.H) { this.c.drawImage(cv, x, y, w, h); }
  /** 临时图层：在里面画完再贴回来，f(贴回函数) 可设混合方式 */
  layer(key, fn, put) { let cv = this.store.get("L" + key); if (!cv) this.store.set("L" + key, (cv = mk(this.W * this.k, this.H * this.k))); const c = cv.getContext("2d"), o = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, cv.width, cv.height); c.setTransform(o.getTransform()); if (this.tint) patch(c, this); this.c = c; fn(c); this.c = o; o.save(); o.setTransform(1, 0, 0, 1, 0, 0); put ? put(o, cv) : o.drawImage(cv, 0, 0); o.restore(); }
  g(fn, { x = 0, y = 0, s = 1, sx = s, sy = s, r = 0, a = 1 } = {}) { if (a <= .003 || !sx || !sy) return; const c = this.c; c.save(); c.translate(x, y); c.rotate(r); c.scale(sx, sy); c.globalAlpha *= clamp(a); fn(c); c.restore(); }
  rr(x, y, w, h, r = 0) { const c = this.c; c.beginPath(); c.roundRect(x, y, Math.max(0, w), Math.max(0, h), typeof r === "number" ? Math.max(0, Math.min(r, w / 2, h / 2)) : r); return c; }
  poly(pts, close = true) { const c = this.c; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); return c; }
  /** 折线按进度 p 画出一部分，返回末端点 */
  path(pts, p = 1) { const c = this.c, L = []; let n = 0; for (let i = 1; i < pts.length; i++) n += (L[i] = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); let left = n * clamp(p), e = pts[0]; c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length && left > 0; i++) { const q = Math.min(1, left / (L[i] || 1)); e = [lerp(pts[i - 1][0], pts[i][0], q), lerp(pts[i - 1][1], pts[i][1], q)]; c.lineTo(...e); left -= L[i]; } return e; }
  /** 手画感椭圆的点 */
  loop(cx, cy, rx, ry, seed = 1, turns = 1.12, wob = .05) { const o = []; for (let i = 0; i <= 60; i++) { const a = -2.3 + i / 60 * Math.PI * 2 * turns, r = 1 + Math.sin(a * 2 + seed) * wob + (i / 60 - .5) * wob; o.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]); } return o; }
  grain(alpha = .1, size = 1.6, seed = 0) { const g = this.still("grain" + size, (c) => { const n = 256 * this.k, d = c.createImageData(Math.ceil(n), Math.ceil(n)); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd(i * .37) * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }, 256, 256), c = this.c; c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = "overlay"; const w = 256 * size, ox = -rnd(seed) * w, oy = -rnd(seed + 9) * w; for (let y = oy; y < this.H; y += w) for (let x = ox; x < this.W; x += w) c.drawImage(g, x, y, w + 1, w + 1); c.restore(); }
  dots(x, y, w, h, cell, f, color) { const c = this.c; c.fillStyle = color; c.beginPath(); for (let j = 0, yy = y; yy <= y + h; yy += cell * .5, j++) for (let xx = x + (j % 2) * cell / 2; xx <= x + w; xx += cell) { const r = f((xx - x) / w, (yy - y) / h) * cell * .5; if (r > .3) { c.moveTo(xx + r, yy); c.arc(xx, yy, r, 0, 7); } } c.fill(); }
  img(src, x, y, w, h, fx = .5, fy = .5) { const sw = src.videoWidth || src.displayWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.displayHeight || src.naturalHeight || src.height; if (!sw) return; const s = Math.max(w / sw, h / sh), cw = w / s, ch = h / s; this.c.drawImage(src, (sw - cw) * fx, (sh - ch) * fy, cw, ch, x, y, w, h); }
}
