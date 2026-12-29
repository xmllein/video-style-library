// node tools/serve.mjs → http://localhost:5173/ 。只监听 127.0.0.1
// 页面可以存三样东西：data/me.json（我的指纹）、data/my-skins.json（收下的混搭）、films/*.json（片单）。别的文件一律不能写。
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { build } from "./catalog.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), port = +(process.env.PORT || 5173), LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const T = { ".json": "application/json", ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".md": "text/plain; charset=utf-8", ".otf": "font/otf", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".wav": "audio/wav", ".aac": "audio/aac", ".mp4": "video/mp4", ".webm": "video/webm" };
const films = () => fs.readdirSync(path.join(root, "films")).filter((f) => f.endsWith(".json")).map((f) => ({ file: "films/" + f, name: f.slice(0, -5), time: fs.statSync(path.join(root, "films", f)).mtimeMs })).sort((a, b) => b.time - a.time);
const reply = (r, code, o) => { r.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); r.end(JSON.stringify(o)); };
function save(q, r, name, over) {
  // 只收本页面自己发来的请求，挡住别的网站借浏览器往这里写
  if (!LOCAL.test(q.headers.host || "") || q.headers.origin !== `http://${q.headers.host}` || !/^application\/json/.test(q.headers["content-type"] || "")) return reply(r, 403, { error: "只接受本页面的保存" });
  const film = /^films\/([^\/\\.\x00-\x1f][^\/\\\x00-\x1f]{0,60})\.json$/.exec(name); if (!film && !["data/me.json", "data/my-skins.json"].includes(name)) return reply(r, 400, { error: "这个文件不能写" });
  const parts = []; let n = 0; q.on("data", (d) => { if ((n += d.length) > 3e6) { reply(r, 413, { error: "文件太大" }); q.destroy(); } else parts.push(d); }); q.on("end", () => { if (r.writableEnded) return; let body; try { body = JSON.stringify(JSON.parse(Buffer.concat(parts).toString()), null, 2) + "\n"; } catch { return reply(r, 400, { error: "不是 JSON" }); }
    let f = path.join(root, name); if (film && !over) for (let i = 2; fs.existsSync(f) && fs.readFileSync(f, "utf8") !== body; i++) f = path.join(root, "films", `${film[1]}-${i}.json`); fs.writeFileSync(f, body); build().catch((e) => console.error("目录没更新：" + e.message)); reply(r, 200, { file: path.relative(root, f) }); });
}
http.createServer((q, r) => {
  const u = new URL(q.url, "http://x"); if (q.method === "POST" && u.pathname === "/api/save") return save(q, r, u.searchParams.get("name") || "", u.searchParams.has("over")); if (u.pathname === "/api/films") return reply(r, 200, films()); if (!["GET", "HEAD"].includes(q.method)) return reply(r, 405, { error: "不支持" });
  let f; try { f = path.join(root, decodeURIComponent(u.pathname)); } catch { f = ""; } if (f === root + "/" || f === root) f = path.join(root, "index.html"); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end("not found"); }
  const n = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ""), h = { "content-type": T[path.extname(f)] || "application/octet-stream", "accept-ranges": "bytes", "cache-control": "no-cache" }; if (m) { const a = +m[1], z = Math.min(n - 1, m[2] ? +m[2] : n - 1); if (a > z) { r.writeHead(416, { "content-range": `bytes */${n}` }); return r.end(); } r.writeHead(206, { ...h, "content-range": `bytes ${a}-${z}/${n}`, "content-length": z - a + 1 }); return fs.createReadStream(f, { start: a, end: z }).pipe(r); } r.writeHead(200, { ...h, "content-length": n }); if (q.method === "HEAD") return r.end(); fs.createReadStream(f).pipe(r);
}).on("error", async (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  const page = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(3000) }).then((r) => r.text()).catch(() => "");
  if (page.includes("<title>视频工作库</title>")) return console.log(`视频工作库已经开着，不用再启动，直接打开 http://localhost:${port}/`);
  console.error(`端口 ${port} 被别的程序占着，可能是另一个片子的预览。先停掉它再启动，或者换个端口：PORT=5174 node ${process.argv[1]}`); process.exitCode = 1;
}).listen(port, "127.0.0.1", () => { console.log(`http://localhost:${port}/`); build().catch((e) => console.error("目录没更新：" + e.message)); });
