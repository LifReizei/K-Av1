// AnimeAV1 Revamp — v4.6.1

const BASE = "https://animeav1.com";
const CDN  = "https://cdn.animeav1.com";
const ANILIST_URL = "https://graphql.anilist.co";
const ANISKIP_API = "https://api.aniskip.com/v2/skip-times";
const BROWSER_UA  = "Mozilla/5.0 (Linux; Android 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const LOGO_BASE64 =  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAMAAADDpiTIAAADAFBMVEUUoWJanStjoVjd4p9TZlkgYVpV0KIV0VtkbButrDLe1FVeIxMbZh0vzajVrjWms0elyTyXxVvDgV8inqGE4I+rKhpi4tFqylUDfoBPk5BPvsOCPkCyfoC9wsbIyD/bsJv9XmH3PDrh3+DnYhq/vsA7kDsAAAAB+vLIknf92oX87OT9+PVvRgIMFhL91XXqqqXEjHH4pwb8ylMC1860eFz9tQctKSf65tyG/PxVNQT3trMC6uUBJyYFd3NKOC4CNjNkOwS1fGMCl5E0JA4oGgyHWAkC49oBSEYBt7F1+/sCiYUt/PjymgUDV1NMKwc2NDL+440BysSTZQ31ymi6g2kBqqbSmocDaWbMiAaudwt5Uwnu2NDQqE3VlggBw7r7x8RvWE9NSEbOycYCo5uSZ1L5uC7Z1tRXVVMEIhoFg3quqaf9VFJraGaNiIYCQjzlo5tvSDS0hzB3dXP9S0zsuVAIZFuXlZSneSi4trTXoo/4w7uJW0rLlzP7xDf+wwlSQzXJubHVslQliHi3hAtyNzCnmpRQ/Pr9YyX+01iKeXTPw7uka0+oagdvKSvnjANWRArGm0RELCaNgnr5Wh1tY1qSaGbIfAQslopnSkemi0+TayW0h4SwlVLrqy3WpDKZdQ38XSGKVjuuo5nTp6QjeG5tVi7+4ngyiIfXuGj9Z2Wah1CYdSqUdVO6kziFSwPjvGM1NBFt6en8eXUAuFBVx8bapA5Jtra1lRBn2drDiybCi4hV5+hz2ZJzZQjymJSHRkYNVQmtTBGtVQoqaWovtrUw19MA8d1HqKZ4Yi4tSAbgrEdY19bNWRTDe17Xy3A3q6qvplEtVQYzZQrAf2CVqkpPYgwF0q8ppJE2xsUCVTiiami4o2IBP0GIOztqX2BtxkcBxFYrl0Rlk4X5hYMiVFRWUioCHSEIahPEvsDIqWTV2uICuJgx6Oi1mGgBQgYVNxaPhxJJezgxBwcqupEwy1Bgzs9rhXucgjCsyEH3Ki/y0D3/85//8aT/0A3pzYDcYBdFrKAaAAABAHRSTlP/////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////fvXoqAAAVdJJREFUeNrtvQdAI1l2LjybnMPL4c/hvYJWqdQSIGmKIAkkAc2ABEIIJJEzLHQDS2hoBuihe9xppsP09OQcdsYTd5/X6939N3i9u/ZG766z/Ww/28/h2c/2yzn854aqe0uhJLoRoOKe3WmEElKd757znXDPvU8ScqzlPnEJBACECAAIEQAQIgAgRABAiACAEAEAIQIAQgQAhAgACBEAECIAIEQAQIgAgBABACECAEIEAIQIAAgRABAiACBEAECIAIAQAQAhAgBCBACECAAIEQAQIgAgRABAiACAEAEAIQIAQgQAhAgACBEAECIAIEQAQIgAgBABACECAEIEAIQIAAgRABAiACBEAECIAIAQAQAhAgBCBACECAAIEQAQIgAgRABAiACAEAGAkoqiaD/RLYWKfmPPMl2fW/xETD5IeQGgvqGtaQykpxXJ4GAXkmom+Ncudm9XV+Yzjpw00x/NzfqPZizaz6KkLlsqOOnKAwGltdn0w8G1G2zNkh4srWO9ykEDoMXwrfZRHsgrFdaQ1twXtO3e3rXaf8AA6DpI1VsKA9W5L2jvPb7t4MECQKk+FABYAQFtJVpS/rK3AMfDBNTV53Oq9/jGHQcLgIaSXSGLA6Ah7yVturc3bjlYACh1pbxK1kVAT/5LOn1Pl7RaOeAwkJmAuq5BkOpBHJAMVncNVjd/DUdScD8KVJqItM00FCe9vb35Hmpra9NuzWh3YKG3Z+g97E/9g7a2f8C9wQx+cOYH/s7/B/IDPz44+Ou/PvgXY01tbU09PWPoU46Nof/GmsZ+HD9jbIa9aR5p4mSMvEdPDwnRUHg8WF20mnge2FyNryoX6+HLC+/YhS/r4GDGW7cdeCJI++t1mH381n2/RXH8kftmVjo6Wk6frj+6yZ9Q39aE2+Vyffr7f/VXf/pjf/pX09OKAv9h04ZuK9Ofn6haXn4wtQ9/q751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";

const SEARCH_PAGES = 3, HOME_ROW_LIMIT = 6, TOP_LIMIT = 10;
const PAGE_LIMIT = 50, RESOLVE_BUDGET_MS = 20000;
const CACHE_TTL_MS = 30 * 60 * 1000, TOP_CACHE_TTL_MS = 30 * 60 * 1000;
const DEBUG = false;

// ---- Constantes de optimización ----
const FETCH_DEFAULT_TIMEOUT_MS = 10000;
const FETCH_CRITICAL_TIMEOUT_MS = 15000;
const MAX_CONCURRENT_FETCHES = 10;
const ANILIST_TIMEOUT_MS = 7000;
const ANILIST_BLOCK_MS = 30000;
const ANILIST_FAIL_THRESHOLD = 2;
const ANISKIP_TIMEOUT_MS = 6000;

function log(...args) { if (!DEBUG) return; try { kino.log("[animeav1]", ...args); } catch (_) {} }

// ---------- Request limiter ----------
let _activeFetches = 0;
const _fetchQueue = [];
async function _acquireFetchSlot() {
  if (_activeFetches < MAX_CONCURRENT_FETCHES) { _activeFetches++; return; }
  await new Promise((resolve) => _fetchQueue.push(resolve));
  _activeFetches++;
}
function _releaseFetchSlot() {
  _activeFetches = Math.max(0, _activeFetches - 1);
  const next = _fetchQueue.shift();
  if (next) next();
}
async function limitedFetch(url, options) {
  await _acquireFetchSlot();
  try { return await kino.fetch(url, options); }
  finally { _releaseFetchSlot(); }
}

// ---------- Circuit breaker AniList ----------
let _anilistBlockedUntil = 0;
let _anilistFailStreak = 0;
function _anilistIsBlocked() { return Date.now() < _anilistBlockedUntil; }
function _anilistRecordFailure() {
  _anilistFailStreak++;
  if (_anilistFailStreak >= ANILIST_FAIL_THRESHOLD) {
    _anilistBlockedUntil = Date.now() + ANILIST_BLOCK_MS;
    _anilistFailStreak = 0;
    log("AniList circuit breaker ABIERTO por", ANILIST_BLOCK_MS, "ms");
  }
}
function _anilistRecordSuccess() { _anilistFailStreak = 0; }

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
  return {
    audio: getConfig("audio") || "sub",
    servidor: getConfig("servidor") || "auto",
    cache_enabled: true, locked: false,
    anilist_enrich: getConfig("anilist_enrich") !== false,
    enable_aniskip: getConfig("enable_aniskip") !== false,
  };
}
function anilistEnrichEnabled() {
  try {
    const v = getConfig("anilist_enrich");
    return v === undefined ? true : !!v;
  } catch (_) { return true; }
}
function aniskipEnabled() {
  try {
    const v = getConfig("enable_aniskip");
    return v === undefined ? true : !!v;
  } catch (_) { return true; }
}

// ---------- Cachés ----------
const paramCache = new Map();
let homeCache = null, homeCacheTs = 0;
let baselineIds = null, baselineTs = 0;
let calWeekPromise = null, calWeekTs = 0;
let topWeekCache = null, topWeekTs = 0;
let cdnOkCache = null;
const anilistMediaCache = new Map();
const anilistImageCache = new Map();

function cacheFresh(ts, ttl = CACHE_TTL_MS) { return ts && Date.now() - ts < ttl; }
function clearInMemoryCaches() {
  homeCache = null; homeCacheTs = 0;
  baselineIds = null; baselineTs = 0;
  calWeekPromise = null; calWeekTs = 0;
  topWeekCache = null; topWeekTs = 0;
  cdnOkCache = null;
  paramCache.clear();
  anilistMediaCache.clear();
  anilistImageCache.clear();
  _anilistFailStreak = 0;
  _anilistBlockedUntil = 0;
}

// ---------- Persistencia ----------
async function saveProgress(slug, epId, time, media) {
  if (!slug || epId === undefined || epId === null) return;
  const t = Number(time);
  if (!Number.isFinite(t) || t < 0) return;

  const storage = (await kino.storage.get("history")) || {};
  storage[`${slug}_${epId}`] = { time: t, ts: Date.now() };
  await kino.storage.set("history", storage);

  try {
    if (typeof kino !== "undefined" && kino.progress && typeof kino.progress.set === "function") {
      const parts = String(epId).split("-");
      const season = parts[0] || "1";
      const episode = parts[1] || "1";
      const id = `${slug}:${epId}`;
      const ref = `${slug}/${season}/${episode}`;
      const title = (media && media.title) || slug;
      const poster = (media && media.id) ? `${CDN}/covers/${media.id}.jpg` : undefined;
      const label = `T${season} E${episode}`;

      let alreadyRegistered = false;
      try {
        const raw = await kino.progress.list();
        const existing = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
        alreadyRegistered = existing.some((e) => e && (e.id === id || (e.resume && e.resume.ref === ref)));
      } catch (_) {}

      if (!alreadyRegistered) {
        const payload = {
          id, fraction: 0.05, title, label,
          resume: { ref, slug, season: parseInt(season, 10) || 1, episode: parseInt(episode, 10) || 1 },
        };
        if (poster) payload.poster = poster;
        await kino.progress.set(payload);
        log("Registrado en kino.progress:", id);
      }
    }
  } catch (e) { log("kino.progress.set failed:", e?.message); }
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
  let r;
  try {
    r = await limitedFetch(`${BASE}${path}/__data.json`, {
      headers: { Accept: "application/json" },
      timeoutMs: FETCH_CRITICAL_TIMEOUT_MS,
    });
  } catch (e) {
    const msg = e?.message || "fetch error";
    if (/timeout/i.test(msg)) throw kino.error("unavailable", `${what}: timeout`);
    throw kino.error("unavailable", `${what}: ${msg}`);
  }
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
  // Exponer IDs externos para que Kino los propague a segments()
  const extIds = {};
  if (media.malId && /^\d+$/.test(String(media.malId))) extIds.mal = String(media.malId);
  if (media.anilistId && /^\d+$/.test(String(media.anilistId))) extIds.anilist = String(media.anilistId);
  if (Object.keys(extIds).length > 0) item.ids = extIds;
  return item;
}

// ---------- AniList helpers de imágenes (batch) ----------
async function resolveAniListImagesBatch(items) {
  if (!anilistEnrichEnabled()) return new Map();
  if (_anilistIsBlocked()) return new Map();

  const result = new Map();
  const toFetch = [];
  for (const it of items) {
    if (!it?.ref || !it?.title) continue;
    const cached = anilistImageCache.get(it.ref);
    if (cached && cacheFresh(cached.ts)) {
      if (cached.poster) result.set(it.ref, cached);
    } else { toFetch.push(it); }
  }
  if (toFetch.length === 0) return result;

  const CHUNK = 15;
  for (let i = 0; i < toFetch.length; i += CHUNK) {
    if (_anilistIsBlocked()) break;
    const chunk = toFetch.slice(i, i + CHUNK);
    const aliases = chunk.map((it, idx) =>
      `m${idx}: Media(search: ${JSON.stringify(String(it.title).trim())}, type: ANIME) { id coverImage { extraLarge large } bannerImage }`
    ).join("\n  ");
    const query = `query {\n  ${aliases}\n}`;

    try {
      const data = await anilistQuery(query, {});
      if (!data) continue;
      for (let idx = 0; idx < chunk.length; idx++) {
        const m = data[`m${idx}`];
        const it = chunk[idx];
        if (m && (m.coverImage?.extraLarge || m.coverImage?.large || m.bannerImage)) {
          const entry = {
            poster:   m.coverImage?.extraLarge || m.coverImage?.large || null,
            backdrop: m.bannerImage || m.coverImage?.extraLarge || m.coverImage?.large || null,
            anilistId: m.id, ts: Date.now(),
          };
          anilistImageCache.set(it.ref, entry);
          if (entry.poster) result.set(it.ref, entry);
        } else {
          anilistImageCache.set(it.ref, { poster: null, backdrop: null, ts: Date.now() });
        }
      }
    } catch (e) { log("resolveAniListImagesBatch chunk error:", e?.message); }
  }
  return result;
}

async function enrichWithAniList(items) {
  if (!items || items.length === 0) return items;
  if (!anilistEnrichEnabled() || _anilistIsBlocked()) return items;
  try {
    const imageMap = await resolveAniListImagesBatch(items);
    return items.map((it) => {
      const imgs = imageMap.get(it.ref);
      if (imgs && imgs.poster) return { ...it, poster: imgs.poster, backdrop: imgs.backdrop || imgs.poster };
      return it;
    });
  } catch (e) { log("enrichWithAniList error:", e?.message); return items; }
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
  let r;
  try {
    r = await limitedFetch(`${BASE}/catalogo/__data.json?search=${enc}` + (page > 1 ? `&page=${page}` : ""), {
      headers: { Accept: "application/json" }, timeoutMs: FETCH_CRITICAL_TIMEOUT_MS,
    });
  } catch (e) {
    if (/timeout/i.test(e?.message || "")) throw kino.error("unavailable", "search: timeout");
    throw kino.error("unavailable", "search: " + (e?.message || "fetch"));
  }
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
    return await enrichWithAniList(unique.slice(0, 100));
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
  if (!Array.isArray(list) || list.length === 0) return null;
  if (Number.isInteger(seasonNum) && Number.isInteger(episodeNum)) {
    for (const e of list) { const d = deriveSeasonAndNumber(e); if (d && d.season === seasonNum && d.number === episodeNum) return e; }
  }
  if (Number.isInteger(episodeNum)) {
    for (const e of list) if (Number(e?.number) === episodeNum) return e;
  }
  if (Number.isInteger(episodeNum)) {
    for (const e of list) { const d = deriveSeasonAndNumber(e); if (d && d.number === episodeNum) return e; }
  }
  if (Number.isInteger(episodeNum) && episodeNum >= 1 && episodeNum <= list.length) return list[episodeNum - 1];
  return null;
}

const ANILIST_EP_FRAGMENT = `
  id
  idMal
  title { romaji english native }
  coverImage { extraLarge large }
  bannerImage
  description
  seasonYear
  streamingEpisodes { title thumbnail url site }
`;

async function fetchAniListFull(media) {
  const cacheKey = String(media?.id || media?.slug || "");
  const cached = anilistMediaCache.get(cacheKey);
  if (cached && cacheFresh(cached.ts)) return cached.data;
  if (_anilistIsBlocked()) return null;

  const anilistId = media?.anilistId || media?.anilist_id;
  const malId     = media?.malId     || media?.mal_id;
  const malOk     = malId && /^\d+$/.test(String(malId));

  let query, variables;
  if (anilistId && /^\d+$/.test(String(anilistId))) {
    query = `query ($id: Int) { Media(id: $id, type: ANIME) { ${ANILIST_EP_FRAGMENT} } }`;
    variables = { id: Number(anilistId) };
  } else if (malOk) {
    query = `query ($idMal: Int) { Media(idMal: $idMal, type: ANIME) { ${ANILIST_EP_FRAGMENT} } }`;
    variables = { idMal: Number(malId) };
  } else if (media?.title) {
    query = `query ($search: String) { Media(search: $search, type: ANIME) { ${ANILIST_EP_FRAGMENT} } }`;
    variables = { search: String(media.title) };
  } else {
    anilistMediaCache.set(cacheKey, { ts: Date.now(), data: null });
    return null;
  }

  try {
    const data = await anilistQuery(query, variables);
    const m = data?.Media || null;
    anilistMediaCache.set(cacheKey, { ts: Date.now(), data: m });
    return m;
  } catch (e) {
    log("AniList full fetch error:", e?.message);
    anilistMediaCache.set(cacheKey, { ts: Date.now(), data: null });
    return null;
  }
}

function parseAniEpisodeNumber(title) {
  const m = String(title || "").match(/(?:episode|episodio|ep\.?|cap(?:[ií]tulo)?|cap\.?)\s*(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}
function findAniListEpisode(aniData, originalNum, relativeNum) {
  const list = aniData?.streamingEpisodes || [];
  if (list.length === 0) return null;
  const numMap = new Map();
  for (const ep of list) {
    const n = parseAniEpisodeNumber(ep.title);
    if (n !== null && !numMap.has(n)) numMap.set(n, ep);
  }
  if (numMap.size > 0) {
    if (numMap.has(originalNum)) return numMap.get(originalNum);
    if (numMap.has(relativeNum)) return numMap.get(relativeNum);
  } else {
    if (originalNum >= 1 && originalNum <= list.length) return list[originalNum - 1];
    if (relativeNum >= 1 && relativeNum <= list.length) return list[relativeNum - 1];
  }
  return null;
}
function cleanAniEpisodeTitle(title, fallbackNum) {
  const t = String(title || "").trim();
  if (!t) return `Episodio ${fallbackNum}`;
  const cleaned = t.replace(/^(?:episode|episodio|cap(?:[ií]tulo)?|ep\.?)\s*\d+\s*[-–—:]\s*/i, "").trim();
  if (!cleaned || /^\d+$/.test(cleaned)) return `Episodio ${fallbackNum}`;
  return cleaned;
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

  const aniData = await fetchAniListFull(media);
  const aniPoster   = aniData?.coverImage?.extraLarge || aniData?.coverImage?.large || null;
  const aniBackdrop = aniData?.bannerImage || null;

  const extIds = {};
  if (aniData?.idMal) extIds.mal = String(aniData.idMal);
  else if (media.malId && /^\d+$/.test(String(media.malId))) extIds.mal = String(media.malId);
  if (aniData?.id) extIds.anilist = String(aniData.id);
  else if (media.anilistId && /^\d+$/.test(String(media.anilistId))) extIds.anilist = String(media.anilistId);

  const series = {
    title: media.title,
    poster: aniPoster || `${CDN}/covers/${id}.jpg`,
    backdrop: aniBackdrop || `${CDN}/backdrops/${id}.jpg`,
  };
  if (Object.keys(extIds).length > 0) series.ids = extIds;
  if (media.synopsis) series.overview = String(media.synopsis).trim();
  else if (aniData?.description) series.overview = String(aniData.description).replace(/<[^>]*>?/gm, "").trim();
  const year = String(media.startDate || "").slice(0, 4);
  if (/^\d{4}$/.test(year)) series.year = year;
  else if (aniData?.seasonYear) series.year = String(aniData.seasonYear);

  const seasonsMap = new Map();
  for (const e of rawEps) {
    const d = deriveSeasonAndNumber(e);
    if (!seasonsMap.has(d.season)) seasonsMap.set(d.season, []);

    const aniEp    = findAniListEpisode(aniData, d.original, d.number);
    const aniThumb = aniEp?.thumbnail && /^https?:\/\//.test(aniEp.thumbnail) ? aniEp.thumbnail : null;
    const still    = aniThumb || `${CDN}/screenshots/${id}/${d.original}.jpg`;
    const epTitle  = aniEp?.title
      ? cleanAniEpisodeTitle(aniEp.title, d.number)
      : `Episodio ${d.number}`;

    const epItem = {
      season: d.season, number: d.number, originalNumber: d.original,
      ref: `${slug}/${d.season}/${d.number}`,
      title: epTitle, overview: e.synopsis || null, still,
    };
    if (Object.keys(extIds).length > 0) epItem.ids = extIds;
    seasonsMap.get(d.season).push(epItem);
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
  const r = await limitedFetch(embedUrl, { headers: { "User-Agent": BROWSER_UA }, timeoutMs: FETCH_DEFAULT_TIMEOUT_MS });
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
    const r = await limitedFetch(url, { headers: { "User-Agent": BROWSER_UA }, timeoutMs: FETCH_DEFAULT_TIMEOUT_MS });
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
  const r = await limitedFetch(url, { headers: Object.assign({ Range: "bytes=0-1" }, headers), timeoutMs: 8000 });
  if (r.status !== 200 && r.status !== 206) throw new Error("checkVideo HTTP " + r.status);
  return r;
}
async function checkHls(url, headers) {
  const get = async (u, h) => { const r = await limitedFetch(u, { headers: h, timeoutMs: 8000 }); if (r.status !== 200 && r.status !== 206) throw new Error("checkHls HTTP " + r.status); return r; };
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
  const r = await limitedFetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" }, timeoutMs: FETCH_DEFAULT_TIMEOUT_MS });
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
  const r = await limitedFetch(embedUrl, { headers: { "User-Agent": BROWSER_UA, Referer: BASE + "/" }, timeoutMs: FETCH_DEFAULT_TIMEOUT_MS });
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
  const r = await limitedFetch(api, { headers, timeoutMs: FETCH_DEFAULT_TIMEOUT_MS });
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
  if (!target) throw kino.error("not_found", `resolve: ep ${season}/${episode} not found (${media.episodes?.length || 0} eps disponibles)`);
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
        try { await saveProgress(slug, `${seasonNum || 1}-${target.number || episodeNum || 1}`, 0, media); } catch (_) {}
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
  let r;
  try {
    r = await limitedFetch(`${BASE}/catalogo/__data.json${qs ? "?" + qs : ""}`, {
      headers: { Accept: "application/json" }, timeoutMs: FETCH_CRITICAL_TIMEOUT_MS,
    });
  } catch (e) {
    if (/timeout/i.test(e?.message || "")) throw kino.error("unavailable", "catalog: timeout");
    throw kino.error("unavailable", "catalog: " + (e?.message || "fetch"));
  }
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
async function parallelLimitSettled(items, limit, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += limit) {
    const batch = items.slice(i, i + limit);
    const results = await Promise.allSettled(batch.map(fn));
    for (const r of results) {
      if (r.status === "fulfilled" && r.value) out.push(r.value);
      else if (r.status === "rejected") log("parallelLimitSettled rejected:", r.reason?.message);
    }
  }
  return out;
}
async function checkCdnOnce() {
  if (cdnOkCache !== null) return cdnOkCache;
  try {
    const r = await limitedFetch(`${CDN}/covers/1.jpg`, { headers: { Range: "bytes=0-0" }, timeoutMs: 5000 });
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
  if (_anilistIsBlocked()) throw new Error("AniList temporarily blocked by circuit breaker");
  let r;
  try {
    r = await limitedFetch(ANILIST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": BROWSER_UA },
      body: JSON.stringify({ query, variables }),
      timeoutMs: ANILIST_TIMEOUT_MS,
    });
  } catch (e) {
    _anilistRecordFailure();
    throw new Error("AniList fetch: " + (e?.message || "error"));
  }
  if (r.status === 429) { _anilistRecordFailure(); throw new Error("AniList HTTP 429"); }
  if (!r.ok) throw new Error("AniList HTTP " + r.status);
  _anilistRecordSuccess();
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

// ---------- Top Semanal ----------
async function fetchTopWeek() {
  if (cacheFresh(topWeekTs, TOP_CACHE_TTL_MS) && topWeekCache) return topWeekCache;
  try {
    const query = `query { Page(page: 1, perPage: ${TOP_LIMIT}) { media(type: ANIME, sort: TRENDING_DESC) { id title { romaji english native } description coverImage { extraLarge } bannerImage seasonYear } } }`;
    const data = await anilistQuery(query, {});
    const media = data.Page?.media || [];
    const items = media.map((m) => {
      const title = m.title.romaji || m.title.english || m.title.native;
      const it = {
        id: `anilist:${m.id}`, ref: `cal:${m.id}`, title, kind: "series",
        poster: m.coverImage?.extraLarge, backdrop: m.bannerImage || m.coverImage?.extraLarge,
      };
      if (m.description) it.overview = m.description.replace(/<[^>]*>?/gm, "").trim().slice(0, 300);
      if (m.seasonYear) it.year = String(m.seasonYear);
      return it;
    }).filter((it) => it.poster || it.backdrop);
    if (items.length === 0) throw new Error("empty");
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
    const r = await limitedFetch(`${BASE}/catalogo/__data.json?search=${enc}`, {
      headers: { Accept: "application/json" }, timeoutMs: FETCH_CRITICAL_TIMEOUT_MS,
    });
    if (!r.ok) return null;
    const body = await r.json();
    const nodes = (body.nodes || []).filter((n) => n?.type === "data" && Array.isArray(n.data));
    if (nodes.length === 0) return null;
    const data = unflatten(nodes[nodes.length - 1].data);
    const results = (data.results || []).filter((m) => m?.slug);
    if (results.length === 0) return null;
    const clean = String(title).toLowerCase().trim();
    const exact = results.find((m) => String(m.title || "").toLowerCase().trim() === clean);
    if (exact) return exact.slug;
    const partial = results.find((m) => {
      const t = String(m.title || "").toLowerCase().trim();
      return t.includes(clean) || clean.includes(t);
    });
    if (partial) return partial.slug;
    return results[0].slug;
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
  const title = decodeURIComponent(parts.slice(2).join(":") || "");
  if (!title) throw kino.error("not_found", "Título vacío");
  const slug = await av1FindSlug(title);
  if (!slug) throw kino.error("not_found", `No encontrado en AV1: ${title}`);
  return resolve(slug, 1, episodeNum);
}

// ============================================================
// AniSkip (segments) — INTEGRADO DESDE JUAN-SKIP
// ============================================================

async function resolveMalIdFromAniList(anilistId, showTitle) {
  if (_anilistIsBlocked()) return null;
  try {
    let query, variables;
    if (anilistId && Number.isInteger(Number(anilistId))) {
      query = "query ($id: Int) { Media(id: $id, type: ANIME) { idMal } }";
      variables = { id: Number(anilistId) };
    } else if (showTitle && typeof showTitle === "string" && showTitle.trim().length > 1) {
      query = "query ($search: String) { Media(search: $search, type: ANIME) { idMal } }";
      variables = { search: showTitle.trim() };
    } else {
      return null;
    }
    const data = await anilistQuery(query, variables);
    return data?.Media?.idMal || null;
  } catch (e) {
    log("resolveMalIdFromAniList failed:", e?.message);
    return null;
  }
}

async function fetchAniSkipSegments(malId, episode, durationMs) {
  if (!malId || !episode || episode <= 0) return [];
  const episodeLength = durationMs && durationMs > 0 ? Math.round(durationMs / 1000) : 0;
  const url = `${ANISKIP_API}/${encodeURIComponent(malId)}/${encodeURIComponent(episode)}` +
    `?types=op&types=ed&types=mixed-op&types=mixed-ed&types=recap&episodeLength=${episodeLength}`;

  let res;
  try {
    res = await limitedFetch(url, { headers: { Accept: "application/json" }, timeoutMs: ANISKIP_TIMEOUT_MS });
  } catch (e) {
    log("AniSkip fetch failed:", e?.message);
    return [];
  }
  if (!res || !res.ok) return [];

  let data;
  try { data = await res.json(); } catch (_) { return []; }
  if (!data || !data.found || !Array.isArray(data.results)) return [];

  const segments = [];
  for (const item of data.results) {
    if (!item || !item.interval) continue;
    const { startTime, endTime } = item.interval;
    if (typeof startTime !== "number" || typeof endTime !== "number") continue;

    const startMs = Math.round(startTime * 1000);
    const endMs = Math.round(endTime * 1000);
    if (startMs < 0 || endMs - startMs < 1000) continue;

    let type = null;
    if (item.skipType === "op" || item.skipType === "mixed-op") {
      type = "intro";
    } else if (item.skipType === "ed" || item.skipType === "mixed-ed") {
      if (startMs > 180000 || (durationMs && startMs > durationMs * 0.4)) {
        type = "outro";
      }
    } else if (item.skipType === "recap") {
      type = "recap";
    }
    if (type) segments.push({ type, startMs, endMs });
  }
  return segments;
}

function cleanSkipSegments(list, durationMs) {
  const validTypes = ["intro", "outro", "recap"];
  const knownDuration = Number.isInteger(durationMs) && durationMs > 0;
  const valid = [];
  for (const seg of list) {
    if (!seg || typeof seg !== "object") continue;
    if (!validTypes.includes(seg.type)) continue;
    if (!Number.isInteger(seg.startMs) || !Number.isInteger(seg.endMs)) continue;
    if (seg.startMs < 0) continue;
    let end = seg.endMs;
    if (knownDuration) {
      if (seg.startMs >= durationMs) continue;
      end = Math.min(end, durationMs);
    }
    if (end - seg.startMs < 1000) continue;
    valid.push({ type: seg.type, startMs: seg.startMs, endMs: end });
  }
  const intros = valid.filter((s) => s.type === "intro");
  const earlyRecap = valid.find((s) => s.type === "recap" && s.startMs < 180000 && s.endMs > s.startMs);
  if (earlyRecap) {
    if (intros.length === 0) {
      valid.push({ type: "intro", startMs: earlyRecap.startMs, endMs: earlyRecap.endMs });
    } else {
      const firstIntro = intros.sort((a, b) => a.startMs - b.startMs)[0];
      if (firstIntro.startMs >= earlyRecap.startMs && firstIntro.startMs <= earlyRecap.endMs + 5000) {
        firstIntro.startMs = earlyRecap.startMs;
      }
    }
  }
  valid.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const kept = [];
  for (const seg of valid) {
    if (kept.some((k) => k.type === seg.type && seg.startMs < k.endMs && k.startMs < seg.endMs)) continue;
    kept.push(seg);
    if (kept.length >= 10) break;
  }
  return kept;
}

export async function segments(query) {
  if (!query || typeof query !== "object") return [];
  if (!aniskipEnabled()) return [];
  if (_anilistIsBlocked()) return [];

  const queryIds = query.ids || {};
  const showIds = query.show?.ids || {};

  let malId = queryIds.mal || showIds.mal || null;
  const anilistId = queryIds.anilist || showIds.anilist || null;
  const title = query.show?.title || query.title || null;
  const kind = query.kind || null;
  const season = typeof query.season === "number" ? query.season : null;
  let episode = typeof query.episode === "number" ? query.episode : null;
  const durationMs = query.durationMs && Number.isInteger(query.durationMs) && query.durationMs > 0
    ? query.durationMs : null;

  if ((!episode || episode <= 0) && kind === "movie") {
    episode = 1;
  }
  if (!episode || episode <= 0) return [];

  if (!malId && (anilistId || title)) {
    malId = await resolveMalIdFromAniList(anilistId, title);
  }
  if (!malId) {
    log("segments: no se pudo resolver malId", { anilistId, title, kind });
    return [];
  }

  log("segments: consultando AniSkip", { malId, episode, season, durationMs });
  const rawSegments = await fetchAniSkipSegments(malId, episode, durationMs);
  return cleanSkipSegments(rawSegments, durationMs);
}

// ---------- Continuar viendo ----------
const CONTINUE_LIMIT = 15;

// Extrae los items de "Continuar viendo". Lo usan tanto buildContinueWatchingRow() (para el
// título) como browse("continue") (para la pantalla "Ver más"). Comparte la misma lógica: primero
// kino.progress.list(), y si está vacío, fallback al historial propio (kino.storage["history"]).
async function getContinueWatchingItems() {
  let items = [];

  if (typeof kino !== "undefined" && kino.progress && typeof kino.progress.list === "function") {
    try {
      let raw;
      try { raw = await kino.progress.list({ limit: CONTINUE_LIMIT }); }
      catch (_) { raw = await kino.progress.list(); }
      const progressItems = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
      if (progressItems.length > 0) {
        for (const p of progressItems) {
          if (!p) continue;
          let ref = null;
          if (p.resume && typeof p.resume === "object") {
            ref = p.resume.ref || p.resume.slug || p.resume.id || null;
          }
          if (!ref) ref = p.ref || p.id;
          if (!ref) continue;

          const item = {
            id: String(p.id || ref),
            ref: String(ref),
            title: String(p.title || "Sin título"),
            kind: p.kind || "series",
            poster: p.poster || "",
            backdrop: p.backdrop || p.poster || "",
          };
          if (p.label) item.badges = [String(p.label)];
          if (typeof p.fraction === "number" && p.fraction > 0 && p.fraction <= 1) {
            item.progress = p.fraction;
          }
          items.push(item);
        }
      }
    } catch (e) { log("kino.progress.list failed:", e?.message); }
  }

  if (items.length === 0) {
    try {
      const history = await getHistory();
      const entries = Object.entries(history || {})
        .filter(([_, v]) => v && typeof v.ts === "number")
        .sort((a, b) => b[1].ts - a[1].ts)
        .slice(0, CONTINUE_LIMIT);

      if (entries.length > 0) {
        const parsed = [];
        for (const [key, val] of entries) {
          const sep = key.lastIndexOf("_");
          if (sep <= 0) continue;
          const slug = key.substring(0, sep);
          const epPart = key.substring(sep + 1);
          const dash = epPart.indexOf("-");
          let season = 1, episode = 1;
          if (dash >= 0) {
            season = parseInt(epPart.substring(0, dash), 10) || 1;
            episode = parseInt(epPart.substring(dash + 1), 10) || 1;
          } else {
            episode = parseInt(epPart, 10) || 1;
          }
          parsed.push({ slug, season, episode, ts: val.ts });
        }

        const uniqueSlugs = [...new Set(parsed.map((p) => p.slug))];
        const mediaMap = new Map();
        await parallelLimit(uniqueSlugs, 4, async (slug) => {
          try {
            const data = await loadData(`/media/${slug}`, "history");
            if (data && data.media) mediaMap.set(slug, data.media);
          } catch (_) {}
        });

        for (const p of parsed) {
          const media = mediaMap.get(p.slug);
          if (!media) continue;
          const baseItem = toItem(media);
          items.push({
            ...baseItem,
            ref: `${p.slug}/${p.season}/${p.episode}`,
            kind: "series",
            badges: [`T${p.season} E${p.episode}`],
          });
        }
      }
    } catch (e) { log("history fallback failed:", e?.message); }
  }

  return items;
}

async function buildContinueWatchingRow() {
  try {
    const items = await getContinueWatchingItems();
    if (items.length === 0) return null;
    return {
      id: "continue", title: "Continuar viendo", titleEn: "Continue Watching",
      ref: "continue", items: items,
    };
  } catch (e) {
    log("buildContinueWatchingRow error:", e?.message);
    return null;
  }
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
      if (items.length === 0 && (id === "emi" || id === "latest" || id === "ord")) {
        const d = await loadHome();
        items = dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean));
      }
    }
  } catch (e) { log("row", id, "failed:", e?.message); }
  if (items.length === 0) return null;

  let sliced = items.slice(0, HOME_ROW_LIMIT);
  // eps conserva los screenshots de episodio (no los reemplaza con el banner genérico de AniList)
  if (id !== "eps") sliced = await enrichWithAniList(sliced);

  const row = { id, title, titleEn: title, items: sliced };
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
  { id: "continue", builder: "continue" },
  { id: "today",    builder: "today" },
  { id: "top_week", builder: "top_week" },
  { id: "emi",      title: "En Emisión",        builder: "catalog", ref: "emi" },
  // NUEVO: "Últimos Episodios" justo después de "En Emisión"
  { id: "eps",      title: "Últimos Episodios", builder: "catalog", ref: "eps" },
  { id: "latest",   title: "Últimos Agregados", builder: "catalog", ref: "latest" },
  { id: "ord",      title: "Populares",         builder: "catalog", ref: "ord" },
];
async function buildRowFromDef(def) {
  if (def.builder === "continue") return buildContinueWatchingRow();
  if (def.builder === "today") return buildTodayRow();
  if (def.builder === "top_week") return buildTopWeekRow();
  return buildCatalogRow(def.id, def.title, def.ref, def.genre);
}
async function buildHomeRows() { return await parallelLimitSettled(HOME_ROW_DEFS, 3, buildRowFromDef); }
async function buildCalendarRows() { return await parallelLimitSettled(CAL_WEEK, 3, buildCalendarDayRow); }
async function buildGenreRows() {
  const defs = Object.entries(MACRO_GENEROS).map(([name, slugs]) => ({
    id: `gen-${slugs[0]}`, title: name, builder: "catalog", ref: `gen:${slugs[0]}`, genre: "anime",
  }));
  return await parallelLimitSettled(defs, 4, buildRowFromDef);
}
async function rowsForTab(tab) {
  switch (tab) {
    case "home":     return buildHomeRows();
    case "calendar": return buildCalendarRows();
    case "tv":       return await parallelLimitSettled([{ id: "tv", title: "TV", builder: "catalog", ref: "tv" }], 1, buildRowFromDef);
    case "movies":   return await parallelLimitSettled([{ id: "movies", title: "Películas", builder: "catalog", ref: "peli" }], 1, buildRowFromDef);
    case "ovas":     return await parallelLimitSettled([{ id: "ovas", title: "OVAs", builder: "catalog", ref: "ova" }], 1, buildRowFromDef);
    case "onas":     return await parallelLimitSettled([{ id: "onas", title: "ONAs", builder: "catalog", ref: "ona" }], 1, buildRowFromDef);
    case "specials": return await parallelLimitSettled([{ id: "specials", title: "Especiales", builder: "catalog", ref: "especial" }], 1, buildRowFromDef);
    case "genres":   return buildGenreRows();
    default:         return [];
  }
}
async function buildHeroes(rows, max = 5) {
  const heroes = [], seen = new Set();
  const heroRows = rows.filter((r) => r.id !== "continue").slice(0, 5);
  for (const row of heroRows) {
    for (const it of row.items) {
      if (heroes.length >= max) break;
      const img = it.poster || it.backdrop;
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

// ---------- Render tree ----------
const SIZES = [16, 24, 32, 40, 48, 64, 80, 96, 120, 160, 200, 240, 320, 400, 480, 560, 640];
const snap = (n) => SIZES.find((x) => x >= n) || SIZES[SIZES.length - 1];

function wordmark() {
  if (!LOGO_BASE64 || LOGO_BASE64.length < 50 || LOGO_BASE64.includes("aqui base") || LOGO_BASE64.includes("Base64 aqui")) {
    return { type: "Icon", name: "movie", color: "primary", size: 32 };
  }
  return {
    type: "Image", key: "logoIcon", url: LOGO_BASE64, aspect: "1:1", fit: "contain",
    h: 32, w: 32, alt: "AnimeAV1", altEn: "AnimeAV1",
    fallback: { type: "Icon", name: "movie" },
  };
}
function iconButton(key, icon, es, en, onPressed) {
  return { type: "IconButton", key, icon, labelText: es, labelTextEn: en, tooltip: es, tooltipEn: en, onPressed };
}
function appBar(tab, isSettings) {
  let backPress;
  if (isSettings) backPress = { route: { pop: true } };
  else if (tab === "home") backPress = { go: { close: true } };
  else backPress = "tab.home";

  return {
    type: "AppBar", mergeWithKinoBar: true, dense: true, divider: false,
    leading: {
      type: "IconButton", key: "backBtn", icon: "arrow_back",
      labelText: (tab === "home" && !isSettings) ? "Cerrar" : "Atrás",
      labelTextEn: (tab === "home" && !isSettings) ? "Close" : "Back",
      onPressed: backPress,
    },
    title: { type: "Row", crossAxisAlignment: "center", children: [ wordmark() ] },
    actions: [
      iconButton("searchBtn", "search", "Buscar", "Search", { go: { search: { q: "" } } }),
      iconButton("refreshBtn", "refresh", "Recargar", "Reload", "refreshCatalog"),
      iconButton("settingsBtn", "settings", "Ajustes", "Settings", "openSettings"),
    ],
  };
}
function tabsNode(tab) {
  return {
    type: "TabBar", key: "mainTabs", onChanged: "tab", value: tab, divider: false,
    tabs: TABS.map((t) => ({ value: t.id, label: t.label, labelEn: t.labelEn })),
  };
}
function headerNode(tab) {
  return {
    type: "Row", key: "customHeader", gap: 16, crossAxisAlignment: "center",
    padding: { start: 16, end: 16, top: 8, bottom: 8 },
    children: [{ type: "Row", flex: 1, children: [tabsNode(tab)] } ]
  };
}
function heroSlide(h, i) {
  const titleGo = { go: { title: { ref: h.ref, kind: h.kind, title: h.title } } };
  const playGo  = { go: { play:  { ref: h.ref, kind: h.kind, title: h.title } } };
  return {
    type: "heroCard", key: `slide-${i}`, h: 380, title: h.title, text: h.text, image: h.image,
    buttons: [
      { type: "ElevatedButton", key: `splay-${i}`, icon: "play", labelText: "Ver ahora", labelTextEn: "Watch now", onPressed: playGo },
      { type: "ElevatedButton", key: `sinfo-${i}`, icon: "info", labelText: "Más info", labelTextEn: "More info", onPressed: titleGo },
    ],
  };
}
function heroCarousel(heroes) {
  if (heroes.length === 0) return { type: "Spacer", key: "heroGap", h: 56 };
  const slides = heroes.map((h, i) => heroSlide(h, i));
  if (slides.length === 1) return slides[0];
  return { type: "PageView", key: "hero", autoPlayMs: 6000, children: slides };
}
function top10Node(items) {
  const posterW = 110, posterH = 165;
  const cellW = snap(posterW), cellH = snap(posterH);
  const cell = (c, i) => {
    const isTop3 = i < 3;
    const colors = ["#FFD700", "#C0C0C0", "#CD7F32"];
    const bgColor = isTop3 ? colors[i] : "#1a1428CC";
    const textColor = isTop3 ? "#000000" : "#00E5FF";
    return {
      type: "Stack", key: "top-" + c.id, w: cellW, h: cellH,
      onTap: { go: { search: { q: c.title } } },
      children: [
        { type: "Image", key: "topPoster-" + c.id, url: c.poster || c.backdrop, aspect: "2:3", fit: "cover",
          w: cellW, h: cellH, radius: "medium", alt: c.title, altEn: c.title, positioned: { left: 0, top: 0 } },
        { type: "Column", key: "numBox-" + c.id, positioned: { left: 6, bottom: 6 }, background: bgColor,
          radius: "small", padding: { start: 10, end: 10, top: 0, bottom: 0 },
          children: [
            { type: "Text", key: "topN-" + c.id, style: "hero", bold: true,
              fontFamily: "Impact, Arial Black, sans-serif", color: textColor,
              text: String(i + 1), textEn: String(i + 1) }
          ] }
      ]
    };
  };
  return {
    type: "Column", key: "top10", gap: 8, children: [
      { type: "Text", key: "top10Title", style: "h5", bold: true, text: "Top 10 de la semana", textEn: "This week's Top 10" },
      { type: "SingleChildScrollView", key: "top10Row", direction: "horizontal", gap: 16, children: items.map(cell) }
    ]
  };
}
function railNode(row) {
  if (row.id === "top_week") return top10Node(row.items);
  const rail = { type: "titleRail", key: `rail-${row.id}`, title: row.title, titleEn: row.titleEn || row.title, items: row.items };
  if (row.ref) rail.ref = row.ref;
  return rail;
}
function errorTree(tab, err) {
  const msg = (err && (err.message || err.code)) || "Error de carga";
  return { type: "Scaffold", appBar: appBar(tab, false), onBack: tab !== "home" ? { state: { tab: "home" } } : { go: { close: true } },
    body: { type: "Column", key: "main", children: [
      headerNode(tab),
      { type: "MaterialBanner", key: "err", role: "error", text: `No pudimos cargar "${tab}".`, textEn: `We couldn't load "${tab}".`, action: { label: "Reintentar", labelEn: "Retry", onTap: "retry" } },
      { type: "Text", key: "errmsg", style: "caption", color: "muted", text: msg, textEn: msg, padding: 16 },
    ] } };
}
function fullTree(tab, rows, heroes) {
  return { type: "Scaffold", appBar: appBar(tab, false), onBack: tab !== "home" ? { state: { tab: "home" } } : { go: { close: true } },
    body: { type: "Column", key: "main", children: [
      headerNode(tab),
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

async function browseWithFallback(r, page) {
  const p = await paramsFor(r);
  if (p) {
    const res = await loadCatalog(p, page);
    return { items: await enrichWithAniList(res.items), next: page < res.totalPages ? String(page + 1) : undefined };
  }
  if (r === "emi" || r === "ord" || r === "latest") {
    try {
      const d = await loadHome();
      const items = dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean)).slice(0, PAGE_LIMIT);
      if (items.length > 0) return { items: await enrichWithAniList(items) };
    } catch (e) { log("browse fallback", r, "failed:", e?.message); }
    const res = await loadCatalog({}, page);
    const nonMovie = res.raw.filter((m) => !isMovie(m)).map(toItem).slice(0, PAGE_LIMIT);
    return {
      items: await enrichWithAniList(dedupe(nonMovie)),
      next: page < res.totalPages ? String(page + 1) : undefined,
    };
  }
  throw kino.error("unavailable", "browse: filter not supported " + r);
}

export async function browse(ref, cursor) {
  const r = String(ref);
  if (r.startsWith("cal_")) return calendarBrowse(r);
  if (r === "top_week") return { items: (await fetchTopWeek()).slice(0, PAGE_LIMIT) };
  // FIX: "Ver más" del row "Continuar viendo" llamaba browse("continue") y lanzaba error.
  if (r === "continue") return { items: await getContinueWatchingItems() };
  const page = Math.max(1, parseInt(cursor, 10) || 1);
  let res;

  if (r === "eps") {
    const d = await loadHome();
    const items = dedupe((d.latestEpisodes || []).map(mediaFromEpisode).filter(Boolean)).slice(0, PAGE_LIMIT);
    // Sin enrich: conservamos el screenshot del episodio, igual que en la fila del home
    return { items };
  }
  if (r === "serie") {
    res = await loadCatalog({}, page);
    res.items = res.raw.filter((m) => !isMovie(m)).map(toItem);
    const items = dedupe(res.items).slice(0, PAGE_LIMIT);
    return {
      items: await enrichWithAniList(items),
      next: page < res.totalPages ? String(page + 1) : undefined,
    };
  }
  return await browseWithFallback(r, page);
}