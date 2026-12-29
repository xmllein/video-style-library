// 图鉴页和做片页共用的存取：我的指纹、收下的混搭、片单。先存浏览器，再存回库里（Dev 上的文件），AI 才读得到
import { fitMe, ME } from "./engine/me.js"; import { valid } from "./engine/mix.js";
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
/** 不在本机服务上打开（比如 GitHub Pages）：没有存盘接口，只能存浏览器或下载 */
export const HOSTED = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const readJson = (u) => fetch(u, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
/** 存成库里的文件，返回实际文件名；存不了就返回 null */
export const toLibrary = async (name, data, over) => { if (HOSTED) return null; try { const r = await fetch(`/api/save?name=${encodeURIComponent(name)}${over ? "&over=1" : ""}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) }); return r.ok ? (await r.json()).file : null; } catch { return null; } };
/** 浏览器和库里各有一份时，用改得晚的那份 */
export const loadMe = async () => { const a = get("sl-me"), b = await readJson("data/me.json"); return fitMe((a?.time || 0) >= (b?.time || 0) ? a || b || ME : b); };
export const keepMe = (m) => { m.time = Date.now(); set("sl-me", m); };
export const loadSkins = async () => { const L = [...(await readJson("data/my-skins.json") || []), ...(get("sl-skins") || [])], gone = new Set(get("sl-skins-gone") || []), m = new Map(); for (const x of L) if (valid(x.id) && !gone.has(x.id)) m.set(x.id, x); return [...m.values()]; };
export const keepSkins = async (L, removed) => { set("sl-skins", L); let gone = get("sl-skins-gone") || []; if (removed) gone.push(removed); gone = gone.filter((id) => !L.some((x) => x.id === id)); const f = await toLibrary("data/my-skins.json", L); set("sl-skins-gone", f ? [] : gone); return f; };
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const loadMascot = (u) => new Promise((r) => { if (!u) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
