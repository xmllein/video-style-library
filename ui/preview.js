// 卡片上的预览：只画、只播看得见的。画布由一个共用的时钟驱动，没有画布在屏幕里时时钟自己停
import { h } from "./dom.js";
import { Kit } from "../engine/kit.js";

/** 画布里要用的图（头像、街景、形象），图鉴页启动时填进来 */
export const media = {};
export const preview = { paused: matchMedia("(prefers-reduced-motion:reduce)").matches };

const videos = new Set(), canvases = new Set();
let clock = 5.4, last = 0, running = false;

const io = new IntersectionObserver((entries) => {
  for (const { target: el, isIntersecting } of entries) {
    if (el.tagName === "VIDEO") (isIntersecting ? enterVideo : leaveVideo)(el);
    else if (isIntersecting) { canvases.add(el); repaint(el); }
    else canvases.delete(el);
  }
}, { rootMargin: "80px" });

function enterVideo(v) {
  videos.add(v);
  if (v.dataset.thumb && !v.poster) v.poster = v.dataset.thumb;
  if (!v.src) v.src = v.dataset.src;
  if (!preview.paused) v.play().catch(() => {});
}
function leaveVideo(v) {
  videos.delete(v);
  v.pause();
  // 在线样片滚走时还没缓冲好，就放掉连接，免得几十条一起下载
  if (v.hasAttribute("data-far") && v.readyState < 3) { v.removeAttribute("src"); v.load(); }
}

/** 约每秒 30 格。暂停时只补画刚进屏幕的那几张，画完就停 */
function tick(now) {
  if (document.hidden || !canvases.size) return (running = false);
  const dt = (now - last) / 1000;
  if (dt > .03) {
    last = now;
    if (!preview.paused) clock += Math.min(dt, .1);
    let waiting = false;
    for (const cv of canvases) {
      if (!cv.paint || (preview.paused && !cv.once)) continue;
      cv.once = false;
      try { cv.paint(preview.paused ? cv.still ?? 2 : clock); } catch (e) { cv.paint = null; console.error(e); }
      waiting ||= cv.once;
    }
    if (preview.paused && !waiting) return (running = false);
  }
  requestAnimationFrame(tick);
}
function wake() {
  if (running || document.hidden) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(tick);
}
/** 让一张画布重画一次（暂停时也画） */
function repaint(cv) { cv.once = true; wake(); }
document.addEventListener("visibilitychange", wake);

export const watch = (el) => { io.observe(el); return el; };

/** 换一批卡片之前调用：不再盯旧的 */
export function resetPreviews() { io.disconnect(); videos.clear(); canvases.clear(); }

export function setPaused(v) {
  preview.paused = v;
  for (const el of videos) v ? el.pause() : el.play().catch(() => {});
  wake();
}

/** 本地样片：滚到眼前才加载 */
export const video = (src, poster) => watch(h("video", { class: "media", muted: true, loop: true, playsinline: true, preload: "none", poster, "data-src": src, onloadstart: (e) => (e.target.muted = true) }));

/** 用引擎实时画的画布。paint(kit, 秒)；still 是暂停时停在第几秒 */
export function kitCanvas(ratio, length, still, paint, px) {
  const cv = h("canvas", { class: "media", style: `aspect-ratio:${ratio.replace(":", "/")}` });
  let kit;
  cv.still = still;
  cv.paint = (t) => {
    if (!kit) { kit = new Kit(cv, ratio, px || (ratio === "9:16" ? 460 : 300)); kit.media = media; }
    paint(kit, t % length);
  };
  return watch(cv);
}

// ───── motion-prompt 的动效格子：一个包一份脚本，用到才加载
const packs = {};
const loadPack = (name) => (packs[name] ||= new Promise((done, fail) => {
  document.head.append(h("script", { src: `vendor/motion-prompt/packs/${name}/pack.js`, onload: () => done(MotionPrompt.packs[name]), onerror: fail }));
}));
export function actCanvas(a) {
  const cv = h("canvas", { class: "media", style: a.pack === "ui" ? "aspect-ratio:542/191" : "aspect-ratio:539/208" });
  let pack;
  cv.still = 2.4;
  cv.paint = (t) => {
    if (!pack) {
      pack = {};
      loadPack(a.pack).then((p) => { cv.width = p.width; cv.height = p.height; pack = p; repaint(cv); });
      return;
    }
    if (!pack.cells) return;
    const c = cv.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, cv.width, cv.height);
    c.save();
    pack.cells[a.i](c, pack.width, pack.height, t % pack.cycle);
    c.restore();
  };
  return watch(cv);
}

/** 镜头样片：滚到眼前自动播，点一下暂停。样片在原项目网站上，本地有就用本地的 */
export function shotVideo(s, dir = "shot") {
  const v = h("video", { class: "media", muted: true, loop: true, playsinline: true, preload: "none", poster: s.poster ? `previews/${dir}/${s.id}.jpg` : null, "data-src": s.local ? `previews/${dir}/${s.id}.mp4` : s.url, "data-far": !s.local, "data-thumb": s.poster ? null : s.thumb });
  v.muted = true;
  const tip = h("span", { class: "tip" }, preview.paused ? "点一下播放" : "加载中…");
  const say = (text) => { tip.textContent = text; tip.hidden = false; };
  v.onplaying = () => (tip.hidden = true);
  v.onpause = () => say("点一下播放");
  v.onerror = () => v.getAttribute("src") && say("没播出来，可能没联网");
  watch(v);
  return h("button", { class: "shot", "aria-label": `播放或暂停 ${s.zh}`, onclick: () => { if (!v.src) v.src = v.dataset.src; v.paused ? v.play().catch(() => {}) : v.pause(); } }, v, tip);
}
