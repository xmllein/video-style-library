// node tools/serve.mjs → http://localhost:5173/ 。只监听 127.0.0.1
// 页面可以存三样东西：data/me.json（我的指纹）、data/my-skins.json（收下的混搭）、films/*.json（片单）。别的文件一律不能写。
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { build } from "./catalog.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), port = +(process.env.PORT || 5173);
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const TYPES = { ".json": "application/json", ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".md": "text/plain; charset=utf-8", ".otf": "font/otf", ".ttf": "font/ttf", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".wav": "audio/wav", ".aac": "audio/aac", ".mp4": "video/mp4", ".webm": "video/webm" };
/** 文字类的文件压缩了再发，远程打开快很多 */
const TEXT = new Set([".json", ".html", ".js", ".mjs", ".css", ".md", ".svg"]);

const reply = (res, code, data) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(data)); };
const rebuild = () => build().catch((e) => console.error("目录没更新：" + e.message));
const films = () => fs.readdirSync(path.join(root, "films")).filter((f) => f.endsWith(".json"))
  .map((f) => ({ file: "films/" + f, name: f.slice(0, -5), time: fs.statSync(path.join(root, "films", f)).mtimeMs })).sort((a, b) => b.time - a.time);

function save(req, res, name, over) {
  // 只收本页面自己发来的请求，挡住别的网站借浏览器往这里写
  if (!LOCAL.test(req.headers.host || "") || req.headers.origin !== `http://${req.headers.host}` || !/^application\/json/.test(req.headers["content-type"] || "")) return reply(res, 403, { error: "只接受本页面的保存" });
  const film = /^films\/([^\/\\.\x00-\x1f][^\/\\\x00-\x1f]{0,60})\.json$/.exec(name);
  if (!film && !["data/me.json", "data/my-skins.json"].includes(name)) return reply(res, 400, { error: "这个文件不能写" });
  const parts = [];
  let size = 0;
  req.on("data", (d) => { if ((size += d.length) > 3e6) { reply(res, 413, { error: "文件太大" }); req.destroy(); } else parts.push(d); });
  req.on("end", () => {
    if (res.writableEnded) return;
    let body;
    try { body = JSON.stringify(JSON.parse(Buffer.concat(parts).toString()), null, 2) + "\n"; } catch { return reply(res, 400, { error: "不是 JSON" }); }
    // 片单不覆盖别的片单：同名而内容不同，就在名字后面加序号
    let file = path.join(root, name);
    if (film && !over) for (let i = 2; fs.existsSync(file) && fs.readFileSync(file, "utf8") !== body; i++) file = path.join(root, "films", `${film[1]}-${i}.json`);
    fs.writeFileSync(file, body);
    rebuild();
    reply(res, 200, { file: path.relative(root, file) });
  });
}

/** 压缩过的文字文件留在内存里，文件改了（标记变了）才重压 */
const zipped = new Map();
function gzip(file, tag) {
  const hit = zipped.get(file);
  if (hit?.tag === tag) return hit.body;
  const body = zlib.gzipSync(fs.readFileSync(file));
  zipped.set(file, { tag, body });
  return body;
}

function sendFile(req, res, file) {
  const stat = fs.statSync(file), size = stat.size, ext = path.extname(file), tag = `"${size.toString(36)}-${Math.round(stat.mtimeMs).toString(36)}"`;
  // no-cache：每次都问一下有没有变，没变只回 304，不重传
  const head = { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "no-cache", etag: tag };
  if (req.headers["if-none-match"] === tag) { res.writeHead(304, head); return res.end(); }
  if (TEXT.has(ext)) {
    if (size > 1024 && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
      const body = gzip(file, tag);
      res.writeHead(200, { ...head, "content-encoding": "gzip", vary: "accept-encoding", "content-length": body.length });
      return res.end(req.method === "HEAD" ? undefined : body);
    }
    res.writeHead(200, { ...head, vary: "accept-encoding", "content-length": size });
    return req.method === "HEAD" ? res.end() : fs.createReadStream(file).pipe(res);
  }
  head["accept-ranges"] = "bytes";
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || "");
  if (range) {
    const from = +range[1], to = Math.min(size - 1, range[2] ? +range[2] : size - 1);
    if (from > to) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${size}`, "content-length": to - from + 1 });
    return req.method === "HEAD" ? res.end() : fs.createReadStream(file, { start: from, end: to }).pipe(res);
  }
  res.writeHead(200, { ...head, "content-length": size });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  let url; try { url = new URL(req.url, "http://x"); } catch { res.statusCode = 400; return res.end("bad request"); }
  if (req.method === "POST" && url.pathname === "/api/save") return save(req, res, url.searchParams.get("name") || "", url.searchParams.has("over"));
  if (url.pathname === "/api/films") return reply(res, 200, films());
  if (!["GET", "HEAD"].includes(req.method)) return reply(res, 405, { error: "不支持" });
  let file;
  try { file = path.join(root, decodeURIComponent(url.pathname)); } catch { file = ""; }
  if (file === root + "/" || file === root) file = path.join(root, "index.html");
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end("not found"); }
  sendFile(req, res, file);
}).on("error", async (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  const page = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(3000) }).then((r) => r.text()).catch(() => "");
  if (page.includes("<title>视频工作库</title>")) return console.log(`视频工作库已经开着，不用再启动，直接打开 http://localhost:${port}/`);
  console.error(`端口 ${port} 被别的程序占着，可能是另一个片子的预览。先停掉它再启动，或者换个端口：PORT=5174 node ${process.argv[1]}`);
  process.exitCode = 1;
}).listen(port, "127.0.0.1", () => { console.log(`http://localhost:${port}/`); rebuild(); });
