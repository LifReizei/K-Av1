// AnimeAV1 Revamp — v4.0.4
// API v37. FIX screenEvent devuelve árbol (no {state}); fetchTopWeek robusto con timeout duro.

const BASE = "https://animeav1.com";
const CDN  = "https://cdn.animeav1.com";
const ANILIST_URL = "https://graphql.anilist.co";
const BROWSER_UA  = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const SEARCH_PAGES       = 3;
const HOME_ROW_LIMIT     = 20;
const TOP_LIMIT          = 10;
const TOP_SAMPLE         = 12;
const TOP_BUDGET_MS      = 8000;
const TOP_PER_REQ_MS     = 2000;
const TOP_CONCURRENCY    = 6;
const PAGE_LIMIT         = 50;
const RESOLVE_BUDGET_MS  = 20000;
const COMMENT_TIMEOUT_MS = 2500;
const CACHE_TTL_MS       = 30 * 60 * 1000;
const TOP_CACHE_TTL_MS   = 30 * 60 * 1000;
const DEBUG = false;

function log(...args) { if (!DEBUG) return; try { kino.log("[animeav1]", ...args); } catch (_) {} }

// ---------------------------------------------------------------------------------------------
// Config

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

// ---------------------------------------------------------------------------------------------
// Cachés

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

// ---------------------------------------------------------------------------------------------
// Persistencia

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

// ---------------------------------------------------------------------------------------------
// SvelteKit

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

// ---------------------------------------------------------------------------------------------
// Items

function isMovie(media) {
  const c = media.category || {};
  return c.slug === "pelicula" || c.malId === "Movie";
}
function toItem(media) {
  const id = String(media.id);
  const movie = isMovie(media);
  const item = {
    id, ref: media.slug, title: media.title,
    kind: movie ? "movie" : "series",
    poster: `${CDN}/covers/${id}.jpg`,
    backdrop: `${CDN}/backdrops/${id}.jpg`,
    genres: ["Anime"],
  };
  if (media.synopsis) item.overview = String(media.synopsis).trim();
  const year = String(media.startDate || "").slice(0, 4);
  if (/^\d{4}$/.test(year)) item.year = year;
  return item;
}

// ---------------------------------------------------------------------------------------------
// Search

async function searchOnce(q) {
  const enc = encodeURIComponent(q).replace(/%20/g, "+");
  const first = await loadSearch(enc, 1);
  const items = [...first.items];
  const pages = Math.min(first.totalPages, SEARCH_PAGES);
  for (let p = 2; p <= pages; p++) {
    try { items.push(...(await loadSearch(enc, p)).items); } catch (_) { break; }
  }
  return items;
}
async function loadSearch(enc, page) {
  const r = await kino.fetch(`${BASE}/catalogo/__data.json?search=${enc}` + (page > 1 ? `&page=${page}` : ""), { headers: { Accept: "application/json" } });
  if (r.status === 429) throw kino.error("rate_limited", "search: HTTP 429");
  if (!r.ok) throw kino.error("unavailable", "search: HTTP " + r.status);
  const body = await r.json();
  const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
  const data = nodes.length ? unflatten(nodes[nodes.length - 1].data) : {};
  return {
    items: (data.results || []).filter((m) => m?.id != null && m.slug && m.title).map(toItem),
    totalPages: data.pagination?.totalPages || 1,
  };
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

// ---------------------------------------------------------------------------------------------
// Episodes (unificado "Episodio N")

function deriveSeasonAndNumber(e) {
  const orig = Number(e?.number);
  if (!Number.isInteger(orig) || orig < 1) return null;
  if (e.season) return { season: Number(e.season), number: orig, original: orig };
  if (orig >= 100) {
    const s = Math.floor(orig / 100);
    const n = orig % 100 === 0 ? 100 : orig % 100;
    return { season: s, number: n, original: orig };
  }
  return { season: 1, number: orig, original: orig };
}
function findTargetEpisode(list, seasonNum, episodeNum) {
  if (Number.isInteger(seasonNum) && Number.isInteger(episodeNum)) {
    for (const e of list) {
      const d = deriveSeasonAndNumber(e);
      if (d && d.season === seasonNum && d.number === episodeNum) return e;
    }
    return null;
  }
  if (Number.isInteger(episodeNum)) {
    for (const e of list) {
      const d = deriveSeasonAndNumber(e);
      if (d && d.number === episodeNum) return e;
    }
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
    seasonsMap.get(d.season).push({
      season: d.season, number: d.number, originalNumber: d.original,
      ref: `${slug}/${d.season}/${d.number}`,
      title: `Episodio ${d.number}`,
      overview: e.synopsis || null,
      still: `${CDN}/screenshots/${id}/${d.original}.jpg`,
    });
  }
  const seasons = Array.from(seasonsMap.keys()).sort((a, b) => a - b).map((sNum) => ({
    seasonNumber: sNum, label: `Temporada ${sNum}`,
    episodes: seasonsMap.get(sNum).sort((a, b) => a.number - b.number),
  }));
  const allEpisodes = [];
  seasons.forEach((s) => allEpisodes.push(...s.episodes));
  return { series, seasons, episodes: allEpisodes, totalSeasons: seasons.length, totalEpisodes: allEpisodes.length };
}

// ---------------------------------------------------------------------------------------------
// Hosters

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
    if (source) {
      await checkHls(source, { "User-Agent": BROWSER_UA });
      return { url: source, mime: "application/vnd.apple.mpegurl", headers: { "User-Agent": BROWSER_UA }, expiresInSeconds: 3600 };
    }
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
  const get = async (u, h) => {
    const r = await kino.fetch(u, { headers: h, timeoutMs: 8000 });
    if (r.status !== 200 && r.status !== 206) throw new Error("checkHls HTTP " + r.status);
    return r;
  };
  const linesOf = (t) => String(t).split("\n").map((l) => l.trim()).filter(Boolean);
  let pu = url;
  let text = await (await get(pu, headers)).text();
  if (text.indexOf("#EXTM3U") === -1) throw new Error("checkHls: not playlist");
  let lines = linesOf(text);
  if (lines.some((l) => l.startsWith("#EXT-X-STREAM-INF"))) {
    const v = lines.find((l) => l.charAt(0) !== "#");
    if (!v) throw new Error("checkHls: empty master");
    pu = resolveUrl(pu, v);
    text = await (await get(pu, headers)).text();
    lines = linesOf(text);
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
    let tail = m[2];
    const cuts = m[3].match(/\d+/g) || [];
    for (let i = 0; i < cuts.length; i++) tail = tail.substring(Number(cuts[i]));
    const head = m[1];
    links.push((head.indexOf("//") === 0 ? "https:" : "") + head + tail);
  }
  if (links.length === 0) throw new Error("streamtape: no link");
  let lastErr;
  for (const link of links.slice(0, 3)) {
    try {
      await checkVideo(link, { "User-Agent": BROWSER_UA });
      return { url: link, mime: "video/mp4", headers: { "User-Agent": BROWSER_UA }, expiresInSeconds: 900 };
    } catch (e) { lastErr = e; }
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
      s[c*4]   = AES_M14[a0] ^ AES_M11[a1] ^ AES_M13[a2] ^ AES_M9[a3];
      s[c*4+1] = AES_M9[a0]  ^ AES_M14[a1] ^ AES_M11[a2] ^ AES_M13[a3];
      s[c*4+2] = AES_M13[a0] ^ AES_M9[a1]  ^ AES_M14[a2] ^ AES_M11[a3];
      s[c*4+3] = AES_M11[a0] ^ AES_M13[a1] ^ AES_M9[a2]  ^ AES_M14[a3];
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

// ---------------------------------------------------------------------------------------------
// Server preference

const SERVER_KEYS = { voe: "Voe", mp4upload: "MP4Upload", yourupload: "YourUpload", streamtape: "StreamTape", upnshare: "UPNShare" };
const RESOLVERS = { Voe: fromVoe, MP4Upload: fromMp4Upload, YourUpload: fromYourUpload, StreamTape: fromStreamTape, UPNShare: fromUpnShare };
const DEFAULT_ORDER = ["Voe", "UPNShare", "MP4Upload", "YourUpload", "StreamTape"];
const SERVER_ALIASES = {
  voe: "Voe", "voe.sx": "Voe", "voe-sx": "Voe",
  mp4upload: "MP4Upload", "mp4upload.com": "MP4Upload",
  upnshare: "UPNShare", "upnshare.com": "UPNShare", "upn.one": "UPNShare",
  yourupload: "YourUpload", "yourupload.com": "YourUpload",
  streamtape: "StreamTape", "streamtape.com": "StreamTape",
};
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
  switch (audio) {
    case "sub": return ["SUB"];
    case "dub": return ["DUB"];
    case "dub-sub": return ["DUB", "SUB"];
    default: return ["SUB", "DUB"];
  }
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

// ---------------------------------------------------------------------------------------------
// Resolve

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
  } else {
    target = (media.episodes || [])[0];
  }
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

// ---------------------------------------------------------------------------------------------
// Catalog helpers

const GENEROS = [
  ["accion","Acción"],["antropomorfico","Antropomórfico"],["artes-marciales","Artes Marciales"],
  ["aventura","Aventura"],["carreras","Carreras"],["ciencia-ficcion","Ciencia Ficción"],
  ["comedia","Comedia"],["deportes","Deportes"],["detectives","Detectives"],
  ["drama","Drama"],["ecchi","Ecchi"],["elenco-adulto","Elenco Adulto"],
  ["escolares","Escolares"],["espacial","Espacial"],["fantasia","Fantasía"],
  ["gore","Gore"],["gourmet","Gourmet"],["harem","Harem"],
  ["historico","Histórico"],["idols-hombre","Idols (Hombre)"],["idols-mujer","Idols (Mujer)"],
  ["infantil","Infantil"],["isekai","Isekai"],["josei","Josei"],
  ["juegos-estrategia","Juegos Estrategia"],["mahou-shoujo","Mahou Shoujo"],["mecha","Mecha"],
  ["militar","Militar"],["misterio","Misterio"],["mitologia","Mitología"],
  ["musica","Música"],["parodia","Parodia"],["psicologico","Psicológico"],
  ["recuentos-de-la-vida","Recuentos de la Vida"],["romance","Romance"],["samurai","Samurai"],
  ["seinen","Seinen"],["shoujo","Shoujo"],["shoujo-ai","Shoujo Ai"],
  ["shounen","Shounen"],["shounen-ai","Shounen Ai"],["sobrenatural","Sobrenatural"],
  ["superpoderes","Superpoderes"],["suspenso","Suspenso"],["terror","Terror"],["vampiros","Vampiros"],
];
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
const ORDER_CANDIDATES  = ["popular", "popularity", "views", "score", "rating"];
const STATUS_CANDIDATES = ["emision", "en-emision", "airing", "1"];
const MOVIE_CANDIDATES  = ["pelicula", "peliculas", "movie"];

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
  if (e.number != null) {
    it.badges = ["EP " + e.number];
    it.backdrop = `${CDN}/screenshots/${it.id}/${e.number}.jpg`;
  }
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
  return rows.map((row) => ({
    ...row,
    items: row.items.map((it) => ({ ...it, backdrop: it.poster || it.backdrop })),
  }));
}

// =============================================================================================
// Calendario AniList
// =============================================================================================

const ANILIST_FRAGMENT = `
  id title { romaji english native } description
  coverImage { extraLarge } bannerImage episodes
  nextAiringEpisode { episode airingAt }
  seasonYear format
`;
const CAL_WEEK = [
  { slug: "lunes",     name: "Lunes",     dayIdx: 1 },
  { slug: "martes",    name: "Martes",    dayIdx: 2 },
  { slug: "miercoles", name: "Miércoles", dayIdx: 3 },
  { slug: "jueves",    name: "Jueves",    dayIdx: 4 },
  { slug: "viernes",   name: "Viernes",   dayIdx: 5 },
  { slug: "sabado",    name: "Sábado",    dayIdx: 6 },
  { slug: "domingo",   name: "Domingo",   dayIdx: 0 },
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
  const item = {
    id: String(media.id), ref: `cal:${media.id}`, title, kind: "series",
    poster: media.coverImage?.extraLarge, backdrop: media.bannerImage || media.coverImage?.extraLarge,
  };
  if (media.description) item.overview = media.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
  if (media.seasonYear) item.year = String(media.seasonYear);
  if (media.nextAiringEpisode) {
    const d = new Date(media.nextAiringEpisode.airingAt * 1000);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    item.badges = [`Ep ${media.nextAiringEpisode.episode} · ${CAL_DAY_NAMES_SHORT[d.getDay()]} ${hh}:${mm}`];
  }
  return item;
}
async function calendarEpisodes(anilistId) {
  const idNum = parseInt(anilistId, 10);
  if (!Number.isInteger(idNum)) throw kino.error("not_found", "calendar: ID inválido");
  const gql = `query ($id: Int) { Media(id: $id) { ${ANILIST_FRAGMENT} } }`;
  const data = await anilistQuery(gql, { id: idNum });
  const media = data.Media;
  if (!media) throw kino.error("not_found", "Anime no encontrado en AniList");

  const title = media.title.romaji || media.title.english || media.title.native;
  const series = {
    title,
    poster: media.coverImage?.extraLarge,
    backdrop: media.bannerImage || media.coverImage?.extraLarge,
    overview: media.description ? media.description.replace(/<[^>]*>?/gm, "").trim() : "",
  };
  if (media.seasonYear) series.year = String(media.seasonYear);

  const followed = (await getCalFollows()).includes(String(anilistId));
  const actions = [{
    season: 0, number: 0, ref: `cal:${anilistId}:toggle`,
    title: followed ? "❌ Quitar de mi lista" : "➕ Seguir en mi lista",
  }];
  const totalEps = Math.max(1, parseInt(media.episodes, 10) || 12);
  const latestAired = media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : totalEps;
  const titleEnc = encodeURIComponent(title);
  const eps = [];
  for (let i = 1; i <= totalEps; i++) {
    const notAired = i > latestAired ? " (No emitido)" : "";
    eps.push({ season: 1, number: i, ref: `cal:${anilistId}:${i}:${titleEnc}`, title: `Episodio ${i}${notAired}` });
  }
  return {
    series,
    seasons: [
      { seasonNumber: 0, label: "Acciones", episodes: actions },
      { seasonNumber: 1, label: "Episodios", episodes: eps },
    ],
    episodes: [...actions, ...eps],
    totalSeasons: 2, totalEpisodes: totalEps,
  };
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

// =============================================================================================
// Top Semanal — ranking por comentarios con timeout duro
// =============================================================================================

async function fetchCommentCount(slug, epNum) {
  try {
    const r = await kino.fetch(`${BASE}/media/${slug}/${epNum}`, {
      headers: { Accept: "text/html", "User-Agent": BROWSER_UA },
      timeoutMs: COMMENT_TIMEOUT_MS,
    });
    if (!r.ok) return 0;
    const html = await r.text();

    const m1 = html.match(/<h2\b[^>]*>\s*(\d{1,6})\s*Comentarios?\s*<\/h2>/i);
    if (m1) return parseInt(m1[1], 10) || 0;

    const m2 = html.match(/>\s*(\d{1,6})\s*Comentarios?\s*</i);
    if (m2) return parseInt(m2[1], 10) || 0;

    const m3 = html.match(/(\d{1,6})\s*Comentarios?\b/i);
    if (m3) return parseInt(m3[1], 10) || 0;

    const m4 = html.match(/>\s*(\d{1,6})\s*Comments?\s*</i);
    if (m4) return parseInt(m4[1], 10) || 0;

    return 0;
  } catch (_) { return 0; }
}

function raceTimeout(promise, ms) {
  return Promise.race([
    promise.catch(() => 0),
    new Promise((r) => setTimeout(() => r(0), ms)),
  ]);
}

async function fetchTopWeek() {
  if (cacheFresh(topWeekTs, TOP_CACHE_TTL_MS) && topWeekCache) return topWeekCache;

  // Cargar recent (rápido, sin comentarios)
  let recentMedia = [];
  try {
    const home = await loadHome();
    const latest = home.latestEpisodes || [];
    const seen = new Set();
    for (const e of latest) {
      if (!e?.media?.id || !e.media.slug || !e.media.title) continue;
      if (seen.has(e.media.id)) continue;
      seen.add(e.media.id);
      recentMedia.push({ media: e.media, number: e.number || 1 });
      if (recentMedia.length >= TOP_SAMPLE) break;
    }
    log("topWeek: recentMedia =", recentMedia.length);
  } catch (e) {
    log("topWeek: loadHome failed:", e?.message);
  }

  // Fallback total si no hay episodios recientes
  if (recentMedia.length === 0) {
    try {
      const p = await paramsFor("ord");
      const res = await loadCatalog(p || { order: "popular" }, 1);
      const items = res.items.slice(0, TOP_LIMIT);
      if (items.length > 0) {
        log("topWeek: popular fallback", items.length);
        topWeekCache = items; topWeekTs = Date.now();
        return items;
      }
    } catch (e) { log("topWeek: popular fallback failed:", e?.message); }

    try {
      const res = await loadCatalog({}, 1);
      const items = res.items.slice(0, TOP_LIMIT);
      log("topWeek: catalog fallback", items.length);
      topWeekCache = items; topWeekTs = Date.now();
      return items;
    } catch (_) { return []; }
  }

  // Scoring con timeout duro por req + presupuesto total
  try {
    const started = Date.now();
    const scored = [];

    for (let i = 0; i < recentMedia.length; i += TOP_CONCURRENCY) {
      const batch = recentMedia.slice(i, i + TOP_CONCURRENCY);
      const results = await Promise.all(batch.map(async (p) => {
        const left = TOP_BUDGET_MS - (Date.now() - started);
        if (left < 300) return { ...p, score: 0 };
        const timeout = Math.min(TOP_PER_REQ_MS, left);
        const score = await raceTimeout(fetchCommentCount(p.media.slug, p.number), timeout);
        return { ...p, score };
      }));
      scored.push(...results);
      if (Date.now() - started > TOP_BUDGET_MS) {
        // Rellenar con score 0 lo que falte
        for (let j = i + TOP_CONCURRENCY; j < recentMedia.length; j++) {
          scored.push({ ...recentMedia[j], score: 0 });
        }
        break;
      }
    }

    scored.sort((a, b) => b.score - a.score);

    const items = scored
      .map((r) => r.media)
      .filter((m) => m && m.id != null && m.slug && m.title)
      .map(toItem);
    const unique = dedupe(items).slice(0, TOP_LIMIT);

    if (unique.length === 0) throw new Error("empty after processing");

    log("topWeek: ok", unique.length, "top score:", scored[0]?.score);
    topWeekCache = unique; topWeekTs = Date.now();
    return unique;
  } catch (e) {
    log("topWeek: scoring failed:", e?.message);
    try {
      const items = dedupe(recentMedia.map((p) => toItem(p.media)).filter(Boolean)).slice(0, TOP_LIMIT);
      topWeekCache = items; topWeekTs = Date.now();
      return items;
    } catch (_) { return []; }
  }
}

// =============================================================================================
// Row builders
// =============================================================================================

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

// =============================================================================================
// Tabs / defs
// =============================================================================================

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
  if (def.builder === "today")    return buildTodayRow();
  if (def.builder === "top_week") return buildTopWeekRow();
  return buildCatalogRow(def.id, def.title, def.ref, def.genre);
}
async function buildHomeRows() {
  return (await parallelLimit(HOME_ROW_DEFS, 3, buildRowFromDef)).filter(Boolean);
}
async function buildCalendarRows() {
  return (await parallelLimit(CAL_WEEK, 3, buildCalendarDayRow)).filter(Boolean);
}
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
      if (!img || seen.has(it.id)) continue;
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

// =============================================================================================
// Render tree
// =============================================================================================

const SCRIM_DOWN = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABAAAAABACAMAAACz1PXOAAAAilBMVEUPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChJESyNlAAAALnRSTlMABgwRFx0jKC40OkBFS1FXXWJobnR5f4WLkZacoqits7m/xcrQ1tzi5+3z+f7/wVStEAAAAN5JREFUeNrt1As2QgEABcDbo4SE/EL+Esr+t9c2nHNnFjEJ0GsE1MoA1MoBUCuHQK2MgVqZALVyBNTKFKiVY6BWToBaOQVqZQbUyhlQK3OgVs6BWrkAauUSqJUFUCtXQK1cA7VyA9TKLVArd0CtLIFauQdq5QGolUegVlZArTwBtfIM1MoLUCuvQK28AbXyDtTKB1Arn0CtrIFa+QJqZQPUyjdQKz9ArfwCtbIFamUH1MofUGsIUEsAIABAAIAAAAEAAgAEAAgAEAAgAEAAgAAAAQACAAQACAAQAPCP7AGUwi0VwR7qHwAAAABJRU5ErkJggg==";

function wordmark() {
  return { type: "Text", key: "wordmark", style: "h5", bold: true, color: "primary", text: "AnimeAV1", textEn: "AnimeAV1" };
}
function iconButton(key, icon, es, en, onPressed) {
  return { type: "IconButton", key, icon, labelText: es, labelTextEn: en, tooltip: es, tooltipEn: en, onPressed };
}
function appBar(tab) {
  const backPress = tab && tab !== "home" ? "nav.home" : { go: { close: true } };
  return {
    type: "AppBar",
    mergeWithKinoBar: true,
    dense: true,
    divider: false,
    leading: {
      type: "IconButton",
      key: "backBtn",
      icon: "arrow_back",
      labelText: tab !== "home" ? "Atrás" : "Cerrar",
      labelTextEn: tab !== "home" ? "Back" : "Close",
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
    type: "tabs",
    key: "mainTabs",
    onChange: "nav",
    value: tab,
    divider: true,
    tabs: TABS.map((t) => ({ value: t.id, label: t.label, labelEn: t.labelEn })),
  };
}
function heroSlide(h, i) {
  const titleGo = { go: { title: { ref: h.ref, kind: h.kind, title: h.title } } };
  const playGo = { go: { play: { ref: h.ref, kind: h.kind, title: h.title } } };
  const textCol = [
    { type: "Text", key: `stitle-${i}`, style: "h1", bold: true, maxLines: 2, text: h.title, textEn: h.title },
  ];
  if (h.text) textCol.push({ type: "Text", key: `sdesc-${i}`, style: "caption", color: "muted", maxLines: 2, text: String(h.text).slice(0, 200), textEn: String(h.text).slice(0, 200) });
  textCol.push({
    type: "Row", key: `sbtns-${i}`, gap: 8, children: [
      { type: "ElevatedButton", key: `splay-${i}`, flex: 1, icon: "play", labelText: "Ver ahora", labelTextEn: "Watch now", onPressed: playGo },
      { type: "TextButton", key: `sinfo-${i}`, labelText: "Más info", labelTextEn: "More info", onPressed: titleGo },
    ],
  });
  return {
    type: "Stack", key: `slide-${i}`, h: 480, onTap: titleGo,
    children: [
      { type: "Image", key: `simg-${i}`, url: h.image, fit: "cover", h: 480, alt: h.title, altEn: h.title, positioned: { top: 0, left: 0, right: 0, bottom: 0 } },
      { type: "Image", key: `sscr-${i}`, url: SCRIM_DOWN, fit: "cover", h: 240, alt: "", altEn: "", positioned: { left: 0, right: 0, bottom: 0, height: 240 } },
      { type: "Column", key: `stxt-${i}`, gap: 12, positioned: { left: 20, right: 20, bottom: 16 }, children: textCol },
    ],
  };
}
function heroCarousel(heroes) {
  if (heroes.length === 0) return { type: "Spacer", key: "heroGap", h: 56 };
  const slides = heroes.map((h, i) => heroSlide(h, i));
  if (slides.length === 1) return slides[0];
  return { type: "PageView", key: "hero", autoPlayMs: 6000, h: 480, children: slides };
}
function topWeekCell(c, i) {
  const numW = 80, posterW = 120, posterH = 180, overlap = 40;
  return {
    type: "Stack", key: `tw-${c.id}`, w: numW + posterW - overlap, h: posterH,
    onTap: { go: { title: { ref: c.ref, kind: c.kind, title: c.title } } },
    children: [
      { type: "Text", key: `tw-n-${c.id}`, text: String(i + 1), textEn: String(i + 1), style: "hero", bold: true, color: "primary", positioned: { left: 0, bottom: 0 } },
      { type: "Image", key: `tw-p-${c.id}`, url: c.poster || c.backdrop, aspect: "2:3", fit: "cover", w: posterW, h: posterH, radius: "medium", alt: c.title, altEn: c.title, positioned: { left: numW - overlap, top: 0 } },
    ],
  };
}
function railNode(row) {
  if (row.id === "top_week") {
    return {
      type: "Column", key: "rail-top_week", gap: 8,
      children: [
        { type: "Text", key: "tw-title", style: "h5", bold: true, text: row.title, textEn: row.titleEn || row.title },
        { type: "SingleChildScrollView", key: "tw-scroll", direction: "horizontal", gap: 12, children: row.items.map((c, i) => topWeekCell(c, i)) },
      ],
    };
  }
  const rail = { type: "titleRail", key: `rail-${row.id}`, title: row.title, titleEn: row.titleEn || row.title, items: row.items };
  if (row.ref) rail.ref = row.ref;
  return rail;
}
function errorTree(tab, err) {
  const msg = (err && (err.message || err.code)) || "Error de carga";
  return {
    type: "Scaffold",
    appBar: appBar(tab),
    onBack: tab && tab !== "home" ? "nav.home" : { go: { close: true } },
    body: {
      type: "Column", key: "main",
      children: [
        tabsNode(tab),
        { type: "MaterialBanner", key: "err", role: "error", text: `No pudimos cargar "${tab}".`, textEn: `We couldn't load "${tab}".`, action: { label: "Reintentar", labelEn: "Retry", onTap: "retry" } },
        { type: "Text", key: "errmsg", style: "caption", color: "muted", text: msg, textEn: msg, padding: 16 },
      ],
    },
  };
}
function fullTree(tab, rows, heroes) {
  return {
    type: "Scaffold",
    appBar: appBar(tab),
    onBack: tab !== "home" ? "nav.home" : { go: { close: true } },
    body: {
      type: "Column", key: "main",
      children: [
        tabsNode(tab),
        {
          type: "SingleChildScrollView", key: "scroll", flex: 1,
          children: [
            heroCarousel(heroes),
            { type: "Column", key: "rows", gap: 24, padding: { start: 16, end: 16, bottom: 32 }, children: rows.map(railNode) },
          ],
        },
      ],
    },
  };
}

// =============================================================================================
// SCREEN
// =============================================================================================

function validTab(id) { return TABS.some((t) => t.id === id) ? id : "home"; }

export async function screen(arg) {
  const c = arg || {};
  const s = c.state || c;
  const tab = validTab(s.tab || s.value || "home");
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

// =============================================================================================
// SCREEN EVENT — devuelve el nuevo árbol (Screen) al runtime
// =============================================================================================

export async function screenEvent(name, state, ctx) {
  const n = String(name || "");
  const s = state || (ctx && ctx.state) || {};
  const current = validTab(s.tab || s.value || "home");

  if (DEBUG) log("screenEvent:", n, "| current:", current, "| value:", s.value);

  // Refresh / retry: limpia caches y re-renderiza la tab actual
  if (n === "refreshCatalog" || n === "retry") {
    clearInMemoryCaches();
    const newState = { ...s, tab: current };
    return await screen({ ...(ctx || {}), state: newState });
  }

  // Cambio de tab
  let target = null;
  if (n === "nav") target = validTab(s.value || s.tab || "home");
  else if (n.startsWith("nav.")) target = validTab(n.slice(4));

  if (target !== null) {
    if (target === current && n === "nav") return undefined; // no-op si ya estamos ahí
    const newState = { ...s, tab: target };
    return await screen({ ...(ctx || {}), state: newState });
  }

  // openSettings y acciones nativas → dejar al runtime
  return undefined;
}

// =============================================================================================
// BROWSE
// =============================================================================================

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
  return {
    items: dedupe(res.items).slice(0, PAGE_LIMIT),
    next: page < res.totalPages ? String(page + 1) : undefined,
  };
}