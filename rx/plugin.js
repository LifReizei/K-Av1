// AnimeAV1 Dynamic — v7.0.0 (LOADER)
// Carga dinámica Release/Dev desde GitHub con fallback.

const GITHUB_BASE = "https://raw.githubusercontent.com/TU_USUARIO/TU_REPO/main";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_FAILS = 3;

const STORAGE_KEYS = {
  code: "loader:code",
  channel: "loader:channel",
  fetchedAt: "loader:fetchedAt",
  fails: "loader:fails",
  forcedReload: "loader:forcedReload",
};

function log(...args) { try { kino.log("[dynamic]", ...args); } catch (_) {} }
function getConfig(key) {
  if (typeof kino !== "undefined" && kino.config?.get) return kino.config.get(key);
  return undefined;
}

const CHANNEL_URLS = {
  release: `${GITHUB_BASE}/plugin_release.js`,
  dev: `${GITHUB_BASE}/plugin_dev.js`,
};

let activeModule = null;
let activeChannel = null;

// ---------- DESCARGA Y CACHÉ ----------
async function downloadCode(channel) {
  const url = CHANNEL_URLS[channel];
  if (!url) throw new Error("Canal desconocido: " + channel);
  log("Descargando " + channel + " desde " + url);
  const r = await kino.fetch(url, {
    headers: { "User-Agent": "Kino-Loader/1.0", "Accept": "text/javascript" },
    timeoutMs: 12000,
  });
  if (!r.ok) throw new Error("HTTP " + r.status + " al descargar " + channel);
  const code = await r.text();
  if (!code || code.length < 100) throw new Error("Código descargado vacío o inválido");
  if (!/export\s+(async\s+)?function\s+(screen|resolve)/.test(code)) {
    throw new Error("El código no parece un plugin válido");
  }
  log("Código descargado: " + code.length + " bytes");
  return code;
}

async function cacheCode(channel, code) {
  await kino.storage.set(STORAGE_KEYS.code, code);
  await kino.storage.set(STORAGE_KEYS.channel, channel);
  await kino.storage.set(STORAGE_KEYS.fetchedAt, String(Date.now()));
  await kino.storage.set(STORAGE_KEYS.fails, "0");
}

async function getCachedCode(channel) {
  const cachedChannel = await kino.storage.get(STORAGE_KEYS.channel);
  const code = await kino.storage.get(STORAGE_KEYS.code);
  const fetchedAt = Number(await kino.storage.get(STORAGE_KEYS.fetchedAt) || 0);
  const forced = await kino.storage.get(STORAGE_KEYS.forcedReload) === "1";
  if (!code || cachedChannel !== channel || forced) return null;
  if (Date.now() - fetchedAt > CACHE_TTL_MS) return null;
  return code;
}

async function clearCache() {
  log("Limpiando caché");
  await kino.storage.remove(STORAGE_KEYS.code);
  await kino.storage.remove(STORAGE_KEYS.channel);
  await kino.storage.remove(STORAGE_KEYS.fetchedAt);
  await kino.storage.remove(STORAGE_KEYS.fails);
  await kino.storage.remove(STORAGE_KEYS.forcedReload);
  activeModule = null;
  activeChannel = null;
}

async function noteFailure() {
  const fails = Number(await kino.storage.get(STORAGE_KEYS.fails) || 0) + 1;
  await kino.storage.set(STORAGE_KEYS.fails, String(fails));
  log("Fallos acumulados: " + fails);
  if (fails >= MAX_FAILS) {
    log("⚠️ " + fails + " fallos consecutivos. Auto-cambiando a Release.");
    await kino.storage.set("version_channel", "release");
    await clearCache();
  }
}

// ---------- EJECUCIÓN DEL MÓDULO ----------
async function executeCode(code, channel) {
  // 1. import() desde data: URL
  try {
    log("Probando import() data: URL");
    const encoded = encodeBase64(code);
    const dataUrl = "data:application/javascript;charset=utf-8;base64," + encoded;
    const mod = await import(dataUrl);
    log("✅ import() data: exitoso");
    return mod;
  } catch (e) { log("import() data: falló: " + e.message); }

  // 2. import() desde blob: URL
  try {
    log("Probando import() blob: URL");
    if (typeof Blob !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      const blob = new Blob([code], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      const mod = await import(url);
      URL.revokeObjectURL(url);
      log("✅ import() blob: exitoso");
      return mod;
    }
    throw new Error("Blob/URL no disponibles");
  } catch (e) { log("import() blob: falló: " + e.message); }

  // 3. Evaluador manual (transforma ES modules a CommonJS)
  try {
    log("Probando evaluador manual (new Function)");
    const exports = {};
    const module = { exports };
    let cjs = code
      .replace(/export\s+async\s+function\s+(\w+)/g, "exports.$1 = async function $1")
      .replace(/export\s+function\s+(\w+)/g, "exports.$1 = function $1")
      .replace(/export\s+const\s+(\w+)\s*=/g, "const $1 = exports.$1 =")
      .replace(/export\s+let\s+(\w+)\s*=/g, "let $1 = exports.$1 =")
      .replace(/export\s+var\s+(\w+)\s*=/g, "var $1 = exports.$1 =")
      .replace(/^export\s+{.*?};?/gm, "");
    
    const fn = new Function("kino", "exports", "module", cjs);
    fn(kino, exports, module);
    log("✅ Evaluador manual exitoso");
    return exports;
  } catch (e) { log("Evaluador manual falló: " + e.message); }

  throw new Error("Ningún método de ejecución funcionó");
}

function encodeBase64(str) {
  try { if (typeof btoa === "function") return btoa(unescape(encodeURIComponent(str))); } catch (_) {}
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  let out = "";
  for (let i = 0; i < str.length; i += 3) {
    const a = str.charCodeAt(i), b = str.charCodeAt(i + 1), c = str.charCodeAt(i + 2);
    out += chars[(a >> 2) & 63];
    out += chars[((a & 3) << 4) | ((b || 0) >> 4)];
    out += isNaN(b) ? "=" : chars[((b & 15) << 2) | ((c || 0) >> 6)];
    out += isNaN(c) ? "=" : chars[c & 63];
  }
  return out;
}

// ---------- CARGA Y FALLBACK ----------
async function loadActiveModule() {
  const channel = String(getConfig("version_channel") || "release").toLowerCase();
  const validChannel = channel === "dev" ? "dev" : "release";

  if (activeModule && activeChannel === validChannel) return activeModule;

  if (activeChannel && activeChannel !== validChannel) {
    log("Canal cambió: " + activeChannel + " → " + validChannel + ". Limpiando.");
    await clearCache();
  }

  const cached = await getCachedCode(validChannel);
  let code = cached;
  if (!code) {
    log("Descargando canal: " + validChannel);
    try {
      code = await downloadCode(validChannel);
      await cacheCode(validChannel, code);
    } catch (e) {
      log("Descarga falló: " + e.message);
      if (validChannel === "dev") {
        log("Dev falló. Volviendo a Release automáticamente.");
        await kino.storage.set("version_channel", "release");
        return loadActiveModule();
      }
      throw new Error("No se pudo cargar ni Release. Usando modo embebido.");
    }
  }

  try {
    const mod = await executeCode(code, validChannel);
    activeModule = mod;
    activeChannel = validChannel;
    log("Módulo cargado: " + validChannel + (mod.version ? " v" + mod.version : ""));
    return mod;
  } catch (e) {
    log("Ejecución falló: " + e.message);
    await noteFailure();
    if (validChannel === "dev") {
      await kino.storage.set("version_channel", "release");
      await clearCache();
      return loadActiveModule();
    }
    throw e;
  }
}

// ---------- API PÚBLICA ----------
function fallbackScreen() {
  return {
    type: "Scaffold",
    body: {
      type: "Column", padding: 24, gap: 16,
      children: [
        { type: "Text", style: "h3", bold: true, text: "⚠️ Modo de emergencia", textEn: "⚠️ Emergency mode" },
        { type: "Text", text: "No se pudo cargar la versión desde GitHub. Verifica tu conexión o cambia el canal en Ajustes.", textEn: "Could not load the plugin version from GitHub. Check your connection or change the channel in Settings." },
        { type: "ElevatedButton", labelText: "Abrir Ajustes", labelTextEn: "Open Settings", onPressed: "openSettings" },
        { type: "TextButton", labelText: "Reintentar", labelTextEn: "Retry", onPressed: "retryLoader" }
      ]
    }
  };
}

export async function screen(ctx) {
  try {
    const mod = await loadActiveModule();
    if (typeof mod.screen === "function") return await mod.screen(ctx);
    return fallbackScreen();
  } catch (e) {
    log("screen error: " + e.message);
    return fallbackScreen();
  }
}

export async function screenEvent(ev) {
  const name = String(ev?.name || "");
  if (name === "retryLoader") {
    await clearCache();
    return screen(ev);
  }
  try {
    const mod = await loadActiveModule();
    if (typeof mod.screenEvent === "function") return await mod.screenEvent(ev);
    return undefined;
  } catch (e) {
    log("screenEvent error: " + e.message);
    return undefined;
  }
}

export async function resolve(ref) {
  const mod = await loadActiveModule();
  if (typeof mod.resolve === "function") return await mod.resolve(ref);
  throw new Error("Módulo no implementa resolve");
}

export async function episodes(ref) {
  const mod = await loadActiveModule();
  if (typeof mod.episodes === "function") return await mod.episodes(ref);
  throw new Error("Módulo no implementa episodes");
}

export async function search(q) {
  const mod = await loadActiveModule();
  if (typeof mod.search === "function") return await mod.search(q);
  return [];
}

export async function home() {
  const mod = await loadActiveModule();
  if (typeof mod.home === "function") return await mod.home();
  return [];
}

export async function browse(ref, cursor) {
  const mod = await loadActiveModule();
  if (typeof mod.browse === "function") return await mod.browse(ref, cursor);
  return { items: [] };
}

export async function clearCache() {
  await clearCache();
  try {
    const mod = await loadActiveModule();
    if (typeof mod.clearCache === "function") return await mod.clearCache();
  } catch (_) {}
}

export async function resetHosts() {
  const mod = await loadActiveModule();
  if (typeof mod.resetHosts === "function") return await mod.resetHosts();
}