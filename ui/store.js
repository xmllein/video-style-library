// 图鉴页和做片页共用的存取：我的指纹、收下的混搭、片单。先存浏览器，再存回库里，AI 才读得到
import { fitMe, ME } from "../engine/me.js";
import { valid } from "../engine/mix.js";

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/** 不在本机服务上打开（比如 GitHub Pages）：没有存盘接口，只能存浏览器或下载 */
export const HOSTED = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

export const readJson = (url) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

/** 存成库里的文件，返回实际文件名；存不了就返回 null */
export async function toLibrary(name, data, over) {
  if (HOSTED) return null;
  try {
    const r = await fetch(`/api/save?name=${encodeURIComponent(name)}${over ? "&over=1" : ""}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    return r.ok ? (await r.json()).file : null;
  } catch {
    return null;
  }
}

// ───── 我的指纹
/** 浏览器和库里各有一份时，用改得晚的那份 */
export async function loadMe() {
  const mine = get("sl-me"), lib = await readJson("data/me.json");
  return fitMe((mine?.time || 0) >= (lib?.time || 0) ? mine || lib || ME : lib);
}
export const keepMe = (me) => { me.time = Date.now(); set("sl-me", me); };

// ───── 收下的混搭
export async function loadSkins() {
  const all = [...((await readJson("data/my-skins.json")) || []), ...(get("sl-skins") || [])], gone = new Set(get("sl-skins-gone") || []), byId = new Map();
  for (const s of all) if (valid(s.id) && !gone.has(s.id)) byId.set(s.id, s);
  return [...byId.values()];
}
/** removed 是刚移出的那一个。库写不进去时记下来，免得下次又从库里读回来 */
export async function keepSkins(list, removed) {
  set("sl-skins", list);
  let gone = get("sl-skins-gone") || [];
  if (removed) gone.push(removed);
  gone = gone.filter((id) => !list.some((s) => s.id === id));
  const file = await toLibrary("data/my-skins.json", list);
  set("sl-skins-gone", file ? [] : gone);
  return file;
}

// ───── 片单（图鉴页挑动作，做片页接着改）
export const loadFilm = () => get("sl-film");
export const keepFilm = (film) => set("sl-film", film);

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
