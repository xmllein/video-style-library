// 封面：一张底图上压角标、两三行大字和一行小字。做片页的“封面”一栏用它画预览和下载的 PNG。
/** 片单里能写的底图路径：只认 content/ 下的图片 */
export const COVER_PIC = /^content\/[\w\-\/]+\.(jpg|jpeg|png|webp)$/;
const font = (z) => `700 ${z}px "SL Sans","PingFang SC","Noto Sans CJK SC",sans-serif`;
/** 一行字按星号拆开，夹在两个星号中间的是重点色 */
const parts = (s) => s.split("*").map((t, i) => [t, i % 2 === 1]).filter(([t]) => t);
/**
 * 把封面画到 c 上。cv 是片单里的 cover：title 大字（换行分行，*重点* 上色）、sub 小字、tag 角标、focus 底图横向取景（0 靠左，1 靠右，默认 .5）。
 * bg 是底图（图片或画布），没有就留深色底；accent 是重点色。
 */
export function drawCover(c, W, H, cv = {}, bg, accent = "#F2B544") {
  c.save(); c.fillStyle = "#0E0D0B"; c.fillRect(0, 0, W, H);
  if (bg) { const w = bg.naturalWidth || bg.width, g = bg.naturalHeight || bg.height, k = Math.max(W / w, H / g); c.drawImage(bg, (W - w * k) * Math.max(0, Math.min(1, cv.focus ?? .5)), (H - g * k) / 2, w * k, g * k); }
  const port = H > W, m = Math.min(W, H) / 100, L = String(cv.title || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  // 字压在哪边，哪边就暗一点：横版暗左边，竖版暗下边
  const g = port ? c.createLinearGradient(0, H * .3, 0, H) : c.createLinearGradient(0, 0, W * .78, 0);
  g.addColorStop(port ? 1 : 0, "rgba(0,0,0,.82)"); g.addColorStop(port ? 0 : 1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const maxW = W * (port ? .88 : .52), x0 = W * (port ? .06 : .05);
  let z = port ? W * .15 : H * .2; c.font = font(z);
  const widest = Math.max(1, ...L.map((l) => c.measureText(l.replace(/\*/g, "")).width)); if (widest > maxW) z *= maxW / widest;
  const lh = z * 1.24, sz = Math.max(m * 4.4, z * .3), tz = m * 4.8, block = L.length * lh + (cv.sub ? sz * 2.2 : 0);
  const y = port ? H * .9 - block : (H - block) / 2 + (cv.tag ? tz * 1.4 : 0);
  c.textBaseline = "middle"; c.textAlign = "left"; c.lineJoin = "round";
  if (cv.tag) { c.font = font(tz); const w = c.measureText(cv.tag).width + tz * 1.6, ty = y - tz * 2.9; c.beginPath(); c.roundRect(x0, ty, w, tz * 2.1, tz * .5); c.fillStyle = accent; c.fill(); c.fillStyle = "#17140F"; c.fillText(cv.tag, x0 + tz * .8, ty + tz * 1.1); }
  L.forEach((l, i) => { c.font = font(z); let x = x0; const cy = y + lh * (i + .5); parts(l).forEach(([t, hot]) => { c.lineWidth = z * .16; c.strokeStyle = "rgba(0,0,0,.88)"; c.strokeText(t, x, cy); c.fillStyle = hot ? accent : "#FFFFFF"; c.fillText(t, x, cy); x += c.measureText(t).width; }); });
  if (cv.sub) { c.font = font(sz); const cy = y + L.length * lh + sz * 1.3; c.lineWidth = sz * .2; c.strokeStyle = "rgba(0,0,0,.8)"; c.strokeText(cv.sub, x0, cy); c.fillStyle = "rgba(255,255,255,.92)"; c.fillText(cv.sub, x0, cy); }
  c.restore();
}
