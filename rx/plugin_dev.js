// AnimeAV1 Revamp — v6.0.0
// API v37. Marco AnimeAV1 + Motor de Resolución MonosChinos (Navegador, P.A.C.K.E.R, TMDB).
export const version = "6.0.0-dev";

const BASE = "https://animeav1.com";
const BASE_TIO = "https://tioanime.com";
const CDN  = "https://cdn.animeav1.com";
const ANILIST_URL = "https://graphql.anilist.co";
const BROWSER_UA  = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const DESKTOP_UA  = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const SEARCH_PAGES = 3, HOME_ROW_LIMIT = 6, TOP_LIMIT = 10;
const PAGE_LIMIT = 50, RESOLVE_BUDGET_MS = 20000;
const CACHE_TTL_MS = 30 * 60 * 1000, TOP_CACHE_TTL_MS = 30 * 60 * 1000;
const DEBUG = false;

function log(...args) { if (!DEBUG) return; try { kino.log("[animeav1]", ...args); } catch (_) {} }

// ============================================================================
// UTILIDADES BÁSICAS Y DESEMPAQUETADOR
// ============================================================================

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

function bodyText(r) {
  if (!r) return "";
  try { if (typeof r.text === "function") return String(r.text() || ""); } catch (e) {}
  if (typeof r.text === "string") return r.text;
  return "";
}
function decodeHtml(s) {
  return String(s).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&(amp|lt|gt|quot|#39);/g, (m) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" }[m]));
}
function resolveUrl(base, rel) { try { return new URL(rel, base).href; } catch (_) { return rel; } }
function dedupe(items) { const seen = new Set(); return items.filter((it) => !seen.has(it.id) && seen.add(it.id)); }
async function parallelLimit(items, limit, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += limit) out.push(...(await Promise.all(items.slice(i, i + limit).map(fn))));
  return out;
}

// Desempaquetador de MonosChinos (P.A.C.K.E.R)
function packEnc(c, a) { return (c < a ? "" : packEnc(Math.floor(c / a), a)) + ((c = c % a) > 35 ? String.fromCharCode(c + 29) : c.toString(36)); }
function unpackOne(payload, radix, count, wordsRaw) {
  const words = wordsRaw.split("|"); const trie = {};
  for (let i = 0; i < count; i++) { const key = packEnc(i, radix); trie[key] = words[i] || key; }
  return payload.replace(/\b\w+\b/g, (w) => Object.prototype.hasOwnProperty.call(trie, w) ? trie[w] : w);
}
function jsUnpack(source) {
  const src = String(source || "");
  const res = [
    /\}\s*\(\s*'((?:\\'|[^'])*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*'((?:\\'|[^'])*)'\s*\.split\s*\(\s*'\|'\s*\)/g,
    /\}\s*\(\s*"((?:\\"|[^"])*)"\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*"((?:\\"|[^"])*)"\s*\.split\s*\(\s*"\|"\s*\)/g,
  ];
  let out = "";
  for (let r = 0; r < res.length; r++) {
    const q = r === 0 ? "'" : '"';
    let m;
    while ((m = res[r].exec(src))) {
      try {
        const payload = m[1].split("\\" + q).join(q).replace(/\\\\/g, "\\");
        const words = m[4].split("\\" + q).join(q);
        out += "\n" + unpackOne(payload, parseInt(m[2], 10), parseInt(m[3], 10), words);
      } catch (e) {}
    }
  }
  return out;
}
function unpackAll(html) {
  const first = jsUnpack(html);
  if (!first) return "";
  const second = jsUnpack(first);
  return first + (second ? "\n" + second : "");
}

// Detector de URL de video
function isVideoUrl(u) {
  u = String(u || "");
  if (!/^https?:\/\//i.test(u)) return false;
  if (/doubleclick|googlesyndication|adserver|\/ads?\/|\.js(?:\?|$)|\.css(?:\?|$)|\.json(?:\?|$)|\/player\/videojs\//i.test(u)) return false;
  if (/\.(?:m3u8|mp4)(?:$|[?#])/i.test(u)) return true;
  if (/\/(?:hls|hls2|dash)\/|\/d\/[^/]+\/video\.mp4/i.test(u)) return true;
  return false;
}

// ============================================================================
// RESOLUTORES DE SERVIDORES (Lógica MonosChinos + AnimeAV1)
// ============================================================================

// 1. Voe (con decodificador F7)
function voeRot13(s) { return String(s || "").replace(/[A-Za-z]/g, (c) => { const base = c <= "Z" ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base); }); }
function voeReplacePatterns(s) { return String(s || "").replace(/@\$/g, "_").replace(/\^\^/g, "_").replace(/~@/g, "_").replace(/%\?/g, "_").replace(/\*~/g, "_").replace(/!!/g, "_").replace(/#&/g, "_"); }
function voeCharShift(s, n) { let out = ""; for (let i = 0; i < s.length; i++) out += String.fromCharCode(s.charCodeAt(i) - n); return out; }
function voeB64(s) { try { return atob(s); } catch (e) { return ""; } }
function voeDecryptF7(encoded) {
  try {
    let p = voeRot13(encoded);
    p = voeReplacePatterns(p).replace(/_/g, "");
    p = voeB64(p);
    if (!p) return null;
    p = voeCharShift(p, 3);
    p = p.split("").reverse().join("");
    p = voeB64(p);
    if (!p || p.charAt(0) !== "{") return null;
    return JSON.parse(p);
  } catch (e) { return null; }
}
async function fromVoe(embedUrl) {
  let url = String(embedUrl).trim();
  let page = await kino.fetch(url, { headers: { "User-Agent": DESKTOP_UA }, timeoutMs: 12000 });
  let html = await page.text();
  let finalUrl = page.url || url;
  const redir = /window\.location\.href\s*=\s*['"]([^'"]+)['"]/i.exec(html) || /location\.replace\(\s*['"]([^'"]+)['"]/i.exec(html);
  if (redir && redir[1] && redir[1] !== finalUrl) {
    page = await kino.fetch(resolveUrl(finalUrl, redir[1]), { headers: { "User-Agent": DESKTOP_UA }, timeoutMs: 12000 });
    html = await page.text();
    finalUrl = page.url;
  }
  const m = /<script[^>]*type\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  let file = "";
  if (m) {
    let raw = String(m[1]).trim();
    const arr = /^\s*\[\s*"([\s\S]*?)"\s*\]\s*$/.exec(raw);
    if (arr) raw = arr[1];
    const data = voeDecryptF7(raw);
    if (data) file = data.source || data.direct_access_url;
  }
  if (!file) throw new Error("Voe sin video");
  return { url: file, mime: "application/vnd.apple.mpegurl", headers: { "User-Agent": DESKTOP_UA, Referer: finalUrl }, expiresInSeconds: 3600 };
}

// 2. MixDrop
async function fromMixDrop(embedUrl) {
  const url = embedUrl.replace(/\/(?:f|file)\//, "/e/");
  const r = await kino.fetch(url, { headers: { "User-Agent": BROWSER_UA }, timeoutMs: 10000 });
  if (!r.ok) throw new Error("MixDrop HTTP " + r.status);
  let html = await r.text();
  const unpacked = unpackAll(html);
  const m = /MDCore\.wurl\s*=\s*["']([^"']+)["']/i.exec(unpacked) || /\bwurl\s*=\s*["']([^"']+)["']/i.exec(unpacked);
  if (!m) throw new Error("MixDrop sin video");
  let file = m[1].trim();
  if (file.indexOf("//") === 0) file = "https:" + file;
  return { url: file, mime: "video/mp4", headers: { Referer: url, "User-Agent": BROWSER_UA }, expiresInSeconds: 1800 };
}

// 3. Doodstream
async function fromDoodstream(embedUrl) {
  const url = String(embedUrl).replace(/\/(?:d|download)\//, "/e/");
  const page = await kino.fetch(url, { headers: { "User-Agent": BROWSER_UA }, timeoutMs: 10000 });
  if (!page.ok) throw new Error("Dood HTTP " + page.status);
  const html = await page.text();
  const origin = new URL(url).origin;
  const m = /\/pass_md5\/([^"'\s]+)/.exec(html);
  if (!m) throw new Error("Dood sin token");
  const pass = await kino.fetch(origin + "/pass_md5/" + m[1], { headers: { Referer: url }, timeoutMs: 10000 });
  const tok = String(await pass.text()).trim();
  const tm = /makePlay[\s\S]{0,300}?token=([A-Za-z0-9]+)/.exec(html);
  const token = (tm && tm[1]) || m[1].split("/").pop() || "";
  const alpha = Math.random().toString(36).substring(2, 12);
  return { url: tok + alpha + "?token=" + token + "&expiry=" + Date.now(), mime: "video/mp4", headers: { Referer: origin + "/", "User-Agent": BROWSER_UA }, expiresInSeconds: 900 };
}

// 4. Filemoon / Byse
async function fromFilemoon(embedUrl) {
  const origin = new URL(embedUrl).origin;
  const id = /\/(?:e|d|v)\/([A-Za-z0-9]+)/i.exec(embedUrl)?.[1];
  if (!id) throw new Error("Filemoon ID no encontrado");
  const r = await kino.fetch(origin + "/api/videos/" + id + "/embed/details", { headers: { Referer: embedUrl, "User-Agent": BROWSER_UA }, timeoutMs: 8000 });
  if (!r.ok) throw new Error("Filemoon HTTP " + r.status);
  const j = JSON.parse(await r.text());
  if (!j.embed_frame_url) throw new Error("Filemoon sin frame_url");
  // Usamos el navegador oculto para capturar el HLS del frame_url
  const page = await kino.browser.capture(j.embed_frame_url, { timeoutMs: 15000, headers: { Referer: origin + "/" } });
  const media = (page.media || []).find(x => x.url && isVideoUrl(x.url));
  if (!media) throw new Error("Filemoon sin video");
  return { url: media.url, mime: "application/vnd.apple.mpegurl", headers: media.headers || { Referer: origin + "/", "User-Agent": BROWSER_UA }, expiresInSeconds: 3600 };
}

// 5. Ok.ru
function okruParseMeta(html) {
  const m = /data-options=(?:"([^"]+)"|'([^']+)')/.exec(html);
  if (m) {
    try {
      const opts = JSON.parse(decodeHtml(m[1] || m[2]));
      const raw = opts?.flashvars?.metadata;
      return typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch (e) {}
  }
  return null;
}
async function fromOkRu(embedUrl) {
  const id = /ok\.ru\/(?:videoembed|video)\/(\d+)/i.exec(embedUrl)?.[1];
  if (!id) throw new Error("Ok.ru ID no encontrado");
  const url = "https://ok.ru/videoembed/" + id;
  const page = await kino.fetch(url, { headers: { Referer: BASE, "User-Agent": DESKTOP_UA }, timeoutMs: 12000 });
  let meta = okruParseMeta(await page.text());
  if (!meta) throw new Error("Ok.ru sin metadata");
  if (meta.hlsManifestUrl) return { url: meta.hlsManifestUrl, mime: "application/vnd.apple.mpegurl", headers: { Referer: "https://ok.ru/" }, expiresInSeconds: 1800 };
  const vids = (meta.videos || []).filter(v => v.url).sort((a, b) => (b.name === 'full' ? 1 : -1));
  if (!vids.length) throw new Error("Ok.ru sin video");
  return { url: vids[0].url, mime: "video/mp4", headers: { Referer: "https://ok.ru/" }, expiresInSeconds: 1800 };
}

// 6. StreamWish
async function fromStreamWish(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA }, timeoutMs: 10000 });
  const html = await r.text();
  const unpacked = unpackAll(html);
  const m = /["']hls[234]["']\s*:\s*["']([^"']+)["']/i.exec(unpacked);
  if (!m) throw new Error("StreamWish sin video");
  return { url: m[1], mime: "application/vnd.apple.mpegurl", headers: { Referer: embedUrl, "User-Agent": BROWSER_UA }, expiresInSeconds: 3600 };
}

// 7. SaveFiles / Uqload / Lulu / MP4Upload / YourUpload / UPNShare / StreamTape
// Usamos los que ya tenías de AnimeAV1 + agregamos SaveFiles
async function fromSaveFiles(embedUrl) {
  const id = /\/(?:e|d|v|f)\/([A-Za-z0-9]+)/i.exec(embedUrl)?.[1];
  const origin = new URL(embedUrl).origin;
  const r = await kino.fetch(origin + "/dl", {
    method: "POST",
    headers: { Referer: embedUrl, Origin: origin, "Content-Type": "application/x-www-form-urlencoded", "User-Agent": BROWSER_UA },
    body: { form: { op: "embed", file_code: id, auto: "0", referer: "" } },
    timeoutMs: 10000
  });
  const html = await r.text();
  const m = /(?:src|file|source)\s*[:=]\s*["'](https?:\/\/[^"']+\.(?:m3u8|mp4)[^"']*)["']/i.exec(html);
  if (!m) throw new Error("SaveFiles sin video");
  return { url: m[1], mime: "video/mp4", headers: { Referer: embedUrl }, expiresInSeconds: 3600 };
}

// Hosters heredados de AnimeAV1 (MP4Upload, YourUpload, UPNShare, StreamTape)
async function fromMp4Upload(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA } });
  const html = await r.text();
  const m = /src\s*:\s*["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i.exec(html) || /file\s*:\s*["'](https?:\/\/[^"']+)["']/i.exec(html);
  if (!m) throw new Error("MP4Upload sin video");
  return { url: m[1], mime: "video/mp4", headers: { Referer: "https://www.mp4upload.com/" }, expiresInSeconds: 3600 };
}
async function fromYourUpload(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" } });
  const html = await r.text();
  const m = /og:video["'][^>]*content=["']([^"']+)["']/i.exec(html);
  if (!m) throw new Error("YourUpload sin video");
  return { url: decodeHtml(m[1]), mime: "video/mp4", headers: { Referer: "https://www.yourupload.com/" }, expiresInSeconds: 1800 };
}
async function fromStreamTape(embedUrl) {
  const r = await kino.fetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" } });
  const html = await r.text();
  const m = /robotlink['"]\s*\)\.innerHTML\s*=\s*['"]([^'"]*)['"]\s*\+\s*\(\s*['"]([^'"]*)['"]/.exec(html);
  if (!m) throw new Error("StreamTape sin video");
  return { url: "https:" + m[1] + m[2], mime: "video/mp4", headers: { "User-Agent": BROWSER_UA }, expiresInSeconds: 900 };
}

// ============================================================================
// DETECCIÓN Y RESOLUCIÓN UNIFICADA
// ============================================================================

const SERVER_ALIASES = {
  voe: "Voe", "voe.sx": "Voe",
  mp4upload: "MP4Upload", "mp4upload.com": "MP4Upload",
  yourupload: "YourUpload", "yourupload.com": "YourUpload",
  streamtape: "StreamTape", "streamtape.com": "StreamTape",
  mixdrop: "MixDrop", "mixdrop.co": "MixDrop", "mixdrop.to": "MixDrop",
  dood: "Doodstream", "dood.watch": "Doodstream", "doodstream.com": "Doodstream",
  filemoon: "Filemoon", "filemoon.sx": "Filemoon", "bysekoze.com": "Filemoon",
  okru: "OkRu", "ok.ru": "OkRu",
  streamwish: "StreamWish", "streamwish.to": "StreamWish", "ahvsh.com": "StreamWish",
  savefiles: "SaveFiles", "savefiles.com": "SaveFiles",
  uqload: "Uqload",
  lulu: "LuluStream",
  upnshare: "UPNShare",
};

const RESOLVERS = {
  Voe: fromVoe,
  MP4Upload: fromMp4Upload,
  YourUpload: fromYourUpload,
  StreamTape: fromStreamTape,
  MixDrop: fromMixDrop,
  Doodstream: fromDoodstream,
  Filemoon: fromFilemoon,
  OkRu: fromOkRu,
  StreamWish: fromStreamWish,
  SaveFiles: fromSaveFiles,
};

function normalizeServerKey(raw) {
  const key = String(raw || "").toLowerCase().trim();
  if (!key) return null;
  if (SERVER_ALIASES[key]) return SERVER_ALIASES[key];
  for (const alias of Object.keys(SERVER_ALIASES)) {
    if (key.includes(alias)) return SERVER_ALIASES[alias];
  }
  return null;
}

// Detecta el servidor mirando la URL o el nombre
function detectServer(url, name) {
  const nu = String(url || "") + " " + String(name || "");
  if (/voe|voeunblock/i.test(nu)) return "Voe";
  if (/mp4upload/i.test(nu)) return "MP4Upload";
  if (/mixdrop|mxdrop/i.test(nu)) return "MixDrop";
  if (/dood|dsvplay|d-s\.io/i.test(nu)) return "Doodstream";
  if (/filemoon|byse/i.test(nu)) return "Filemoon";
  if (/ok\.ru|odnoklassniki/i.test(nu)) return "OkRu";
  if (/streamwish|wish|hlswish|awish/i.test(nu)) return "StreamWish";
  if (/savefiles|streamhls/i.test(nu)) return "SaveFiles";
  if (/yourupload/i.test(nu)) return "YourUpload";
  if (/streamtape|tapecontent/i.test(nu)) return "StreamTape";
  return null;
}

// ============================================================================
// TMDB PARA EPISODIOS (Extraído de MonosChinos)
// ============================================================================

const TMDB_POSTER = "https://image.tmdb.org/t/p/w342";
const TMDB_BACK = "https://image.tmdb.org/t/p/w780";
const TMDB_STILL = "https://image.tmdb.org/t/p/w300";

function norm(s) {
  let x = String(s || "").toLowerCase();
  if (x.normalize) x = x.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return x.replace(/[^a-z0-9]+/g, " ").trim();
}
function wordsOf(s) { return norm(s).split(" ").filter(w => w.length >= 3); }
function looseScore(r, base) {
  const q = wordsOf(base);
  if (!q.length) return 0;
  const names = wordsOf((r.name || r.title || "") + " " + (r.original_name || r.original_title || ""));
  return q.filter(w => names.indexOf(w) >= 0).length / q.length;
}

async function tmdbInfoFor(item) {
  if (typeof kino.tmdb !== "function") return null;
  const r = await kino.tmdb("/search/tv", { query: item.title, language: "es-MX" });
  const hit = (r.results || []).find(x => x.original_language === "ja" && (x.genre_ids || []).includes(16));
  if (!hit) return null;
  return {
    p: hit.poster_path ? TMDB_POSTER + hit.poster_path : "",
    b: hit.backdrop_path ? TMDB_BACK + hit.backdrop_path : "",
    o: hit.overview || "",
    y: String(hit.first_air_date || "").slice(0, 4)
  };
}

async function tmdbEpisodes(tmdbId, season) {
  if (typeof kino.tmdb !== "function") return [];
  const d = await kino.tmdb("/tv/" + tmdbId + "/season/" + season, { language: "es-MX" });
  return d.episodes || [];
}

// ============================================================================
// ANIMEAV1: EXTRACCIÓN Y AGRUPACIÓN
// ============================================================================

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

async function loadData(path, what) {
  const r = await kino.fetch(`${BASE}${path}/__data.json`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(what + " HTTP " + r.status);
  const body = await r.json();
  const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
  if (nodes.length === 0) throw new Error(what + " empty");
  return unflatten(nodes[nodes.length - 1].data);
}

function deriveSeasonAndNumber(e) {
  const orig = Number(e?.number);
  if (!Number.isInteger(orig) || orig < 1) return null;
  if (e.season) return { season: Number(e.season), number: orig, original: orig };
  if (orig >= 100) { const s = Math.floor(orig / 100); const n = orig % 100 === 0 ? 100 : orig % 100; return { season: s, number: n, original: orig }; }
  return { season: 1, number: orig, original: orig };
}

// Agrupación por Temporadas (Lógica AniList + AnimeAV1)
const GROUP_CACHE = {};
function detectSeasonNum(title, slug) {
  const s = String(title || "") + " " + String(slug || "");
  let m = /season\s*(\d+)/i.exec(s) || /temporada\s*(\d+)/i.exec(s) || /\bT(\d+)\b/.exec(s);
  if (m) return parseInt(m[1], 10);
  m = /(\d+)(?:st|nd|rd|th)\s*season/i.exec(s);
  if (m) return parseInt(m[1], 10);
  if (/final\s+season/i.test(s)) return 4;
  if (/\b(?:film|pel[ií]cula|movie)\b/i.test(s)) return 100;
  if (/\bova\b/i.test(s)) return 200;
  if (/\b(?:ona|especial|special)\b/i.test(s)) return 300;
  return 1;
}

async function anilistRelations(title) {
  try {
    const query = `query ($search: String) { Media(search: $search, type: ANIME) { id title { romaji english native } relations { edges { relationType node { id title { romaji english native } } } } } }`;
    const data = await anilistQuery(query, { search: title });
    const root = data?.Media;
    if (!root) return null;
    const nodes = new Map();
    nodes.set(root.id, root);
    for (const e of root.relations?.edges || []) {
      if (e.node && (e.relationType === "SEQUEL" || e.relationType === "PREQUEL")) nodes.set(e.node.id, e.node);
    }
    return Array.from(nodes.values());
  } catch (_) { return null; }
}

async function groupedEpisodes(baseSlug, baseTitle) {
  if (GROUP_CACHE[baseSlug]) return GROUP_CACHE[baseSlug];
  const candidateSlugs = new Set([baseSlug]);
  const rels = await anilistRelations(baseTitle);
  
  if (rels) {
    const lookups = await Promise.all(rels.map(async (r) => {
      const t = r.title?.romaji || r.title?.english || r.title?.native;
      if (!t) return null;
      try {
        const items = await loadData(`/catalogo/__data.json?search=${encodeURIComponent(t)}`, "search");
        const best = (items.results || []).find(i => norm(i.title).includes(norm(t)) || norm(t).includes(norm(i.title)));
        return best ? best.slug : null;
      } catch (_) { return null; }
    }));
    for (const s of lookups) if (s) candidateSlugs.add(s);
  }

  const loaded = await Promise.all(Array.from(candidateSlugs).map(async (slug) => {
    try {
      const d = await loadData(`/media/${slug}`, "episodes");
      return d.media ? { slug, media: d.media } : null;
    } catch (_) { return null; }
  }));
  
  const valid = loaded.filter(Boolean);
  if (valid.length === 0) throw new Error("Sin episodios");

  const seasonsMap = new Map();
  let mainSeries = null;

  for (const { slug, media } of valid) {
    if (!mainSeries) mainSeries = media;
    const seasonNum = detectSeasonNum(media.title, slug);
    if (!seasonsMap.has(seasonNum)) {
      const label = seasonNum === 100 ? "Películas" : seasonNum === 200 ? "OVAs" : seasonNum === 300 ? "Especiales" : `Temporada ${seasonNum}`;
      seasonsMap.set(seasonNum, { label, episodes: [] });
    }
    for (const e of media.episodes || []) {
      const d = deriveSeasonAndNumber(e);
      if (!d) continue;
      seasonsMap.get(seasonNum).episodes.push({
        season: seasonNum,
        number: d.number,
        ref: `${slug}/${seasonNum}/${d.number}`,
        title: e.title || `Episodio ${d.number}`,
        overview: e.synopsis || null,
        still: `${CDN}/screenshots/${media.id}/${d.original}.jpg`
      });
    }
  }

  const seasons = Array.from(seasonsMap.keys()).sort((a, b) => a - b).map((sNum) => ({
    seasonNumber: sNum,
    label: seasonsMap.get(sNum).label,
    episodes: seasonsMap.get(sNum).episodes.sort((a, b) => a.number - b.number)
  }));
  
  const allEpisodes = [];
  seasons.forEach(s => allEpisodes.push(...s.episodes));

  const idStr = String(mainSeries.id);
  const result = {
    series: { 
      title: baseTitle, 
      poster: `${CDN}/covers/${idStr}.jpg`, 
      backdrop: `${CDN}/backdrops/${idStr}.jpg`,
      overview: mainSeries.synopsis ? String(mainSeries.synopsis).trim() : ""
    },
    seasons,
    episodes: allEpisodes,
    totalSeasons: seasons.length,
    totalEpisodes: allEpisodes.length
  };

  GROUP_CACHE[baseSlug] = result;
  return result;
}

// ============================================================================
// RESOLVE (Conexión del Marco AV1 con el Motor MonosChinos)
// ============================================================================

async function getSources(slug, target) {
  const origNum = Number(target.originalNumber || target.number) || 1;
  try {
    const epData = await loadData(`/media/${slug}/${origNum}`, "resolve");
    const sources = [];
    for (const rawLang of Object.keys(epData.embeds || {})) {
      const lang = String(rawLang).toUpperCase().includes("DUB") ? "DUB" : "SUB";
      for (const e of epData.embeds[rawLang] || []) {
        if (!e?.url) continue;
        const server = detectServer(e.url, e.server || e.host);
        if (server && RESOLVERS[server]) sources.push({ server, lang, url: e.url });
      }
    }
    return sources;
  } catch (e) { return []; }
}

export async function resolve(a, b, c) {
  const first = String(a || "");
  if (first.startsWith("cal:")) return calendarResolve(first.slice(4));
  let slug, season, episode;
  if (b === undefined && c === undefined && first.includes("/")) {
    const parts = first.split("/").filter(Boolean);
    slug = parts[0];
    season = parseInt(parts[1]) || 1;
    episode = parseInt(parts[2]) || 1;
  } else { slug = first; season = parseInt(b) || 1; episode = parseInt(c) || 1; }

  const cfg = getEffectiveConfig();
  const mediaData = await loadData(`/media/${slug}`, "resolve");
  const media = mediaData.media;
  if (!media) throw kino.error("not_found", "Media no encontrada");

  const target = (media.episodes || []).find((e) => {
    const d = deriveSeasonAndNumber(e);
    return d && d.season === season && d.number === episode;
  });
  if (!target) throw kino.error("not_found", "Episodio no encontrado");

  const sources = await getSources(slug, target);
  if (sources.length === 0) throw kino.error("unavailable", "Sin servidores para este episodio");

  // Ordenar servidores: preferido primero, luego el resto
  const pref = String(cfg.servidor || "").toLowerCase();
  sources.sort((x, y) => {
    const xPref = x.server.toLowerCase().includes(pref) ? 0 : 1;
    const yPref = y.server.toLowerCase().includes(pref) ? 0 : 1;
    return xPref - yPref;
  });

  const failures = [];
  for (const s of sources) {
    try {
      const result = await RESOLVERS[s.server](s.url);
      if (result && result.url) return result;
    } catch (err) {
      failures.push(`${s.server}: ${err.message}`);
      // Fallback: Si el resolver nativo falló, intentar Captura (Navegador)
      if (["Voe", "Filemoon", "MixDrop", "Doodstream", "StreamWish"].includes(s.server)) {
        try {
          const page = await kino.browser.capture(s.url, { timeoutMs: 15000, headers: { Referer: BASE } });
          const media = (page.media || []).find(x => x.url && isVideoUrl(x.url));
          if (media) return { url: media.url, mime: "application/vnd.apple.mpegurl", headers: media.headers || { Referer: BASE }, expiresInSeconds: 3600 };
        } catch (capErr) {
          failures.push(`${s.server} (captura): ${capErr.message}`);
        }
      }
    }
  }

  throw kino.error("unavailable", `Todos los servidores fallaron: ${failures.join(" | ")}`);
}

// ============================================================================
// EXTRAS: BÚSQUEDA, ANILIST Y CALENDARIO
// ============================================================================

async function av1Search(q) {
  const r = await kino.fetch(`${BASE}/catalogo/__data.json?search=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } });
  if (!r.ok) return [];
  const body = await r.json();
  const nodes = (body.nodes || []).filter(n => n?.type === "data" && Array.isArray(n.data));
  const data = nodes.length ? unflatten(nodes[nodes.length - 1].data) : {};
  return (data.results || []).filter(m => m?.id != null && m.slug && m.title).map(toItem);
}

export async function search(query) {
  const tries = [query.q, query.originalTitle, ...(query.altTitles || [])].filter(Boolean);
  for (const q of tries) {
    const items = await av1Search(q);
    if (items.length > 0) return items.slice(0, 50);
  }
  return [];
}

export async function episodes(ref) {
  const r = String(ref);
  if (r.startsWith("cal:")) return calendarEpisodes(r.slice(4));
  const slug = r.split("/")[0];
  return groupedEpisodes(slug, slug.replace(/-/g, " "));
}

const ANILIST_URL = "https://graphql.anilist.co";
const ANILIST_FRAGMENT = `id title { romaji english native } description coverImage { extraLarge } bannerImage episodes nextAiringEpisode { episode airingAt } seasonYear format`;
async function anilistQuery(query, variables) {
  const r = await kino.fetch(ANILIST_URL, { method: "POST", headers: { "Content-Type": "application/json", "User-Agent": BROWSER_UA }, body: JSON.stringify({ query, variables }) });
  if (!r.ok) throw new Error("AniList HTTP " + r.status);
  return (await r.json()).data;
}

async function getCalFollows() { try { const d = await kino.storage.get("cal_follows"); return Array.isArray(d) ? d : []; } catch (_) { return []; } }
async function toggleCalFollow(id) {
  const list = await getCalFollows(); const idx = list.indexOf(id);
  if (idx >= 0) list.splice(idx, 1); else list.push(id);
  await kino.storage.set("cal_follows", list);
}

const CAL_WEEK = [
  { slug: "lunes", name: "Lunes", dayIdx: 1 }, { slug: "martes", name: "Martes", dayIdx: 2 },
  { slug: "miercoles", name: "Miércoles", dayIdx: 3 }, { slug: "jueves", name: "Jueves", dayIdx: 4 },
  { slug: "viernes", name: "Viernes", dayIdx: 5 }, { slug: "sabado", name: "Sábado", dayIdx: 6 },
  { slug: "domingo", name: "Domingo", dayIdx: 0 },
];
const CAL_DAY_NAMES_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

async function fetchCalWeek() {
  const q = `query { Page(page: 1, perPage: 150) { media(type: ANIME, status: RELEASING, sort: POPULARITY_DESC) { ${ANILIST_FRAGMENT} } } }`;
  const data = await anilistQuery(q, {});
  return data.Page?.media || [];
}
function filterByDay(media, dayIdx) {
  return media.filter((m) => m.nextAiringEpisode && new Date(m.nextAiringEpisode.airingAt * 1000).getDay() === dayIdx);
}
async function toCalendarItem(media) {
  const title = media.title.romaji || media.title.english || media.title.native;
  const item = { id: String(media.id), ref: `cal:${media.id}`, title, kind: "series", poster: media.coverImage?.extraLarge, backdrop: media.bannerImage || media.coverImage?.extraLarge };
  if (media.description) item.overview = media.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
  if (media.seasonYear) item.year = String(media.seasonYear);
  if (media.nextAiringEpisode) {
    const d = new Date(media.nextAiringEpisode.airingAt * 1000);
    item.badges = [`Ep ${media.nextAiringEpisode.episode} · ${CAL_DAY_NAMES_SHORT[d.getDay()]} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`];
  }
  return item;
}

async function fetchTopWeek() {
  const query = `query { Page(page: 1, perPage: 10) { media(type: ANIME, sort: TRENDING_DESC) { id title { romaji english native } description coverImage { extraLarge } bannerImage seasonYear } } }`;
  const data = await anilistQuery(query, {});
  return (data.Page?.media || []).map(m => {
    const it = { id: `anilist:${m.id}`, ref: `cal:${m.id}`, title: m.title.romaji || m.title.english, kind: "series", poster: m.coverImage?.extraLarge, backdrop: m.bannerImage || m.coverImage?.extraLarge };
    if (m.description) it.overview = m.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
    if (m.seasonYear) it.year = String(m.seasonYear);
    return it;
  });
}

async function calendarEpisodes(anilistId) {
  const q = `query ($id: Int) { Media(id: $id) { ${ANILIST_FRAGMENT} } }`;
  const data = await anilistQuery(q, { id: parseInt(anilistId) });
  const media = data.Media;
  if (!media) throw kino.error("not_found", "Anime no encontrado");
  const title = media.title.romaji || media.title.english || media.title.native;
  const series = { title, poster: media.coverImage?.extraLarge, backdrop: media.bannerImage || media.coverImage?.extraLarge, overview: media.description?.replace(/<[^>]*>?/gm, "").trim() || "" };
  const followed = (await getCalFollows()).includes(String(anilistId));
  const actions = [{ season: 0, number: 0, ref: `cal:${anilistId}:toggle`, title: followed ? "❌ Quitar de mi lista" : "➕ Seguir en mi lista" }];
  const totalEps = Math.max(1, parseInt(media.episodes, 10) || 12);
  const eps = [];
  for (let i = 1; i <= totalEps; i++) {
    eps.push({ season: 1, number: i, ref: `cal:${anilistId}:${i}:${encodeURIComponent(title)}`, title: `Episodio ${i}` });
  }
  return { series, seasons: [{ seasonNumber: 0, label: "Acciones", episodes: actions }, { seasonNumber: 1, label: "Episodios", episodes: eps }], episodes: [...actions, ...eps] };
}

async function calendarResolve(rest) {
  const parts = rest.split(":");
  if (parts[1] === "toggle") {
    await toggleCalFollow(parts[0]);
    return { message: (await getCalFollows()).includes(parts[0]) ? "Añadido a Mi Lista" : "Quitado de Mi Lista" };
  }
  const title = decodeURIComponent(parts[2] || "");
  const slug = await (async () => {
    const items = await av1Search(title);
    return items.length ? items[0].ref : null;
  })();
  if (!slug) throw kino.error("not_found", "No encontrado en AV1");
  return resolve(slug, 1, parseInt(parts[1]));
}

// ============================================================================
// RENDER (Pantalla AnimeAV1)
// ============================================================================

const SIZES = [16, 24, 32, 40, 48, 64, 80, 96, 120, 160, 200, 240, 320, 400, 480, 560, 640];
const snap = (n) => SIZES.find((x) => x >= n) || SIZES[SIZES.length - 1];
const HERO_H = 480, HERO_SCRIM = 240, HERO_PAD = 20;

function numberSvg(n, fill, stroke) {
  const text = String(n);
  const fontSize = text.length > 1 ? 110 : 150;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <text x="50%" y="55%" dominant-baseline="central" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-weight="900" font-size="${fontSize}" fill="${fill}" stroke="${stroke}" stroke-width="12" stroke-linejoin="round" paint-order="stroke fill">${text}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function top10Node(items) {
  const posterW = 110, posterH = 165, cellW = snap(posterW), cellH = snap(posterH);
  const cell = (c, i) => {
    let bg, fill, stroke;
    if (i === 0) { bg = "#FFD700"; fill = "#000000"; stroke = "#FFFFFF"; }
    else if (i === 1) { bg = "#C0C0C0"; fill = "#000000"; stroke = "#FFFFFF"; }
    else if (i === 2) { bg = "#CD7F32"; fill = "#000000"; stroke = "#FFFFFF"; }
    else { bg = "#1a1428CC"; fill = "#00E5FF"; stroke = "#000000"; }
    const numImg = numberSvg(i + 1, fill, stroke);
    return { type: "Stack", key: "top-" + c.id, w: cellW, h: cellH, onTap: { go: { title: { ref: c.ref, kind: c.kind, title: c.title } } },
      children: [
        { type: "Image", key: "topPoster-" + c.id, url: c.poster || c.backdrop, aspect: "2:3", fit: "cover", w: cellW, h: cellH, radius: "medium", alt: c.title, altEn: c.title, positioned: { left: 0, top: 0 } },
        { type: "Column", key: "numBox-" + c.id, positioned: { left: 6, bottom: 6 }, background: bg, radius: "small", padding: { start: 4, end: 4, top: 2, bottom: 2 },
          children: [{ type: "Image", key: "numImg-" + c.id, url: numImg, w: 36, h: 36, fit: "contain", alt: String(i + 1), altEn: String(i + 1) }] },
      ] };
  };
  return { type: "Column", key: "top10", gap: 8, children: [
    { type: "Text", key: "top10Title", style: "h5", bold: true, text: "Top 10 de la semana", textEn: "This week's Top 10" },
    { type: "SingleChildScrollView", key: "top10Row", direction: "horizontal", gap: 16, children: items.map(cell) },
  ] };
}

const TABS = [
  { id: "home", label: "Inicio", labelEn: "Home" }, { id: "calendar", label: "Calendario", labelEn: "Calendar" },
  { id: "tv", label: "TV", labelEn: "TV" }, { id: "movies", label: "Películas", labelEn: "Movies" },
  { id: "ovas", label: "OVAs", labelEn: "OVAs" }, { id: "onas", label: "ONAs", labelEn: "ONAs" },
  { id: "specials", label: "Especiales", labelEn: "Specials" }, { id: "genres", label: "Géneros", labelEn: "Genres" },
];

function wordmark() { return { type: "Text", key: "wordmark", style: "h5", bold: true, color: "primary", text: "AnimeAV1", textEn: "AnimeAV1" }; }
function iconButton(key, icon, es, en, onPressed) { return { type: "IconButton", key, icon, labelText: es, labelTextEn: en, tooltip: es, tooltipEn: en, onPressed }; }

function appBar(tab) {
  return { type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false,
    leading: { type: "IconButton", key: "backBtn", icon: "arrow_back", labelText: tab === "home" ? "Cerrar" : "Atrás", labelTextEn: tab === "home" ? "Close" : "Back", onPressed: tab === "home" ? { go: { close: true } } : "tab.home" },
    title: wordmark(),
    actions: [iconButton("searchBtn", "search", "Buscar", "Search", { go: { search: { q: "" } } }), iconButton("refreshBtn", "refresh", "Recargar", "Reload", "refreshCatalog"), iconButton("settingsBtn", "settings", "Ajustes", "Settings", "openSettings")] };
}
function tabsNode(tab) { return { type: "TabBar", key: "mainTabs", onChanged: "tab", value: tab, divider: true, tabs: TABS.map((t) => ({ value: t.id, label: t.label, labelEn: t.labelEn })) }; }

function heroSlide(h, i) {
  const titleGo = { go: { title: { ref: h.ref, kind: h.kind, title: h.title } } };
  return { type: "Stack", key: `slide-${i}`, h: HERO_H, onTap: titleGo, children: [
    { type: "Image", key: `simg-${i}`, url: h.image, fit: "cover", h: HERO_H, alt: h.title, altEn: h.title, positioned: { top: 0, left: 0, right: 0, bottom: 0 } },
    { type: "Image", key: `sscr-${i}`, url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABAAAAABACAMAAACz1PXOAAAAilBMVEUPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChIPChJESyNlAAAALnRSTlMABgwRFx0jKC40OkBFS1FXXWJobnR5f4WLkZacoqits7m/xcrQ1tzi5+3z+f7/wVStEAAAAN5JREFUeNrt1As2QgEABcDbo4SE/EL+Esr+t9c2nHNnFjEJ0GsE1MoA1MoBUCuHQK2MgVqZALVyBNTKFKiVY6BWToBaOQVqZQbUyhlQK3OgVs6BWrkAauUSqJUFUCtXQK1cA7VyA9TKLVArd0CtLIFauQdq5QGolUegVlZArTwBtfIM1MoLUCuvQK28AbXyDtTKB1Arn0CtrIFa+QJqZQPUyjdQKz9ArfwCtbIFamUH1MofUGsIUEsAIABAAIAAAAEAAgAEAAgAEAAgAEAAgAAAAQACAAQACAAQAPCP7AGUwi0VwR7qHwAAAABJRU5ErkJggg==", fit: "cover", h: HERO_SCRIM, alt: "", altEn: "", positioned: { left: 0, right: 0, bottom: 0, height: HERO_SCRIM } },
    { type: "Column", key: `stxt-${i}`, gap: 12, positioned: { left: HERO_PAD, right: HERO_PAD, bottom: HERO_PAD }, children: [
      { type: "Text", key: `stitle-${i}`, style: "h1", bold: true, maxLines: 2, text: h.title, textEn: h.title },
      ...h.text ? [{ type: "Text", key: `sdesc-${i}`, style: "caption", color: "muted", maxLines: 2, text: h.text.slice(0, 200), textEn: h.text.slice(0, 200) }] : [],
      { type: "Row", key: `sbtns-${i}`, gap: 8, children: [{ type: "ElevatedButton", key: `splay-${i}`, flex: 1, icon: "play", labelText: "Ver ahora", labelTextEn: "Watch now", onPressed: { go: { play: { ref: h.ref, kind: h.kind, title: h.title } } } }, { type: "TextButton", key: `sinfo-${i}`, labelText: "Más info", labelTextEn: "More info", onPressed: titleGo }] }
    ] },
  ] };
}
function heroCarousel(heroes) { return heroes.length === 0 ? { type: "Spacer", key: "heroGap", h: 56 } : heroes.length === 1 ? heroSlide(heroes[0], 0) : { type: "PageView", key: "hero", autoPlayMs: 6000, h: HERO_H, children: heroes.map((h, i) => heroSlide(h, i)) }; }

function railNode(row) {
  if (row.id === "top_week") return top10Node(row.items);
  const rail = { type: "titleRail", key: `rail-${row.id}`, title: row.title, titleEn: row.titleEn || row.title, items: row.items };
  if (row.ref) rail.ref = row.ref;
  return rail;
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
  return { type: "Scaffold", appBar: appBar("home"), onBack: { route: { pop: true } }, body: { type: "SingleChildScrollView", key: "settings-scroll", children: [{ type: "Column", key: "settings-col", padding: 24, gap: 16, children: [{ type: "settings", key: "form" }] }] } };
}

// ============================================================================
// HOME / BROWSE
// ============================================================================

async function fetchHomeRows() {
  const homeData = await loadData("", "home");
  const latest = (homeData.latestEpisodes || []).map(e => e.media).filter(Boolean).map(toItem);
  
  const res = await kino.fetch(`${BASE}/catalogo/__data.json?order=popular`, { headers: { Accept: "application/json" } });
  const b = await res.json();
  const nodes = (b.nodes || []).filter(n => n?.type === "data" && Array.isArray(n.data));
  const rawPop = nodes.length ? (unflatten(nodes[nodes.length - 1].data).results || []) : [];
  const popItems = rawPop.filter(m => m?.id != null && m.slug).map(toItem);

  return [
    { id: "top_week", title: "Top Semana", items: await fetchTopWeek() },
    { id: "latest", title: "Últimos Agregados", ref: "latest", items: dedupe(latest).slice(0, 20) },
    { id: "pop", title: "Populares", ref: "ord", items: dedupe(popItems).slice(0, 20) },
  ].filter(r => r.items.length > 0);
}

async function fetchCalendarRows() {
  const all = await fetchCalWeek();
  const rows = [];
  for (const day of CAL_WEEK) {
    const media = filterByDay(all, day.dayIdx);
    if (media.length > 0) {
      rows.push({ id: `cal_${day.slug}`, title: day.name, ref: `cal_${day.slug}`, items: await Promise.all(media.slice(0, 20).map(toCalendarItem)) });
    }
  }
  return rows;
}

export async function screen(ctx) {
  const c = ctx || {};
  const st = c.state || {};
  const tab = TABS.some(t => t.id === (st.tab || "home")) ? (st.tab || "home") : "home";
  if (c.route?.name === "settings") return settingsTree();
  
  try {
    let rows = [];
    if (tab === "home") rows = await fetchHomeRows();
    else if (tab === "calendar") rows = await fetchCalendarRows();
    else {
      const qs = { tv: "category=tv-anime", movies: "category=pelicula", ovas: "category=ova", onas: "category=ona", specials: "category=especial" }[tab] || "";
      const r = await kino.fetch(`${BASE}/catalogo/__data.json?${qs}`, { headers: { Accept: "application/json" } });
      const b = await r.json();
      const nodes = (b.nodes || []).filter(n => n?.type === "data" && Array.isArray(n.data));
      const items = (nodes.length ? (unflatten(nodes[nodes.length - 1].data).results || []) : []).map(toItem);
      rows = [{ id: tab, title: TABS.find(t => t.id === tab)?.label || tab, items }];
    }
    
    if (rows.length === 0) throw new Error("Sin resultados");
    const heroes = [];
    const seen = new Set();
    for (const row of rows.slice(0, 3)) for (const it of row.items) {
      if (heroes.length < 5 && it.backdrop && !seen.has(it.id)) { seen.add(it.id); heroes.push({ ref: it.ref, title: it.title, image: it.backdrop, kind: it.kind, text: it.overview }); }
    }
    return fullTree(tab, rows, heroes);
  } catch (e) {
    return { type: "Scaffold", appBar: appBar(tab), body: { type: "Column", children: [tabsNode(tab), { type: "MaterialBanner", role: "error", text: "Error cargando " + tab }] } };
  }
}

export async function screenEvent(ev) {
  const e = ev || {};
  const n = String(e.name || "");
  const s = e.state || {};
  if (n === "tab" || n === "nav") return { state: { ...s, tab: e.value || "home" } };
  if (n === "openSettings") return { route: { push: "settings" } };
  if (n === "refreshCatalog") return { state: { ...s, _r: Date.now() } };
  return null;
}

export async function home() { return fetchHomeRows(); }
export async function browse(ref, cursor) {
  const page = Math.max(1, parseInt(cursor, 10) || 1);
  const qs = ref === "latest" ? "order=latest_added" : ref === "ord" ? "order=popular" : ref;
  const r = await kino.fetch(`${BASE}/catalogo/__data.json?${qs}&page=${page}`, { headers: { Accept: "application/json" } });
  const b = await r.json();
  const nodes = (b.nodes || []).filter(n => n?.type === "data" && Array.isArray(n.data));
  const data = nodes.length ? unflatten(nodes[nodes.length - 1].data) : {};
  return { items: (data.results || []).map(toItem), next: page < (data.pagination?.totalPages || 1) ? String(page + 1) : undefined };
}