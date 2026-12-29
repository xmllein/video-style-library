// 合并 motion-prompt 的元数据和中文用途 → data/moves.json
import fs from "node:fs"; const root = new URL("..", import.meta.url).pathname, L = fs.readFileSync(root + "data/moves-use.txt", "utf8").trim().split("\n"), use = {}; let k;
const G = { motion: "动态图形", motion2: "动态图形", camera: "运镜与剪辑", camera2: "运镜与剪辑", photo: "光影与镜头", artstyle: "画风名", diagram: "图表", lp: "网页效果", lp2: "网页效果", lp3: "网页效果", ui: "界面组件" };
for (const l of L) { if (G[l]) use[(k = l)] = []; else use[k].push(l); }
const packs = Object.keys(G).map((p) => JSON.parse(fs.readFileSync(`${root}vendor/motion-prompt/packs/${p}/meta.json`))), out = [];
for (const m of packs) { if (use[m.pack].length !== m.elements.length) throw new Error(m.pack + " 用途条数不对 " + use[m.pack].length); m.elements.forEach((e, i) => out.push({ no: (m.order - 1) * 24 + i + 1, pack: m.pack, i, group: G[m.pack], cat: m.categories.find((c) => c.slug === e.category)["zh-Hans"], zh: e.name["zh-Hans"], en: e.name.en, mean: e.meaning["zh-Hans"], ask: e.ask["zh-Hans"], use: use[m.pack][i], spec: e.spec.en, tags: e.tags })); }
fs.writeFileSync(root + "data/moves.json", "[" + out.map((x) => JSON.stringify(x)).join(",\n") + "]"); console.log(out.length, [...new Set(out.map((x) => x.group + "/" + x.cat))].join("  "));
