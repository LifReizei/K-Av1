// AnimeAV1 Revamp — v4.0.9
// API v37. Top Semana usa AniList TRENDING_DESC + Arte numérico de Kawaii.

const BASE = "https://animeav1.com";
const CDN  = "https://cdn.animeav1.com";
const ANILIST_URL = "https://graphql.anilist.co";
const BROWSER_UA  = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const SEARCH_PAGES = 3, HOME_ROW_LIMIT = 20, TOP_LIMIT = 10;
const PAGE_LIMIT = 50, RESOLVE_BUDGET_MS = 20000;
const CACHE_TTL_MS = 30 * 60 * 1000, TOP_CACHE_TTL_MS = 30 * 60 * 1000;
const DEBUG = false;

function log(...args) { if (!DEBUG) return; try { kino.log("[animeav1]", ...args); } catch (_) {} }

// ---------- Config ----------
function getConfig(key) {
  if (typeof kino !== "undefined" && kino.config?.get) return kino.config.get(key);
  if (typeof kino !== "undefined" && typeof kino.getSetting === "function") return kino.getSetting(key);
  return undefined;
}
function getEffectiveConfig() {
  const profile = getConfig("device_profile") || "auto";
  const manifest = (typeof kino !== "undefined" && kino.manifest) ? kino.manifest : null;
  if (profile !== "auto" && profile !== "custom" && manifest?.profiles?.[profile]) {
    return { ...manifest.profiles[profile], cache_enabled: true, locked: true };
  }
  return { audio: getConfig("audio") || "sub", servidor: getConfig("servidor") || "auto", cache_enabled: true, locked: false };
}

// ---------- Cachés ----------
const paramCache = new Map();
let homeCache = null, homeCacheTs = 0;
let baselineIds = null, baselineTs = 0;
let calWeekPromise = null, calWeekTs = 0;
let topWeekCache = null, topWeekTs = 0;
let cdnOkCache = null;

function cacheFresh(ts, ttl = CACHE_TTL_MS) { return ts && Date.now() - ts < ttl; }
function clearInMemoryCaches() {
  homeCache = null; homeCacheTs = 0;
  baselineIds = null; baselineTs = 0;
  calWeekPromise = null; calWeekTs = 0;
  topWeekCache = null; topWeekTs = 0;
  cdnOkCache = null;
  paramCache.clear();
}

// ---------- Persistencia ----------
async function saveProgress(slug, epId, time) {
  if (!slug || epId === undefined || epId === null) return;
  const t = Number(time);
  if (!Number.isFinite(t) || t < 0) return;
  const storage = (await kino.storage.get("history")) || {};
  storage[`${slug}_${epId}`] = { time: t, ts: Date.now() };
  await kino.storage.set("history", storage);
}
async function getHistory(slug) {
  const storage = (await kino.storage.get("history")) || {};
  if (!slug) return storage;
  const prefix = `${slug}_`; const out = {};
  for (const k of Object.keys(storage)) if (k.startsWith(prefix)) out[k] = storage[k];
  return out;
}
async function clearCache() {
  try {
    clearInMemoryCaches();
    if (kino.storage?.remove) {
      await kino.storage.remove("catalog_cache");
      await kino.storage.remove("embeds_cache");
    }
  } catch (e) { log("clearCache error:", e?.message); }
}
function resetHosts() {
  try { if (typeof kino.resetHostApprovals === "function") kino.resetHostApprovals(); }
  catch (e) { log("resetHosts error:", e?.message); }
}
export { clearCache, resetHosts, getHistory, saveProgress };

// ---------- SvelteKit ----------
function unflatten(flat) {
  const cache = new Map();
  function get(i) {
    if (typeof i !== "number" || i < 0) return undefined;
    if (cache.has(i)) return cache.get(i);
    const v = flat[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === "string") { cache.set(i, v[1]); return v[1]; }
      const out = []; cache.set(i, out);
      for (const x of v) out.push(get(x));
      return out;
    }
    if (v && typeof v === "object") {
      const out = {}; cache.set(i, out);
      for (const k of Object.keys(v)) out[k] = get(v[k]);
      return out;
    }
    cache.set(i, v); return v;
  }
  return get(0);
}
async function loadData(path, what) {
  const r = await kino.fetch(`${BASE}${path}/__data.json`, { headers: { Accept: "application/json" } });
  if (r.status === 404) throw kino.error("not_found", `${what}: ${path}`);
  if (r.status === 429) throw kino.error("rate_limited", `${what}: HTTP 429`);
  if (!r.ok) throw kino.error("unavailable", `${what}: HTTP ${r.status}`);
  const body = await r.json();
  if (body.type === "redirect" || body.type === "error") throw kino.error("not_found", `${what}: ${body.type}`);
  const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
  if (nodes.length === 0) throw kino.error("unavailable", `${what}: empty`);
  return unflatten(nodes[nodes.length - 1].data);
}

// ---------- Items ----------
function isMovie(media) {
  const c = media.category || {};
  return c.slug === "pelicula" || c.malId === "Movie";
}
function toItem(media) {
  const id = String(media.id);
  const movie = isMovie(media);
  const item = { id, ref: media.slug, title: media.title, kind: movie ? "movie" : "series",
    poster: `${CDN}/covers/${id}.jpg`, backdrop: `${CDN}/backdrops/${id}.jpg`, genres: ["Anime"] };
  if (media.synopsis) item.overview = String(media.synopsis).trim();
  const year = String(media.startDate || "").slice(0, 4);
  if (/^\d{4}$/.test(year)) item.year = year;
  return item;
}

// ---------- Search ----------
async function searchOnce(q) {
  const enc = encodeURIComponent(q).replace(/%20/g, "+");
  const first = await loadSearch(enc, 1);
  const items = [...first.items];
  const pages = Math.min(first.totalPages, SEARCH_PAGES);
  for (let p = 2; p <= pages; p++) { try { items.push(...(await loadSearch(enc, p)).items); } catch (_) { break; } }
  return items;
}
async function loadSearch(enc, page) {
  const r = await kino.fetch(`${BASE}/catalogo/__data.json?search=${enc}` + (page > 1 ? `&page=${page}` : ""), { headers: { Accept: "application/json" } });
  if (r.status === 429) throw kino.error("rate_limited", "search: HTTP 429");
  if (!r.ok) throw kino.error("unavailable", "search: HTTP " + r.status);
  const body = await r.json();
  const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
  const data = nodes.length ? unflatten(nodes[nodes.length - 1].data) : {};
  return { items: (data.results || []).filter((m) => m?.id != null && m.slug && m.title).map(toItem),
    totalPages: data.pagination?.totalPages || 1 };
}
export async function search(query) {
  const tries = [query.q, query.originalTitle, ...(query.altTitles || [])]
    .map((s) => (s || "").trim()).filter((s, i, all) => s && all.indexOf(s) === i);
  for (const q of tries) {
    const items = await searchOnce(q);
    if (items.length === 0) continue;
    const seen = new Set();
    const unique = items.filter((it) => !seen.has(it.id) && seen.add(it.id));
    if (query.type === "movie" || query.type === "series") {
      unique.sort((a, b) => (a.kind === query.type ? 0 : 1) - (b.kind === query.type ? 0 : 1));
    }
    return unique.slice(0, 100);
  }
  return [];
}

// ---------- Episodes ----------
function deriveSeasonAndNumber(e) {
  const orig = Number(e?.number);
  if (!Number.isInteger(orig) || orig < 1) return null;
  if (e.season) return { season: Number(e.season), number: orig, original: orig };
  if (orig >= 100) { const s = Math.floor(orig / 100); const n = orig % 100 === 0 ? 100 : orig % 100; return { season: s, number: n, original: orig }; }
  return { season: 1, number: orig, original: orig };
}
function findTargetEpisode(list, seasonNum, episodeNum) {
  if (Number.isInteger(seasonNum) && Number.isInteger(episodeNum)) {
    for (const e of list) { const d = deriveSeasonAndNumber(e); if (d && d.season === seasonNum && d.number === episodeNum) return e; }
    return null;
  }
  if (Number.isInteger(episodeNum)) {
    for (const e of list) { const d = deriveSeasonAndNumber(e); if (d && d.number === episodeNum) return e; }
  }
  return null;
}
export async function episodes(ref) {
  const r = String(ref);
  if (r.startsWith("cal:")) return calendarEpisodes(r.slice(4));
  const slug = r.split("/")[0];
  const data = await loadData(`/media/${slug}`, "episodes");
  const media = data.media;
  if (!media) throw kino.error("not_found", "episodes: no media for " + slug);
  const id = String(media.id);
  const rawEps = (media.episodes || []).filter((e) => deriveSeasonAndNumber(e));
  if (rawEps.length === 0) throw kino.error("not_found", "episodes: none for " + slug);
  const series = { title: media.title, poster: `${CDN}/covers/${id}.jpg`, backdrop: `${CDN}/backdrops/${id}.jpg` };
  if (media.synopsis) series.overview = String(media.synopsis).trim();
  const year = String(media.startDate || "").slice(0, 4);
  if (/^\d{4}$/.test(year)) series.year = year;
  const seasonsMap = new Map();
  for (const e of rawEps) {
    const d = deriveSeasonAndNumber(e);
    if (!seasonsMap.has(d.season)) seasonsMap.set(d.season, []);
    seasonsMap.get(d.season).push({ season: d.season, number: d.number, originalNumber: d.original,
      ref: `${slug}/${d.season}/${d.number}`, title: `Episodio ${d.number}`,
      overview: e.synopsis || null, still: `${CDN}/screenshots/${id}/${d.original}.jpg` });
  }
  const seasons = Array.from(seasonsMap.keys()).sort((a, b) => a - b).map((sNum) => ({
    seasonNumber: sNum, label: `Temporada ${sNum}`,
    episodes: seasonsMap.get(sNum).sort((a, b) => a.number - b.number),
  }));
  const allEpisodes = [];
  seasons.forEach((s) => allEpisodes.push(...s.episodes));
  return { series, seasons, episodes: allEpisodes, totalSeasons: seasons.length, totalEpisodes: allEpisodes.length };
}

// ---------- Hosters ----------
function decodeEscapes(s) {
  return String(s).replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\\//g, "/");
}
async function fromMp4Upload(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA } });
  if (!r.ok) throw new Error("mp4upload HTTP " + r.status);
  const html = await r.text();
  const m = html.match(/src\s*:\s*["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i)
    || html.match(/["']?file["']?\s*:\s*["'](https?:\/\/[^"']+)["']/i)
    || html.match(/<source[^>]+src\s*=\s*["'](https?:\/\/[^"']+)["']/i);
  if (!m) throw new Error("mp4upload: no video");
  return { url: decodeEscapes(m[1]), mime: "video/mp4", headers: { Referer: "https://www.mp4upload.com/", "User-Agent": BROWSER_UA }, expiresInSeconds: 3600 };
}
function voeDecode(packed) {
  let s = packed.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= "Z" ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
  for (const junk of ["@$", "^^", "~@", "%?", "*~", "!!", "#&"]) s = s.split(junk).join("");
  s = atob(s);
  let shifted = "";
  for (let i = 0; i < s.length; i++) shifted += String.fromCharCode(s.charCodeAt(i) - 3);
  return JSON.parse(atob(shifted.split("").reverse().join("")));
}
function voeSourceFrom(html) {
  const packed = html.match(/<script type="application\/json">\s*\[\s*"([^"]+)"\s*\]\s*<\/script>/);
  if (packed) { try { const d = voeDecode(packed[1]); if (d?.source) return d.source; } catch (_) {} }
  const hls = html.match(/["']hls["']\s*:\s*["']([^"']+)["']/);
  if (hls) { const v = hls[1]; if (v.startsWith("http")) return v; try { return atob(v); } catch (_) { return null; } }
  return null;
}
async function fromVoe(embedUrl) {
  let url = embedUrl;
  for (let hop = 0; hop < 3; hop++) {
    const r = await kino.fetch(url, { headers: { "User-Agent": BROWSER_UA } });
    if (!r.ok) throw new Error("voe HTTP " + r.status);
    const html = await r.text();
    const source = voeSourceFrom(html);
    if (source) { await checkHls(source, { "User-Agent": BROWSER_UA }); return { url: source, mime: "application/vnd.apple.mpegurl", headers: { "User-Agent": BROWSER_UA }, expiresInSeconds: 3600 }; }
    const next = html.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/);
    if (!next) break;
    url = next[1];
  }
  throw new Error("voe: no source");
}
function decodeHtml(s) {
  return String(s).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&(amp|lt|gt|quot|#39);/g, (m) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }[m]));
}
function resolveUrl(base, rel) { try { return new URL(rel, base).href; } catch (_) { return rel; } }
async function checkVideo(url, headers) {
  const r = await kino.fetch(url, { headers: Object.assign({ Range: "bytes=0-1" }, headers), timeoutMs: 8000 });
  if (r.status !== 200 && r.status !== 206) throw new Error("checkVideo HTTP " + r.status);
  return r;
}
async function checkHls(url, headers) {
  const get = async (u, h) => { const r = await kino.fetch(u, { headers: h, timeoutMs: 8000 }); if (r.status !== 200 && r.status !== 206) throw new Error("checkHls HTTP " + r.status); return r; };
  const linesOf = (t) => String(t).split("\n").map((l) => l.trim()).filter(Boolean);
  let pu = url;
  let text = await (await get(pu, headers)).text();
  if (text.indexOf("#EXTM3U") === -1) throw new Error("checkHls: not playlist");
  let lines = linesOf(text);
  if (lines.some((l) => l.startsWith("#EXT-X-STREAM-INF"))) {
    const v = lines.find((l) => l.charAt(0) !== "#");
    if (!v) throw new Error("checkHls: empty master");
    pu = resolveUrl(pu, v); text = await (await get(pu, headers)).text(); lines = linesOf(text);
  }
  const seg = lines.find((l) => l.charAt(0) !== "#");
  if (!seg) throw new Error("checkHls: no segments");
  await get(resolveUrl(pu, seg), Object.assign({ Range: "bytes=0-1" }, headers));
}
async function fromYourUpload(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" } });
  if (!r.ok) throw new Error("yourupload HTTP " + r.status);
  const html = await r.text();
  const m = html.match(/<meta[^>]+og:video["'][^>]*content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+og:video["']/i)
    || html.match(/file\s*:\s*["'](https?:\/\/[^"']+)["']/i);
  if (!m) throw new Error("yourupload: no video");
  const url = decodeHtml(decodeEscapes(m[1]));
  const headers = { Referer: "https://www.yourupload.com/", "User-Agent": BROWSER_UA };
  await checkVideo(url, headers);
  return { url, mime: "video/mp4", headers, expiresInSeconds: 1800 };
}
async function fromStreamTape(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" } });
  if (!r.ok) throw new Error("streamtape HTTP " + r.status);
  const html = await r.text();
  const re = /getElementById\(\s*['"](?:robotlink|ideoolink|norobotlink)['"]\s*\)\.innerHTML\s*=\s*['"]([^'"]*)['"]\s*\+\s*\(\s*['"]([^'"]*)['"]\s*\)((?:\s*\.substring\(\s*\d+\s*\))*)/g;
  const links = []; let m;
  while ((m = re.exec(html)) !== null) {
    let tail = m[2]; const cuts = m[3].match(/\d+/g) || [];
    for (let i = 0; i < cuts.length; i++) tail = tail.substring(Number(cuts[i]));
    const head = m[1]; links.push((head.indexOf("//") === 0 ? "https:" : "") + head + tail);
  }
  if (links.length === 0) throw new Error("streamtape: no link");
  let lastErr;
  for (const link of links.slice(0, 3)) {
    try { await checkVideo(link, { "User-Agent": BROWSER_UA }); return { url: link, mime: "video/mp4", headers: { "User-Agent": BROWSER_UA }, expiresInSeconds: 900 }; }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("streamtape: no working link");
}

// AES-128-CBC para UPNShare
const AES_SBOX_HEX = "637c777bf26b6fc53001672bfed7ab76ca82c97dfa5947f0add4a2af9ca472c0b7fd9326363ff7cc34a5e5f171d8311504c723c31896059a071280e2eb27b27509832c1a1b6e5aa0523bd6b329e32f8453d100ed20fcb15b6acbbe394a4c58cfd0efaafb434d338545f9027f503c9fa851a3408f929d38f5bcb6da2110fff3d2cd0c13ec5f974417c4a77e3d645d197360814fdc222a908846eeb814de5e0bdbe0323a0a4906245cc2d3ac629195e479e7c8376d8dd54ea96c56f4ea657aae08ba78252e1ca6b4c6e8dd741f4bbd8b8a703eb5664803f60e613557b986c11d9ee1f8981169d98e949b1e87e9ce5528df8ca1890dbfe6426841992d0fb054bb16";
const AES_SBOX = new Uint8Array(256), AES_INV = new Uint8Array(256);
for (let i = 0; i < 256; i++) { AES_SBOX[i] = parseInt(AES_SBOX_HEX.substr(i * 2, 2), 16); AES_INV[AES_SBOX[i]] = i; }
function aesMul(a, b) { let p = 0; while (b) { if (b & 1) p ^= a; a = ((a << 1) ^ (a & 0x80 ? 0x11b : 0)) & 0xff; b >>= 1; } return p; }
const AES_M9 = new Uint8Array(256), AES_M11 = new Uint8Array(256), AES_M13 = new Uint8Array(256), AES_M14 = new Uint8Array(256);
for (let i = 0; i < 256; i++) { AES_M9[i] = aesMul(i, 9); AES_M11[i] = aesMul(i, 11); AES_M13[i] = aesMul(i, 13); AES_M14[i] = aesMul(i, 14); }
function aesExpandKey(key) {
  const w = new Uint8Array(176); w.set(key); let rcon = 1;
  for (let i = 16; i < 176; i += 4) {
    let t0 = w[i-4], t1 = w[i-3], t2 = w[i-2], t3 = w[i-1];
    if (i % 16 === 0) { const x = t0; t0 = AES_SBOX[t1] ^ rcon; t1 = AES_SBOX[t2]; t2 = AES_SBOX[t3]; t3 = AES_SBOX[x]; rcon = ((rcon << 1) ^ (rcon & 0x80 ? 0x11b : 0)) & 0xff; }
    w[i] = w[i-16] ^ t0; w[i+1] = w[i-15] ^ t1; w[i+2] = w[i-14] ^ t2; w[i+3] = w[i-13] ^ t3;
  }
  return w;
}
function aesDecryptBlock(w, input, out) {
  const s = new Uint8Array(16), t = new Uint8Array(16);
  for (let i = 0; i < 16; i++) s[i] = input[i] ^ w[160+i];
  for (let round = 9; round >= 0; round--) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[((c+r)%4)*4+r] = s[c*4+r];
    for (let i = 0; i < 16; i++) s[i] = AES_INV[t[i]] ^ w[round*16+i];
    if (round > 0) for (let c = 0; c < 4; c++) {
      const a0 = s[c*4], a1 = s[c*4+1], a2 = s[c*4+2], a3 = s[c*4+3];
      s[c*4] = AES_M14[a0] ^ AES_M11[a1] ^ AES_M13[a2] ^ AES_M9[a3];
      s[c*4+1] = AES_M9[a0] ^ AES_M14[a1] ^ AES_M11[a2] ^ AES_M13[a3];
      s[c*4+2] = AES_M13[a0] ^ AES_M9[a1] ^ AES_M14[a2] ^ AES_M11[a3];
      s[c*4+3] = AES_M11[a0] ^ AES_M13[a1] ^ AES_M9[a2] ^ AES_M14[a3];
    }
  }
  out.set(s);
}
function aesCbcDecryptHex(hex, keyText, ivText) {
  const clean = String(hex).trim();
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 32 !== 0) throw new Error("not AES-CBC hex");
  const data = new Uint8Array(clean.length / 2);
  for (let i = 0; i < data.length; i++) data[i] = parseInt(clean.substr(i * 2, 2), 16);
  const w = aesExpandKey(Uint8Array.from(keyText, (c) => c.charCodeAt(0)));
  let prev = Uint8Array.from(ivText, (c) => c.charCodeAt(0));
  const out = new Uint8Array(data.length), block = new Uint8Array(16);
  for (let off = 0; off < data.length; off += 16) {
    aesDecryptBlock(w, data.subarray(off, off+16), block);
    for (let i = 0; i < 16; i++) out[off+i] = block[i] ^ prev[i];
    prev = data.subarray(off, off+16);
  }
  const pad = out[out.length-1];
  const end = pad >= 1 && pad <= 16 ? out.length - pad : out.length;
  return new TextDecoder().decode(out.subarray(0, end));
}
const UPN_KEY = "kiemtienmua911ca", UPN_IV = "1234567890oiuytr";
async function fromUpnShare(embedUrl) {
  const id = (String(embedUrl).split("#")[1] || "").replace(/^\//, "");
  const om = String(embedUrl).match(/^https?:\/\/[^\/#?]+/);
  if (!id || !om) throw new Error("upnshare: bad url");
  const origin = om[0];
  const headers = { Referer: origin + "/", "User-Agent": BROWSER_UA };
  const api = origin + "/api/v1/video?id=" + encodeURIComponent(id) + "&w=1920&h=1080&r=" + encodeURIComponent(BASE + "/");
  const r = await kino.fetch(api, { headers });
  if (!r.ok) throw new Error("upnshare HTTP " + r.status);
  let info;
  try { info = JSON.parse(aesCbcDecryptHex(await r.text(), UPN_KEY, UPN_IV)); }
  catch (e) { throw new Error("upnshare: " + e?.message); }
  const candidates = [info.cfNative, info.source].filter((s) => typeof s === "string" && s).map((s) => resolveUrl(origin + "/", s));
  if (candidates.length === 0) throw new Error("upnshare: no playlist");
  let lastErr;
  for (const url of candidates) {
    try { await checkHls(url, headers); return { url, mime: "application/vnd.apple.mpegurl", headers, expiresInSeconds: 900 }; }
    catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("upnshare: no playable link");
}

// ---------- Resolve ----------
const SERVER_KEYS = { voe: "Voe", mp4upload: "MP4Upload", yourupload: "YourUpload", streamtape: "StreamTape", upnshare: "UPNShare" };
const RESOLVERS = { Voe: fromVoe, MP4Upload: fromMp4Upload, YourUpload: fromYourUpload, StreamTape: fromStreamTape, UPNShare: fromUpnShare };
const DEFAULT_ORDER = ["Voe", "UPNShare", "MP4Upload", "YourUpload", "StreamTape"];
const SERVER_ALIASES = { voe: "Voe", "voe.sx": "Voe", "voe-sx": "Voe", mp4upload: "MP4Upload", "mp4upload.com": "MP4Upload",
  upnshare: "UPNShare", "upnshare.com": "UPNShare", "upn.one": "UPNShare",
  yourupload: "YourUpload", "yourupload.com": "YourUpload", streamtape: "StreamTape", "streamtape.com": "StreamTape" };
function normalizeServerKey(raw) {
  const key = String(raw || "").toLowerCase().trim();
  if (!key) return null;
  if (SERVER_ALIASES[key]) return SERVER_ALIASES[key];
  for (const alias of Object.keys(SERVER_ALIASES)) {
    if (key.startsWith(alias + ".") || key.startsWith(alias + "-") || key.startsWith(alias + "_")) return SERVER_ALIASES[alias];
  }
  return null;
}
function serverOrder(cfg) {
  const pick = String(cfg?.servidor || getConfig("servidor") || "").toLowerCase();
  if (pick === "auto" || !SERVER_KEYS[pick]) return DEFAULT_ORDER;
  const first = SERVER_KEYS[pick];
  return [first].concat(DEFAULT_ORDER.filter((s) => s !== first));
}
function languagesToTry(cfg) {
  const audio = cfg?.audio || getConfig("audio") || "sub";
  switch (audio) { case "sub": return ["SUB"]; case "dub": return ["DUB"]; case "dub-sub": return ["DUB", "SUB"]; default: return ["SUB", "DUB"]; }
}
function normalizeLang(raw) {
  const v = String(raw || "").toUpperCase();
  if (v === "SUB" || v === "SUBTITULADO" || v === "SUB-ES") return "SUB";
  if (v === "DUB" || v === "LATINO" || v === "CASTELLANO" || v === "DOBLAJE") return "DUB";
  return null;
}
function normalizeV1Sources(list) {
  const sources = [], unrecognized = [];
  for (const s of list || []) {
    if (!s?.url) continue;
    const server = normalizeServerKey(s.host || s.server);
    const lang = normalizeLang(s.lang || "SUB");
    if (server && RESOLVERS[server] && lang) sources.push({ server, lang, url: s.url });
    else if (!server) unrecognized.push({ host: String(s.host || s.server || "unknown"), url: s.url });
  }
  return { sources, unrecognized };
}
function normalizeEmbeds(embeds) {
  const sources = [], unrecognized = [];
  for (const rawLang of Object.keys(embeds || {})) {
    const lang = normalizeLang(rawLang);
    for (const e of embeds[rawLang] || []) {
      if (!e?.url) continue;
      const server = normalizeServerKey(e.server || e.host);
      if (server && RESOLVERS[server] && lang) sources.push({ server, lang, url: e.url });
      else if (!server) unrecognized.push({ host: String(e.server || e.host || "unknown"), url: e.url });
    }
  }
  return { sources, unrecognized };
}
async function getSources(slug, media, target) {
  const v1 = normalizeV1Sources(target.sources || target.embeds || []);
  if (v1.sources.length > 0) return v1;
  const origNum = Number(target.originalNumber || target.number) || 1;
  const displayNum = origNum >= 100 ? (origNum % 100 === 0 ? 100 : origNum % 100) : origNum;
  const pathsToTry = [`/media/${slug}/${origNum}`];
  if (displayNum !== origNum) pathsToTry.push(`/media/${slug}/${displayNum}`);
  let lastUnrecognized = [];
  for (const path of pathsToTry) {
    try {
      const epData = await loadData(path, "resolve");
      const res = normalizeEmbeds(epData.embeds || {});
      if (res.sources.length > 0) return res;
      if (res.unrecognized.length > 0) lastUnrecognized = res.unrecognized;
    } catch (e) { log("getSources:", path, "failed:", e?.message); }
  }
  return { sources: [], unrecognized: lastUnrecognized };
}
function parseIntSafe(v) {
  if (v === undefined || v === null || v === "") return NaN;
  const n = parseInt(String(v).replace(/\D/g, ""), 10);
  return Number.isInteger(n) ? n : NaN;
}
export async function resolve(a, b, c) {
  const first = String(a || "");
  if (first.startsWith("cal:")) return calendarResolve(first.slice(4));
  let slug, season, episode;
  if (b === undefined && c === undefined && first.includes("/")) {
    const parts = first.split("/").filter(Boolean);
    slug = parts[0];
    if (parts.length >= 3) { season = parts[1]; episode = parts[2]; }
    else if (parts.length === 2) { season = "1"; episode = parts[1]; }
    else { season = "1"; episode = "1"; }
  } else { slug = first; season = b; episode = c; }
  const cfg = getEffectiveConfig();
  const mediaData = await loadData(`/media/${slug}`, "resolve");
  const media = mediaData.media;
  if (!media) throw kino.error("not_found", "resolve: media not found for " + slug);
  const seasonNum = parseIntSafe(season);
  const episodeNum = parseIntSafe(episode);
  let target;
  if (Number.isInteger(episodeNum)) {
    target = Number.isInteger(seasonNum)
      ? findTargetEpisode(media.episodes || [], seasonNum, episodeNum)
      : findTargetEpisode(media.episodes || [], 1, episodeNum);
  } else { target = (media.episodes || [])[0]; }
  if (!target) throw kino.error("not_found", `resolve: ep ${season}/${episode} not found`);
  const { sources, unrecognized } = await getSources(slug, media, target);
  if (sources.length === 0) {
    const hint = unrecognized.length ? ` (hosts: ${[...new Set(unrecognized.map(u => u.host))].join(", ")})` : "";
    throw kino.error("unavailable", `resolve: no sources for ${slug}/${season}/${episode}${hint}`);
  }
  const langs = languagesToTry(cfg);
  const order = serverOrder(cfg);
  const failures = [];
  const started = Date.now();
  for (const lang of langs) {
    const list = sources.filter((s) => s.lang === lang && RESOLVERS[s.server])
      .sort((x, y) => order.indexOf(x.server) - order.indexOf(y.server));
    for (const s of list) {
      if (Date.now() - started > RESOLVE_BUDGET_MS) { failures.push(`${lang}/${s.server}: timeout`); continue; }
      try {
        const result = await RESOLVERS[s.server](s.url);
        try { await saveProgress(slug, `${seasonNum || 1}-${target.number || episodeNum || 1}`, 0); } catch (_) {}
        return result;
      } catch (err) { failures.push(`${lang}/${s.server}: ${err?.message}`); }
    }
  }
  throw kino.error("unavailable", `resolve ${slug}/${season}/${episode}: ${failures.join(" | ")}`);
}

// ---------- Catalog helpers ----------
const MACRO_GENEROS = {
  "Acción y Aventura": ["accion","artes-marciales","aventura","militar"],
  "Comedia": ["comedia","parodia"], "Drama": ["drama"], "Romance": ["romance","shoujo-ai","shounen-ai"],
  "Fantasía": ["fantasia","isekai","mahou-shoujo","antropomorfico"],
  "Sci-Fi y Mecha": ["ciencia-ficcion","espacial","mecha"],
  "Terror y Suspenso": ["terror","gore","psicologico","suspenso"],
  "Misterio": ["misterio","detectives"], "Slice of Life": ["recuentos-de-la-vida","escolares","gourmet"],
  "Deportes": ["deportes","carreras","juegos-estrategia"], "Histórico": ["historico","samurai"],
  "Musical e Idol": ["musica","idols-hombre","idols-mujer"],
  "Sobrenatural": ["sobrenatural","mitologia","superpoderes","vampiros"],
  "Demografías": ["josei","seinen","shoujo","shounen","infantil","elenco-adulto"],
  "Nicho y Adulto": ["ecchi","harem"],
};
const ORDER_CANDIDATES = ["popular", "popularity", "views", "score", "rating"];
const STATUS_CANDIDATES = ["emision", "en-emision", "airing", "1"];
const MOVIE_CANDIDATES = ["pelicula", "peliculas", "movie"];

async function loadCatalog(params, page) {
  const qs = Object.keys(params).map((k) => `${k}=${encodeURIComponent(params[k])}`)
    .concat(page > 1 ? [`page=${page}`] : []).join("&");
  const r = await kino.fetch(`${BASE}/catalogo/__data.json${qs ? "?" + qs : ""}`, { headers: { Accept: "application/json" } });
  if (r.status === 429) throw kino.error("rate_limited", "catalog: HTTP 429");
  if (!r.ok) throw kino.error("unavailable", "catalog: HTTP " + r.status);
  const body = await r.json();
  const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
  const data = nodes.length ? unflatten(nodes[nodes.length - 1].data) : {};
  const raw = (data.results || []).filter((m) => m?.id != null && m.slug && m.title);
  return { raw, items: raw.map(toItem), totalPages: data.pagination?.totalPages || 1, orderKey: data.orderKey };
}
async function baseline() {
  if (!cacheFresh(baselineTs) || !baselineIds) {
    const b = await loadCatalog({}, 1);
    baselineIds = b.raw.slice(0, 10).map((m) => m.id).join(",");
    baselineTs = Date.now();
  }
  return baselineIds;
}
async function pickParams(candidates, extra) {
  const cacheKey = JSON.stringify({ candidates, extra });
  if (paramCache.has(cacheKey)) return paramCache.get(cacheKey);
  const base = await baseline();
  for (const c of candidates) {
    try {
      const p = Object.assign({}, extra, c);
      const res = await loadCatalog(p, 1);
      const ids = res.raw.slice(0, 10).map((m) => m.id).join(",");
      if (res.raw.length > 0 && (ids !== base || (res.orderKey && res.orderKey !== "default"))) {
        paramCache.set(cacheKey, p); return p;
      }
    } catch (e) { log("probe failed:", e?.message); }
  }
  paramCache.set(cacheKey, null);
  return null;
}
async function paramsFor(ref) {
  if (ref === "ord") return pickParams(ORDER_CANDIDATES.map((o) => ({ order: o })));
  if (ref === "emi") return pickParams(STATUS_CANDIDATES.map((s) => ({ status: s })));
  if (ref === "score") { const p = await pickParams([{ order: "score" }, { order: "rating" }]); return p || { order: "score" }; }
  if (ref === "latest") { const p = await pickParams([{ order: "latest_added" }, { order: "latest" }]); return p || { order: "latest_added" }; }
  if (ref === "peli") return pickParams(MOVIE_CANDIDATES.map((c) => ({ category: c })));
  if (ref === "tv") return { category: "tv-anime" };
  if (ref === "ova") return { category: "ova" };
  if (ref === "ona") return { category: "ona" };
  if (ref === "especial") return { category: "especial" };
  if (ref.startsWith("gen:")) return { genre: ref.slice(4) };
  return null;
}
function mediaFromEpisode(e) {
  const m = e?.media;
  if (!m || m.id == null || !m.slug || !m.title) return null;
  const it = toItem(m);
  if (e.number != null) { it.badges = ["EP " + e.number]; it.backdrop = `${CDN}/screenshots/${it.id}/${e.number}.jpg`; }
  return it;
}
async function loadHome() {
  if (!cacheFresh(homeCacheTs) || !homeCache) {
    homeCache = await loadData("", "home");
    homeCacheTs = Date.now();
  }
  return homeCache;
}
function dedupe(items) {
  const seen = new Set();
  return items.filter((it) => !seen.has(it.id) && seen.add(it.id));
}
async function parallelLimit(items, limit, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += limit) {
    out.push(...(await Promise.all(items.slice(i, i + limit).map(fn))));
  }
  return out;
}
async function checkCdnOnce() {
  if (cdnOkCache !== null) return cdnOkCache;
  try {
    const r = await kino.fetch(`${CDN}/covers/1.jpg`, { headers: { Range: "bytes=0-0" }, timeoutMs: 5000 });
    cdnOkCache = r.ok || r.status === 206 || r.status === 404 || r.status === 403;
  } catch (_) { cdnOkCache = false; }
  return cdnOkCache;
}
async function withVerifiedBackdrops(rows) {
  const ok = await checkCdnOnce();
  if (ok) return rows;
  return rows.map((row) => ({ ...row, items: row.items.map((it) => ({ ...it, backdrop: it.poster || it.backdrop })) }));
}

// ---------- AniList común ----------
const ANILIST_FRAGMENT = `id title { romaji english native } description coverImage { extraLarge } bannerImage episodes nextAiringEpisode { episode airingAt } seasonYear format`;
const CAL_WEEK = [
  { slug: "lunes", name: "Lunes", dayIdx: 1 }, { slug: "martes", name: "Martes", dayIdx: 2 },
  { slug: "miercoles", name: "Miércoles", dayIdx: 3 }, { slug: "jueves", name: "Jueves", dayIdx: 4 },
  { slug: "viernes", name: "Viernes", dayIdx: 5 }, { slug: "sabado", name: "Sábado", dayIdx: 6 },
  { slug: "domingo", name: "Domingo", dayIdx: 0 },
];
const CAL_DAY_NAMES_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
async function anilistQuery(query, variables) {
  const r = await kino.fetch(ANILIST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": BROWSER_UA },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw new Error("AniList HTTP " + r.status);
  return (await r.json()).data;
}
async function getCalFollows() {
  try { const d = await kino.storage.get("cal_follows"); return Array.isArray(d) ? d : []; }
  catch (_) { return []; }
}
async function toggleCalFollow(id) {
  const list = await getCalFollows();
  const idx = list.indexOf(id);
  if (idx >= 0) list.splice(idx, 1); else list.push(id);
  await kino.storage.set("cal_follows", list);
}
async function fetchCalWeek() {
  if (calWeekPromise && cacheFresh(calWeekTs)) return calWeekPromise;
  calWeekPromise = (async () => {
    const q = `query { Page(page: 1, perPage: 50) { media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC) { ${ANILIST_FRAGMENT} } } }`;
    const data = await anilistQuery(q, {});
    return data.Page?.media || [];
  })().catch((e) => { calWeekPromise = null; calWeekTs = 0; throw e; });
  calWeekTs = Date.now();
  return calWeekPromise;
}
function filterByDay(media, dayIdx) {
  return media.filter((m) => {
    if (!m.nextAiringEpisode) return false;
    return new Date(m.nextAiringEpisode.airingAt * 1000).getDay() === dayIdx;
  });
}
async function toCalendarItem(media) {
  const title = media.title.romaji || media.title.english || media.title.native;
  const item = { id: String(media.id), ref: `cal:${media.id}`, title, kind: "series",
    poster: media.coverImage?.extraLarge, backdrop: media.bannerImage || media.coverImage?.extraLarge };
  if (media.description) item.overview = media.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
  if (media.seasonYear) item.year = String(media.seasonYear);
  if (media.nextAiringEpisode) {
    const d = new Date(media.nextAiringEpisode.airingAt * 1000);
    const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
    item.badges = [`Ep ${media.nextAiringEpisode.episode} · ${CAL_DAY_NAMES_SHORT[d.getDay()]} ${hh}:${mm}`];
  }
  return item;
}

// ---------- Top Semanal (AniList TRENDING_DESC) ----------
async function fetchTopWeek() {
  if (cacheFresh(topWeekTs, TOP_CACHE_TTL_MS) && topWeekCache) return topWeekCache;
  try {
    const query = `query { Page(page: 1, perPage: ${TOP_LIMIT}) { media(type: ANIME, sort: TRENDING_DESC) { id title { romaji english native } description coverImage { extraLarge } bannerImage seasonYear } } }`;
    const data = await anilistQuery(query, {});
    const media = data.Page?.media || [];
    const items = media.map((m) => {
      const title = m.title.romaji || m.title.english || m.title.native;
      const it = {
        id: `anilist:${m.id}`,
        ref: `cal:${m.id}`,
        title,
        kind: "series",
        poster: m.coverImage?.extraLarge,
        backdrop: m.bannerImage || m.coverImage?.extraLarge,
      };
      if (m.description) it.overview = m.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
      if (m.seasonYear) it.year = String(m.seasonYear);
      return it;
    }).filter((it) => it.poster || it.backdrop);
    if (items.length === 0) throw new Error("empty");
    log("topWeek: AniList TRENDING_DESC ok", items.length);
    topWeekCache = items; topWeekTs = Date.now();
    return items;
  } catch (e) {
    log("topWeek AniList failed:", e?.message);
    return [];
  }
}

async function calendarEpisodes(anilistId) {
  const idNum = parseInt(anilistId, 10);
  if (!Number.isInteger(idNum)) throw kino.error("not_found", "calendar: ID inválido");
  const gql = `query ($id: Int) { Media(id: $id) { ${ANILIST_FRAGMENT} } }`;
  const data = await anilistQuery(gql, { id: idNum });
  const media = data.Media;
  if (!media) throw kino.error("not_found", "Anime no encontrado en AniList");
  const title = media.title.romaji || media.title.english || media.title.native;
  const series = { title, poster: media.coverImage?.extraLarge, backdrop: media.bannerImage || media.coverImage?.extraLarge,
    overview: media.description ? media.description.replace(/<[^>]*>?/gm, "").trim() : "" };
  if (media.seasonYear) series.year = String(media.seasonYear);
  const followed = (await getCalFollows()).includes(String(anilistId));
  const actions = [{ season: 0, number: 0, ref: `cal:${anilistId}:toggle`,
    title: followed ? "❌ Quitar de mi lista" : "➕ Seguir en mi lista" }];
  const totalEps = Math.max(1, parseInt(media.episodes, 10) || 12);
  const latestAired = media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : totalEps;
  const titleEnc = encodeURIComponent(title);
  const eps = [];
  for (let i = 1; i <= totalEps; i++) {
    const notAired = i > latestAired ? " (No emitido)" : "";
    eps.push({ season: 1, number: i, ref: `cal:${anilistId}:${i}:${titleEnc}`, title: `Episodio ${i}${notAired}` });
  }
  return { series, seasons: [
    { seasonNumber: 0, label: "Acciones", episodes: actions },
    { seasonNumber: 1, label: "Episodios", episodes: eps },
  ], episodes: [...actions, ...eps], totalSeasons: 2, totalEpisodes: totalEps };
}
async function av1FindSlug(title) {
  try {
    const enc = encodeURIComponent(title).replace(/%20/g, "+");
    const r = await kino.fetch(`${BASE}/catalogo/__data.json?search=${enc}`, { headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    const body = await r.json();
    const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
    if (nodes.length === 0) return null;
    const data = unflatten(nodes[nodes.length - 1].data);
    const results = (data.results || []).filter((m) => m?.slug);
    if (results.length === 0) return null;
    const clean = title.toLowerCase().trim();
    const best = results.find((m) => {
      const t = String(m.title || "").toLowerCase().trim();
      return t === clean || t.includes(clean) || clean.includes(t);
    });
    return (best || results[0]).slug;
  } catch (_) { return null; }
}
async function calendarResolve(rest) {
  const parts = rest.split(":");
  const anilistId = parts[0], action = parts[1];
  if (action === "toggle") {
    await toggleCalFollow(anilistId);
    const followed = (await getCalFollows()).includes(anilistId);
    return { message: followed ? "Añadido a Mi Lista" : "Quitado de Mi Lista" };
  }
  const episodeNum = parseInt(action, 10);
  if (!Number.isInteger(episodeNum) || episodeNum < 1) throw kino.error("not_found", "Episodio inválido");
  const title = decodeURIComponent(parts[2] || "");
  if (!title) throw kino.error("not_found", "Título vacío");
  const slug = await av1FindSlug(title);
  if (!slug) throw kino.error("not_found", `No encontrado en AV1: ${title}`);
  return resolve(slug, 1, episodeNum);
}

// ---------- Row builders ----------
async function buildTopWeekRow() {
  const items = await fetchTopWeek();
  if (items.length === 0) return null;
  return { id: "top_week", title: "Top Semana", titleEn: "Weekly Top", ref: "top_week", numbered: true, items };
}
async function buildTodayRow() {
  try {
    const all = await fetchCalWeek();
    const media = filterByDay(all, new Date().getDay());
    if (media.length === 0) return null;
    const items = await Promise.all(media.slice(0, HOME_ROW_LIMIT).map(toCalendarItem));
    return { id: "today", title: "Hoy", titleEn: "Today", ref: "cal_hoy", items };
  } catch (e) { log("today failed:", e?.message); return null; }
}
async function buildCatalogRow(id, title, ref, genre) {
  let items = [];
  try {
    if (id === "eps") {
      const d = await loadHome();
      items = dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean));
    } else if (id === "serie") {
      const res = await loadCatalog({}, 1);
      items = res.raw.filter((m) => !isMovie(m)).map(toItem);
    } else {
      const p = await paramsFor(ref);
      if (p) items = (await loadCatalog(p, 1)).items;
      if (items.length === 0 && id === "emi") {
        const d = await loadHome();
        items = dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean));
      }
    }
  } catch (e) { log("row", id, "failed:", e?.message); }
  if (items.length === 0) return null;
  const row = { id, title, titleEn: title, items: items.slice(0, HOME_ROW_LIMIT) };
  if (ref) row.ref = ref;
  if (genre) row.genre = genre;
  return row;
}
async function buildCalendarDayRow(day) {
  try {
    const all = await fetchCalWeek();
    const media = filterByDay(all, day.dayIdx);
    if (media.length === 0) return null;
    const items = await Promise.all(media.slice(0, HOME_ROW_LIMIT).map(toCalendarItem));
    return { id: `cal_${day.slug}`, title: day.name, titleEn: day.name, ref: `cal_${day.slug}`, items };
  } catch (e) { log("cal", day.slug, "failed:", e?.message); return null; }
}

// ---------- Tabs / defs ----------
const TABS = [
  { id: "home",     label: "Inicio",     labelEn: "Home" },
  { id: "calendar", label: "Calendario", labelEn: "Calendar" },
  { id: "tv",       label: "TV",         labelEn: "TV" },
  { id: "movies",   label: "Películas",  labelEn: "Movies" },
  { id: "ovas",     label: "OVAs",       labelEn: "OVAs" },
  { id: "onas",     label: "ONAs",       labelEn: "ONAs" },
  { id: "specials", label: "Especiales", labelEn: "Specials" },
  { id: "genres",   label: "Géneros",    labelEn: "Genres" },
];
const HOME_ROW_DEFS = [
  { id: "today",    builder: "today" },
  { id: "top_week", builder: "top_week" },
  { id: "emi",      title: "En Emisión",        builder: "catalog", ref: "emi" },
  { id: "latest",   title: "Últimos Agregados", builder: "catalog", ref: "latest" },
  { id: "ord",      title: "Populares",         builder: "catalog", ref: "ord" },
];
async function buildRowFromDef(def) {
  if (def.builder === "today") return buildTodayRow();
  if (def.builder === "top_week") return buildTopWeekRow();
  return buildCatalogRow(def.id, def.title, def.ref, def.genre);
}
async function buildHomeRows() { return (await parallelLimit(HOME_ROW_DEFS, 3, buildRowFromDef)).filter(Boolean); }
async function buildCalendarRows() { return (await parallelLimit(CAL_WEEK, 3, buildCalendarDayRow)).filter(Boolean); }
async function buildGenreRows() {
  const defs = Object.entries(MACRO_GENEROS).map(([name, slugs]) => ({
    id: `gen-${slugs[0]}`, title: name, builder: "catalog", ref: `gen:${slugs[0]}`, genre: "anime",
  }));
  return (await parallelLimit(defs, 4, buildRowFromDef)).filter(Boolean);
}
async function rowsForTab(tab) {
  switch (tab) {
    case "home":     return buildHomeRows();
    case "calendar": return buildCalendarRows();
    case "tv":       return (await parallelLimit([{ id: "tv", title: "TV", builder: "catalog", ref: "tv" }], 1, buildRowFromDef)).filter(Boolean);
    case "movies":   return (await parallelLimit([{ id: "movies", title: "Películas", builder: "catalog", ref: "peli" }], 1, buildRowFromDef)).filter(Boolean);
    case "ovas":     return (await parallelLimit([{ id: "ovas", title: "OVAs", builder: "catalog", ref: "ova" }], 1, buildRowFromDef)).filter(Boolean);
    case "onas":     return (await parallelLimit([{ id: "onas", title: "ONAs", builder: "catalog", ref: "ona" }], 1, buildRowFromDef)).filter(Boolean);
    case "specials": return (await parallelLimit([{ id: "specials", title: "Especiales", builder: "catalog", ref: "especial" }], 1, buildRowFromDef)).filter(Boolean);
    case "genres":   return buildGenreRows();
    default:         return [];
  }
}
async function buildHeroes(rows, max = 5) {
  const heroes = [], seen = new Set();
  for (const row of rows.slice(0, 5)) {
    for (const it of row.items) {
      if (heroes.length >= max) break;
      const img = it.backdrop || it.poster;
      if (!img || seen.has(it.id) || !/^https?:/.test(img)) continue;
      seen.add(it.id);
      const h = { ref: it.ref || it.id, title: it.title, image: img, kind: it.kind };
      if (it.overview) h.text = String(it.overview).slice(0, 280);
      if (it.year) h.year = it.year;
      if (it.badges) h.badges = it.badges;
      heroes.push(h);
    }
    if (heroes.length >= max) break;
  }
  return heroes;
}
async function buildScreenRows(tab) {
  const rows = await rowsForTab(tab);
  return withVerifiedBackdrops(rows);
}

// ---------- Arte Numérico Kawaii ----------
const SIZES = [16, 24, 32, 40, 48, 64, 80, 96, 120, 160, 200, 240, 320, 400, 480, 560, 640];
const snap = (n) => SIZES.find((x) => x >= n) || SIZES[SIZES.length - 1];

const NUMBERS = [
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAACc0lEQVR42u3aa1LCMBAH8D48AIM9AKMcwAcHEFnAA1ThADh6AHwcQCXHdpoWaNMm2X+q44yz+cxvNs1uOg3ZKOozkug3x3BCNLsaBNl4THrMRiG6wkQ06oNpBk8+odq4RfWkUPP7xzxk7qeFeVBKqdccDh4XeKX0+MrR4BkRLVQ1vohoii7Z+16rDRGB2VoesA4+gkLPj6F18CmUrXUNq09g1dMidB2rHf/B4yL0c0OrnGgQkK1qbLnLpgvFCK0+iC5CsnVYtpuAQjlmfMoNvVKBup0tRLcKBdGnHdli685ssXVmCc3S3dni6s5C4erWtoa0JVs8bSkUnu7a1nxtzRZHWwuFpe3ZYmh7oXB097Zm6sSRLb8e2wvFrxNXtrw6c2XLqyee0E4d+0I7depecI/OXGXm1WPfxJ3aWaQ+HXsf26MX4TrxLppLp0R3AbrfyeIv9Y+sWpfe9cr3CqpU8wtrydcTc5fs8iW0x9bGhyWgT4wH3xGiE2OLbiAdtQ8SiB43Pjk2oE7rv38hUOtPltVx3qDODme/V8J1XB5aH6pDK6j1kx8PzKhuHNaHsC7nXv7PkMC6/idFgK79QRKkHS+b//VGFi1atGjRokWLFi1atGjRokWLFi1atGjRokX/J20b7QvST+C+pH0Zz+1A06N1vbrldr9F5VVds41ggzQstq5Xid31V16vLo1rohmQSmPZtlCPaWw0y+TIoukHXzTyRUhrbtoInkOPXU79cLe7JaRWqqnvub7ZxXqKdXfU/Empt0cCG2uj5v0oHLrqCtuPS3zz92iF3jc0axzUQz4sL3evQt8xw/Prs8GvvL56vhW/AZveFvYaNvu/AAAAAElFTkSuQmCC", "122:198"],
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAAEc0lEQVR42u1aa3LiMAwmYQ+QQg6QbnMASnOALjHQA4S2B0gLB6AdDkAex97Jw8QPyZFDO9PZjf4m31j6JEuWrcnkGnEn3yPO7wfGGIuXt541dlZDW1na4Z2QyWKDn0VMlfiWCr5jkNzTwJ3Wu91ul9jB+crP+7KW4vONDm/Bz6eykyIlwuf1b+t9KctnY0DQE3r1T5tTqUpRw2Oz42pXbUpAGvjKBPZRMDf+vkdvBMxX94x6r0tUcqPu0+rrAUeXmYF3p1r6pTRJii8+NxktmB6gS5/M6Fr3GPPWtuyTSvcFQvipF53Dlk9JSzeLB9CuXp8I6GrxP1CYvZQlcXGIsxMJnQO8RTSrK0k03qY9Mar63NM4I4LLQlOdMfZKRZdHRXWXzBnnzZMZ35R0UVSPbBRXVXesFG9Yl/y1tgDXrAeiv7Y26CpaH0WzD1boTDC8MtsKXPksFsyGy8f7ju32mM+4x38x9gQt0FQ+cNenncdD0Ns5r/prgJNzlyIiyNt5d+YAVu9oc0Bvp8KRZQN63EBa1pyU2lPbAUoRHk5awk9ZM3jxlEebD5CWdQcFF1z8yEkPgY9ivQLrW8ZjNdQpl5N2yMA/VtxhgF5C9nCBvFXwWAXQiVwvQkB17jIdnSu1asrABTwYfVbzPcB6iqKlzd+q/qRTE8CcJ2qRBcLx3Dpc83ehVUlX3wocrcVarh8PdI/zcJmqOfGs13c9HvP2J02tVC/Q+l7gaLUWFMBpVN+HhRCqT7JFMXAmwtC+rHoKH2u2CFreBdC5pPplg6Ar1bvMl0CHcMeA9oX9n0LnMQBdilm1bWWa9iGwQjf9CHt+f8NaFxAdC3WwE88S3TQVhobR0Su8GBXzC3iFdEuYvyX4Emt4jOimZceadD3Oc9Wxzo1naBJfe9Dmjv4wHB2huYVyB6LnNQu0IacSxMfzOc3sV6z8UxTXSnBiasVVf6E1tP8WzVS/KZzhZ4degTrUjBpqYK92pgYL2KulxGBxwV6N6jCwvy2oDgO7eirlcH97JlIO97dHGmkwZ/q5yIIzMmnwTUhGIw25E0hpkYbcCTCS2QhnOc1s5B7lSDMbuT1KSN5GOMsZaYsgnKWkrIRwVjBSkCOcZSR/OThnq6s4W4yc/T+ceSNn/x5nm5/F2fnHcxaNnI2cjZyNnOmcwW9KI2cjZyNnBs4AUQeMDJyBckvljPUOGBk4wyQgcYZJ3MvZOyw7WXeX2T1/y0M2vu07cA1fmDnreQCP7WcduHxcaA/tRgYuiz8OGRmQLy5cy5EB+dJkOkDx7p7Kh9/OCYMDC+QhlyDtpWY0xOzL3X1kO3AgvVlYzll8Dbp9qxnmsAZ97YzotZpfw9pAj7X+DodFS3v97g/ZoPUWfWwer7bDdkkAv20Tk4s3YKBIeSyOhqh+eSz2iVNzcGF37fN5Xdi9blrQLr18CC+fU2R4B5VPsQY377h7qu3Fm/zoOmf2EigDtVay0oZ5LUQe73WvAU8mro3yK/3wObt7oMny5ovm46/LqX8B2uy51b0NBmsAAAAASUVORK5CYII=", "122:198"],
  ["data:image/png;base64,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", "122:198"],
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAAD50lEQVR42u2aW1bbQAyGkzgLSNssIBQvgIsXQIgCLMBcFhAoCzA0CyjOLLvHNo4vkUa/xvSlJ/PUh35n5h/9UoRHo9GQNRn98zU+TYhWJ4HnS6hc17MBMNHKjo/3MNG1mZ5Ta51Zz11S64fnNOTscQH9cs65t+JfS5vqAnl1rsZXZtWP7nNlVuUJ0U0Nu11qu/ZJc+56cwM9JVo3sNsR0cJ047ct2m2IrnC6e3DnPizCC9lt2OWWmE3bN14uy7XFRE9dekM0Mxht26Uz/NKjbryM9LwXL+fcH9yryYFsA83INtCMbAPNyDbQSc+mJvrApib60KYWOia6C6eJkQ3TEyZeOD3nZMM0Y1Oc5myK0xErG6U5m+I0LxukBdkgHbHxQmnWpjDN2hSl2eyE6akgG6Ml2RgtyYZoPjtRWrApSAs2xWjJphgdibIRWpaN0LJsgPbIBmgpOzFatClEizZFaDE7IXrqka3TsRwvnR77ZKu0x6YA7bEpQCc+2Rrts6lO+2VrtF+2Rie+eGm016Yq7bWpSvuyU6fJL9tPa7L9tCbbT3uzU6MVmyq0YlOFVmyq0Ikm20frsn20LttH67J9tJKdfpq16StKszaFaS47c5jmsjNDabbF26A09wfYjlCas+kHSrM2zVCatWmK0pxNd4TSvGyQZmVvUJpt8VKUZm1KKE385xGMZrNzg9JsdhJKS7Ixms1OlJ7wNgVpwaYgLdgUo4XsBGkhOymBaEn2HKIF2St274tvWHbyuvuPNpFkU4HuPnyINpXoDi5lp0y3vsGL2emhm2/RaovXC+VzZ3O1xeuv99bmY9Jbht56azYHeh32VmZor+O4eJ6BLR6/+RJs8Zj18flwMgmQXWXgrIr2rZ0ujr6oLu0pgM6q96Y4RHYpfFldeQBcxGxZJtg6hN5VbgukXRUyW4J16aHv30NPPuTWAiPW0NvweMfmylKXx6vK53dhWXKmfMnzrLTKsUlQdcjrh9GgypTVRTUOOHpRWq7qimy+9bf9z0FRFtdb89ar1tu+6ezFC/6+ASlHGm62Nrh5TC5nGuj+hVu9G8lfXu7L/33eHWoQlvD73X5D/2GmOw/Rp0b6vFthTk30wZjN90uYvgDf7qdKpzmsph7pI32kj/SR/j9o9bfkKXgSi6ENU2BFO3UXPL9WdDS3Bw0mTI/7rf/ONLDY72Fz07Bk/6NCZpoS7f9ln5rGPKPu0XMyXFrVyT124mUaUI3bm+fW4dio1QGX/enCZPVinvihgjf2meJyoPjmt3PvKZm37gwzB4wzR216YU7yuIHPA2pEPATeN9CBA+ij8c/Ly5PZV9e9YTX1L3BFm7pGbht/AAAAAElFTkSuQmCC", "122:198"],
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAAFHElEQVR42uVa7XniMAwmpQPAlQEozQBcywCFCNoB0pYBAscAlGaAkmTsezBfiSTbkuHufpz/wvtIcmzp1Su3Wpesm/8UjVfUdS8n9gE8K7m3hzEC/5p0LJYlYIAJj5aBAcYcuAfS1Wf8Nj+8Ld0rtfhuTP+qfOuTNW5Mr6pKBCfG2wDwUUlWBgD4q8UAUxG4KgBgSB2fy9A748j1GwAQgo3xJvoW4EWKrlK867HcceP6EJ/SXIze4tMq3vFD4BO05TM5ugRI0JbLN62qLkOnzU/WBnj9a+jsyrbn4ejbv4lGX0yHxmdNh8bnvCfLaYe1BngOR+P7rUIXOC2q0Guc12JFcigBha1CZ8CktVz+uXBClqM3QItBTLL5F7s2C0M/aOFnorOt4SXoScuLTu20qUPRUymagpliYEM/MoSLRQ/oumfJGodOxPSUokGOZsqYCH0Nhs3anoSjSwWallAZ+t/3JdTzwkLDLejXcHQ7EH2NuKntLc7ZbvQ8HH0biL5G3KztYTj6W4GmBViGvkbcrO1+OHoN0O8OHp4sOdhTgNe1AvB0fwna3rHL0AD3KnQmFQxY6kDLd2L9Bmzxf1t+VdXXZvFmL7029KLWx5cLN5yim9tQpG61w9cJLhxwQR9ZGPjPQPQB3g9E79WOSSh6Dx9KyreVHSfB6DLlNk7cfZud64SizdUbewuwq6vAxhW9O2NcgTYb1wlFm7ZkGIze0d9J4J4fjHfC1Ra4SOlZ4+OqUpkKfFFjbQONm/dXletYMFEEXiLXI1C5niHXRyqVaosOzE7IzVWud5CkOVPteh+r3yrl4RkLwbPgwI1xLPeUm10ZtQROVOgpk7+nv6R6bEPELo8E4F0QuNn2+lc7s4cPQeDmm8+abh/WnLtniUO9L+qUZcqmCJTW787w4jCY6Q5GvO8ZLcbmn+/5kaiYihXFwJ3iNa2mbVYYibnIv5nOI+ZUlYiLfMv0a7VJUY1e9Zg7UHA04jSlqjPDiLn9Jass7DcJsdIe4zr9ZGZ1B0+DLh1o5PSkd4S9w4jueiZvPXo08LW85WIytqJhi+gkR9Pm0kKnQdNCp5EWemTTNejbS2UNKgZpJBVOSrruDPqPiGAC8e/Hk7Xf9aKPeYVtOH3oc1LiWj6Gizbijp0Dbo/4d+dSuDkhqkRZdze/frP47pbQesd6sy8jY9UtiWqz70+u6aI3tHa/G+PrjNf27dmhMb4uCfu3ZKYhO75ek8alTQ/LOSuilFkS15mMfEbjHzOGjs1pPu+fflzhxsVXibJTdPhH7DpXBU9jyYj8iFwHVwWmV2DbYP93zurPXoHzefMwD2YInNUOu431DK3DUMPXHs8Xn2NcffsoNfOwvTN14NBypsmOcessd+V6N8CPzqUMu802Yyd2/+Fm9zeWhkbWWUTWLtTV1XRq51jeCJLGItbN7U3Y4/oNnKnQjYaqrXhYQx/XaB71MP1UrHskkjWZns71y5SDb8zs44uUJo3oQd9SKZ9SJbTEzuR7NmbawJX0Y3OyptB4ytGiWGh8y7IiqeKS8uNlmfFPy4tDkXFOjXVUHCbRTmz835ehCqvpvfGZb8v40cHR+ItHEkxcPZtr3z9tY4c6R8+1U4eG79PcDnZ37IamT1e6aQtuET74JzXeHurQnrw3vd+kIvAhdIDpMhdPuBpd2YlvLPOq/NosFyAHW98VJ0KBhH1ZLAW3Wi36JPpR0/P+GHmf47jxD6Ng7ElxGnS7Qdg//0rkN3gCwtjrUSyOAAAAAElFTkSuQmCC", "122:198"],
  ["data:image/png;base64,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", "122:198"],
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAACLElEQVR42u2aXVLCMBRGg7AAZFgAYBeAyAKEfhUXwCgLQGEBjHYBYLNsJ00rqfQn93bUB+/33DNJTm6SPlyl2uTqn9JOrn1Twg7m8E04/sZ2AlAyK9I0GLh14SGomTriQU+/OO/o1TMva/P5ojD0s/ZOsnUHD2iw1np7HrwD4IEE62QNhJbuAtjTaH0CMMonThxaa73Op84YWusjsMyMR2RYJwCyZdMnnk59ZKt0w6APtloDzrJT6/dKqTkQM+gPK30OMGCjbZluWPT7tLa1ytuwMx39Cd3eGnPHsv3m19qidZ33gBWD3tozxjvf5oT2s0txz1Ee5vfaiqM8vZnMwuln9JTfildglPrh6yE0b8mGpzx7DrBjKVe2WIGn3XtNqpTng9fmoUq514/Hqkp5+ow2/TBtKpX74PtK5Ra/qaXjauUZP5hU5PIYucqbfmUblNen26C8PsMm5bUJGpXXZe6hvDIdUS7KRbkoF+WiXJSLclEuykW5KBflolyUi3JRLspFuSgX5aJclItyUS7KRbkoP6fXSvmwlfIS2l+52e6YrbyEJigvoQnKS2iC8hJrBOUlR4yg3FTLI1v5ZaVSlF+26RwJytMWwPibtKk/HRS1JSAoT6VHxVrxl2bbdPYlTY3+F1tUaKicUuih0zBqVg0K7Darmk5Q2sSzPpunWCdv62IHrf/gXyEOXWwQDvtU2u0RGpFhp8lnrBjJmnzCkeLlenI3G6sfTrvu9U+nZ59JxlcgsQAAAABJRU5ErkJggg==", "122:198"],
  ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAHoAAADGBAMAAADvf4nZAAAAG1BMVEUAAACKWnWKWnWKWnWKWnVrRlxNMkQuHisPChK9ouw6AAAACXRSTlMAQIC///////8trPVxAAAFSUlEQVR42uVa63niOhDlVQCwFACJCyCBAi5Yhi3ASSgACAVwEwoAW2Xfzw/A9pyRRmizf65+hhzmKc2ZYVotn9P5n6LNZzAYPIp8mqnszJ76ztj2XN3PqyN+qGonnLgIDlTzvD6m9fUs+67gt/1+/3aDy9Cl2u8nXZzvXfGHFzk4Ouj7+Yql8F+FYF07aSF+bM3c/N8+dfP8mwfO5rncYx9aY/jCDO5yYK23dt0z0SsI1mlsC1vmsuikGbhFeJ4nB82di1n4SCm11vzJTJ+yojPVTgZ0kkXN5HCT6EL4mHd4dDKiEz7mWZpttLYK73M+iyzgXPiUU3xtQ2fCl5ziByv6wqgeCBQvEu4fHOyNHZ2pHuJgnwToBKo+Yi9X48TI63OZ4lofQcK0hYrnqocgXpEInHu9T81ey9CZ16c02hshGhguNjtPt/BRs5HhPbnZecTHTadtxOhj020BvF9fcb0a3g1fNDPthIsP+NakeceR0y5l2T8At4WNPF0h5+SHfqKUagRsjfWGwuN6yLpK/UaiwxkUvq2HDAQsKYpWXtpO5pCBgB3LjEKv/Ln+tgX0++NrUAOqelIP+FwpNpm7NJoEHdFgL9nrl9bThX79+f719Opb0ZWg9Gg468lGHVNJiC5NpRoaJGolGTvoUxs6rHwaUc1MaV7zC4/+Ax2VRTbNpe1fk23xGvS5Hzo0fBpb4h3LswXnuTRTAbry+Izc71jlhs7Js9VA03y484u29XWg6OySTYbPs9fJyPoygVdxW+lg1+YyOKIv8rmCPphf5B59s9M7OLIUcBDSiuroo379mqwQIS3OSZvSHD4+Wu/2nyedfu0+QAUOm4RLTFua4WaYh4GpLgSshznnZnswAuVfTlS7Um4PiEdxFRzMVrQ1kBp+oS1ZIDf8SHsqB8Nj2ge7dRakIiip4RfUiQZShr5FrWRPqHoK2/+OUPUL10mK0VPkNXEfukQtsNjnRPVAnC0pnXtIe/cyU8PHevfrHRs3r5jT/V48Euw78X8k0XC6BS5taJ7qi0cuGLpmHSfFmz10z03xxvMSuPTP5GlzNLtuuKvZ9bet55JoxPDApYgRw3Ed2b1/ZvcGlv+K4biG5e13VMz9N5pv/xFpqVIm6NOb2xBhqpE9NBO/0SbQKVYIE0ObjlenA6LYEA0sv7EPQFIzq8P28HmmZk+TAbL8RlUBQb7U7v8vkMnXiQ1ievWJbRtMea8hAwFLG9UGTZjLkIGAJXSYg6YafRywIxhibXDIADcndA7MLM/F/4BwkzrXhU0TRqekUIGLdCnShSZLQkeelEOz6AvlNZRDJze0beqIuslSQTgXGFNq8VuO7kunA3NzZ29Bq59Hs7MF21zAhPadt/hq7uO1uSfaL1t8MtXvlnjfUI/Xwe9l8nsV/V5kv2rgV4n8qqBfBfar/izzqAabZx4c61lWli941sMyrpf7tgrPuHi2F04GT3ML2/NjmgaWy3G96kXCDHtrYKnV1gKz+/T6+9i7md1znUVB0T8tnQXb1aTf+2/7xMaro/Ls5vw6Sb8u1q+D9uze/SYHflMLv4mJ57TGb1LkN6XynJD5Tec8J4MdmfD8xenjjbuNKFMWzCZVJHE4XmiSCD+yy1QdJdrEYnapcuErq8teTBtoH+Z7zW+g5TE3wPP3fWrZ0DyYwEvbwiHjucS+Lhmw8ESyqhkwm5Y70ZZpuZy6qotPYuGKaqesuxXx5YaofcmzAldv5a9r1+3YULRbO1TwhGNZf9fx2epttVrPBOyykNwUv3Rdph7ObtjZ5JH+dpD/itxv/dTx67//A4PQhxCh1koOAAAAAElFTkSuQmCC", "122:198"],
  ["data:image/png;base64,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", "122:198"],
  ["data:image/png;base64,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", "240:198"]
];

function numberArt(n) {
  const a = NUMBERS[Math.trunc(Number(n)) - 1];
  return a ? { url: a[0], aspect: a[1] } : null;
}

function top10Node(items) {
  const h = 160;
  const numH = snap(h * 0.75);
  const posterW = Math.round(h * 2 / 3);
  const cell = (c, i) => {
    const art = numberArt(i + 1);
    const numW = art ? Math.round(numH * art.aspect.split(":")[0] / art.aspect.split(":")[1]) : numH;
    const lap = Math.round(numW * 0.45);
    const num = art ? { type: "Image", key: "topN-" + c.id, url: art.url, aspect: art.aspect, fit: "contain", h: numH, w: snap(numW), alt: String(i + 1), altEn: String(i + 1), positioned: { left: 0, bottom: 0 } } : { type: "Text", key: "topN-" + c.id, style: "hero", bold: true, color: "muted", text: String(i + 1), textEn: String(i + 1), positioned: { left: 0, bottom: 0 } };
    const poster = c.poster || c.backdrop ? [{ type: "Image", key: "topPoster-" + c.id, url: c.poster || c.backdrop, aspect: "2:3", fit: "cover", h, w: snap(posterW), radius: "medium", alt: c.title, altEn: c.title, positioned: { left: numW - lap, top: 0 } }] : [];
    return { type: "Stack", key: "top-" + c.id, w: snap(numW - lap + posterW), h, onTap: { go: { title: { ref: c.ref, kind: c.kind, title: c.title } } }, children: [...poster, num] };
  };
  return { type: "Column", key: "top10", gap: 8, children: [
    { type: "Text", key: "top10Title", style: "h5", bold: true, text: "Top 10 de la semana", textEn: "This week's Top 10" },
    { type: "SingleChildScrollView", key: "top10Row", direction: "horizontal", gap: 16, children: items.map(cell) }
  ] };
}

// ---------- Render tree ----------
const SCRIM_DOWN = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABAAAAABACAMAAACz1PXOAAAAilBMVEUPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChJESyNlAAAALnRSTlMABgwRFx0jKC40OkBFS1FXXWJobnR5f4WLkZacoqits7m/xcrQ1tzi5+3z+f7/wVStEAAAAN5JREFUeNrt1As2QgEABcDbo4SE/EL+Esr+t9c2nHNnFjEJ0GsE1MoA1MoBUCuHQK2MgVqZALVyBNTKFKiVY6BWToBaOQVqZQbUyhlQK3OgVs6BWrkAauUSqJUFUCtXQK1cA7VyA9TKLVArd0CtLIFauQdq5QGolUegVlZArTwBtfIM1MoLUCuvQK28AbXyDtTKB1Arn0CtrIFa+QJqZQPUyjdQKz9ArfwCtbIFamUH1MofUGsIUEsAIABAAIAAAAEAAgAEAAgAEAAgAEAAgAAAAQACAAQACAAQAPCP7AGUwi0VwR7qHwAAAABJRU5ErkJggg==";

const HERO_H     = 480;
const HERO_SCRIM = 240;
const HERO_PAD   = 20;

function wordmark() { return { type: "Text", key: "wordmark", style: "h5", bold: true, color: "primary", text: "AnimeAV1", textEn: "AnimeAV1" }; }
function iconButton(key, icon, es, en, onPressed) {
  return { type: "IconButton", key, icon, labelText: es, labelTextEn: en, tooltip: es, tooltipEn: en, onPressed };
}
function appBar(tab, isSettings) {
  let backPress;
  if (isSettings) backPress = { route: { pop: true } };
  else if (tab === "home") backPress = { go: { close: true } };
  else backPress = "tab.home";
  return {
    type: "AppBar",
    mergeWithKinoBar: true, dense: true, divider: false,
    leading: {
      type: "IconButton", key: "backBtn", icon: "arrow_back",
      labelText: (tab === "home" && !isSettings) ? "Cerrar" : "Atrás",
      labelTextEn: (tab === "home" && !isSettings) ? "Close" : "Back",
      onPressed: backPress,
    },
    title: wordmark(),
    actions: [
      iconButton("searchBtn", "search", "Buscar", "Search", { go: { search: { q: "" } } }),
      iconButton("refreshBtn", "refresh", "Recargar", "Reload", "refreshCatalog"),
      iconButton("settingsBtn", "settings", "Ajustes", "Settings", "openSettings"),
    ],
  };
}
function tabsNode(tab) {
  return {
    type: "TabBar",
    key: "mainTabs",
    onChanged: "tab",
    value: tab,
    divider: true,
    tabs: TABS.map((t) => ({ value: t.id, label: t.label, labelEn: t.labelEn })),
  };
}
function heroSlide(h, i) {
  const titleGo = { go: { title: { ref: h.ref, kind: h.kind, title: h.title } } };
  const playGo  = { go: { play:  { ref: h.ref, kind: h.kind, title: h.title } } };

  const textCol = [
    { type: "Text", key: `stitle-${i}`, style: "h1", bold: true, maxLines: 2,
      text: h.title, textEn: h.title },
  ];
  if (h.text) textCol.push({
    type: "Text", key: `sdesc-${i}`, style: "caption", color: "muted", maxLines: 2,
    text: String(h.text).slice(0, 200), textEn: String(h.text).slice(0, 200),
  });
  textCol.push({
    type: "Row", key: `sbtns-${i}`, gap: 8, children: [
      { type: "ElevatedButton", key: `splay-${i}`, flex: 1, icon: "play",
        labelText: "Ver ahora", labelTextEn: "Watch now", onPressed: playGo },
      { type: "TextButton", key: `sinfo-${i}`,
        labelText: "Más info", labelTextEn: "More info", onPressed: titleGo },
    ],
  });

  return {
    type: "Stack",
    key: `slide-${i}`,
    h: HERO_H,
    onTap: titleGo,
    children: [
      { type: "Image", key: `simg-${i}`, url: h.image, fit: "cover",
        h: HERO_H, alt: h.title, altEn: h.title,
        positioned: { top: 0, left: 0, right: 0, bottom: 0 } },
      { type: "Image", key: `sscr-${i}`, url: SCRIM_DOWN, fit: "cover",
        h: HERO_SCRIM, alt: "", altEn: "",
        positioned: { left: 0, right: 0, bottom: 0, height: HERO_SCRIM } },
      { type: "Column", key: `stxt-${i}`, gap: 12,
        positioned: { left: HERO_PAD, right: HERO_PAD, bottom: HERO_PAD },
        children: textCol },
    ],
  };
}
function heroCarousel(heroes) {
  if (heroes.length === 0) return { type: "Spacer", key: "heroGap", h: 56 };
  const slides = heroes.map((h, i) => heroSlide(h, i));
  if (slides.length === 1) return slides[0];
  return { type: "PageView", key: "hero", autoPlayMs: 6000, h: HERO_H, children: slides };
}
function railNode(row) {
  if (row.id === "top_week") {
    return top10Node(row.items);
  }
  const rail = { type: "titleRail", key: `rail-${row.id}`, title: row.title, titleEn: row.titleEn || row.title, items: row.items };
  if (row.ref) rail.ref = row.ref;
  return rail;
}
function errorTree(tab, err) {
  const msg = (err && (err.message || err.code)) || "Error de carga";
  return { type: "Scaffold", appBar: appBar(tab), onBack: tab !== "home" ? { state: { tab: "home" } } : { go: { close: true } },
    body: { type: "Column", key: "main", children: [
      tabsNode(tab),
      { type: "MaterialBanner", key: "err", role: "error", text: `No pudimos cargar "${tab}".`, textEn: `We couldn't load "${tab}".`, action: { label: "Reintentar", labelEn: "Retry", onTap: "retry" } },
      { type: "Text", key: "errmsg", style: "caption", color: "muted", text: msg, textEn: msg, padding: 16 },
    ] } };
}
function fullTree(tab, rows, heroes) {
  return { type: "Scaffold", appBar: appBar(tab), onBack: tab !== "home" ? { state: { tab: "home" } } : { go: { close: true } },
    body: { type: "Column", key: "main", children: [
      tabsNode(tab),
      { type: "SingleChildScrollView", key: "scroll", flex: 1, children: [
        heroCarousel(heroes),
        { type: "Column", key: "rows", gap: 24, padding: { start: 16, end: 16, bottom: 32 }, children: rows.map(railNode) },
      ] },
    ] } };
}
function settingsTree() {
  return { type: "Scaffold", appBar: appBar("home", true), onBack: { route: { pop: true } },
    body: { type: "SingleChildScrollView", key: "settings-scroll", children: [
      { type: "Column", key: "settings-col", padding: 24, gap: 16, children: [{ type: "settings", key: "form" }] },
    ] } };
}

// ---------- SCREEN ----------
function validTab(id) { return TABS.some((t) => t.id === id) ? id : "home"; }

export async function screen(ctx) {
  const c = ctx || {};
  const st = c.state || {};
  const route = c.route || {};
  if (route.name === "settings") return settingsTree();
  const tab = validTab(st.tab || (route.args && route.args.tab) || "home");
  try {
    const rows = await buildScreenRows(tab);
    if (!rows || rows.length === 0) return errorTree(tab, new Error("Sin resultados para " + tab));
    const heroes = await buildHeroes(rows, tab === "calendar" ? 3 : 5);
    return fullTree(tab, rows, heroes);
  } catch (e) {
    log("screen error:", e?.message);
    return errorTree(tab, e);
  }
}
export async function section(arg) { return screen(arg); }
export async function home() {
  const rows = await buildScreenRows("home");
  if (rows.length === 0) throw kino.error("unavailable", "home: no rows");
  return rows;
}

// ---------- SCREEN EVENT ----------
export async function screenEvent(ev) {
  const e = ev || {};
  const n = String(e.name || "");
  const s = e.state || {};
  const current = validTab(s.tab || "home");

  if (DEBUG) log("screenEvent:", n, "| current:", current, "| value:", e.value);

  if (n === "tab" || n === "nav") {
    const target = validTab(e.value || "home");
    if (target === current) return null;
    return { state: { ...s, tab: target } };
  }
  if (n.startsWith("tab.")) {
    const target = validTab(n.slice(4));
    if (target === current) return null;
    return { state: { ...s, tab: target } };
  }
  if (n === "refreshCatalog" || n === "retry") {
    clearInMemoryCaches();
    return { state: { ...s, _r: Date.now() } };
  }
  if (n === "openSettings") return { route: { push: "settings" } };
  return null;
}

// ---------- BROWSE ----------
async function calendarBrowse(ref) {
  const slug = ref.replace("cal_", "");
  let media;
  if (slug === "mi_lista") {
    const rawIds = await getCalFollows();
    const ids = rawIds.map((x) => parseInt(x, 10)).filter(Number.isInteger);
    if (ids.length === 0) return { items: [] };
    const query = `query ($ids: [Int]) { Page(page: 1, perPage: 50) { media(id_in: $ids, type: ANIME) { ${ANILIST_FRAGMENT} } } }`;
    const data = await anilistQuery(query, { ids });
    media = data.Page?.media || [];
  } else if (slug === "hoy") {
    media = filterByDay(await fetchCalWeek(), new Date().getDay());
  } else {
    const day = CAL_WEEK.find((d) => d.slug === slug);
    if (!day) throw kino.error("not_found", "Día inválido: " + slug);
    media = filterByDay(await fetchCalWeek(), day.dayIdx);
  }
  return { items: (await Promise.all(media.map(toCalendarItem))).slice(0, PAGE_LIMIT) };
}
export async function browse(ref, cursor) {
  const r = String(ref);
  if (r.startsWith("cal_")) return calendarBrowse(r);
  if (r === "top_week") return { items: (await fetchTopWeek()).slice(0, PAGE_LIMIT) };
  const page = Math.max(1, parseInt(cursor, 10) || 1);
  let res;
  if (r === "eps") {
    const d = await loadHome();
    return { items: dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean)).slice(0, PAGE_LIMIT) };
  }
  if (r === "serie") {
    res = await loadCatalog({}, page);
    res.items = res.raw.filter((m) => !isMovie(m)).map(toItem);
  } else {
    const p = await paramsFor(r);
    if (!p) throw kino.error("unavailable", "browse: filter not supported " + r);
    res = await loadCatalog(p, page);
  }
  return { items: dedupe(res.items).slice(0, PAGE_LIMIT), next: page < res.totalPages ? String(page + 1) : undefined };
}