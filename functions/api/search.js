/**
 * CariPreset — Endpoint Pencari Preset Alight Motion (5 MB) & XML
 * Berjalan sebagai Cloudflare Pages Function di /api/search.
 * Memindai Caption/Deskripsi, Bio Kreator, dan Komentar dari video YouTube & TikTok.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...CORS_HEADERS,
    },
  });

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/* ==========================================================================
   1. NORMALISASI TEKS BERGAYA UNICODE (SMALL-CAPS & FONT MATEMATIKA)
   ========================================================================== */
const SMALL_CAPS_MAP = {
  "ᴀ": "a", "ʙ": "b", "ᴄ": "c", "ᴅ": "d", "ᴇ": "e", "ғ": "f", "ɢ": "g",
  "ʜ": "h", "ɪ": "i", "ᴊ": "j", "ᴋ": "k", "ʟ": "l", "ᴍ": "m", "ɴ": "n",
  "ᴏ": "o", "ᴘ": "p", "ǫ": "q", "ʀ": "r", "s": "s", "ѕ": "s", "ᴛ": "t",
  "ᴜ": "u", "ᴠ": "v", "ᴡ": "w", "x": "x", "ʏ": "y", "ᴢ": "z",
};

function normalizeStylizedText(input) {
  if (!input) return "";
  let s = String(input).normalize("NFKD");
  s = s.replace(/[\u0300-\u036f]/g, "");
  let out = "";
  for (const ch of s) {
    out += SMALL_CAPS_MAP[ch] || ch;
  }
  return out.toLowerCase();
}

/* ==========================================================================
   2. VALIDASI & DETEKSI URL VIDEO YOUTUBE / TIKTOK
   ========================================================================== */
const ALLOWED_YT_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);

const ALLOWED_TT_HOSTS = new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vt.tiktok.com",
  "vm.tiktok.com",
]);

function extractCandidateUrl(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) {
    return { error: "Tempel link video TikTok atau YouTube terlebih dahulu.", code: "EMPTY_URL", status: 400 };
  }
  if (trimmed.length > 2048) {
    return { error: "Link terlalu panjang atau tidak valid.", code: "INVALID_URL", status: 400 };
  }

  const httpMatch = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
  let candidate = httpMatch ? httpMatch[0] : trimmed;

  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(?:www\.|m\.|music\.|vt\.|vm\.)?(?:youtube\.com|youtu\.be|tiktok\.com)\//i.test(candidate)) {
      candidate = "https://" + candidate;
    } else {
      return {
        error: "Link tidak valid. Gunakan link video YouTube (youtube.com / youtu.be) atau TikTok (tiktok.com / vt.tiktok.com).",
        code: "INVALID_URL",
        status: 400,
      };
    }
  }

  candidate = candidate.replace(/[),.!;'"\]>]+$/, "");

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      error: "Format link tidak valid. Periksa kembali tautan video yang ditempel.",
      code: "INVALID_URL",
      status: 400,
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (ALLOWED_YT_HOSTS.has(host)) {
    const videoId = extractYouTubeVideoId(parsed);
    if (!videoId) {
      return {
        error: "Link YouTube ini bukan halaman video. Tempel link video atau Shorts YouTube yang berisi preset.",
        code: "NOT_VIDEO_URL",
        status: 422,
      };
    }
    return { platform: "YouTube", url: parsed.toString(), videoId };
  }

  if (ALLOWED_TT_HOSTS.has(host)) {
    const ttInfo = inspectTikTokUrlShape(parsed);
    if (!ttInfo.valid) {
      return {
        error: "Link TikTok ini bukan halaman video. Tempel link video TikTok (misalnya tiktok.com/@kreator/video/... atau vt.tiktok.com/...).",
        code: "NOT_VIDEO_URL",
        status: 422,
      };
    }
    return { platform: "TikTok", url: parsed.toString(), ...ttInfo };
  }

  return {
    error: "Platform tidak didukung. Hanya link video YouTube dan TikTok yang dapat dicari presetnya.",
    code: "UNSUPPORTED_PLATFORM",
    status: 422,
  };
}

function extractYouTubeVideoId(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname;
  let id = "";

  if (host === "youtu.be") {
    id = path.split("/").filter(Boolean)[0] || "";
  } else if (path === "/watch") {
    id = urlObj.searchParams.get("v") || "";
  } else {
    const m = path.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[/?#]|$)/);
    if (m) id = m[1];
  }

  return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function inspectTikTokUrlShape(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname;

  if (host === "vt.tiktok.com" || host === "vm.tiktok.com") {
    const code = path.split("/").filter(Boolean)[0] || "";
    return code.length >= 4 ? { valid: true, isShort: true } : { valid: false };
  }

  const shortPath = path.match(/^\/t\/([A-Za-z0-9_-]{4,})/);
  if (shortPath) {
    return { valid: true, isShort: true };
  }

  const fullMatch = path.match(/^\/@([^/]+)\/(?:video|photo)\/(\d{10,24})/);
  if (fullMatch) {
    return {
      valid: true,
      isShort: false,
      username: fullMatch[1] !== "_" ? fullMatch[1] : "",
      videoId: fullMatch[2],
    };
  }

  const directMatch = path.match(/^\/(?:video|v)\/(\d{10,24})/);
  if (directMatch) {
    return { valid: true, isShort: false, username: "", videoId: directMatch[1] };
  }

  const itemParam = urlObj.searchParams.get("share_item_id") || urlObj.searchParams.get("item_id") || "";
  if (/^\d{10,24}$/.test(itemParam)) {
    return { valid: true, isShort: false, username: "", videoId: itemParam };
  }

  return { valid: false };
}

/* ==========================================================================
   3. HELPER HTTP & PARSER JSON SEIMBANG
   ========================================================================== */
async function safeFetchText(url, options = {}, timeoutMs = 8500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "user-agent": USER_AGENT,
        "accept-language": "id-ID,id;q=0.9,en-US;q=0.8",
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, url: res.url, text, headers: res.headers };
  } catch (err) {
    return { ok: false, status: 0, url, text: "", error: String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

function extractBalancedJson(html, marker) {
  const idx = html.indexOf(marker);
  if (idx === -1) return null;
  const braceStart = html.indexOf("{", idx + marker.length);
  if (braceStart === -1) return null;

  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(braceStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u002F/gi, "/")
    .replace(/\\\//g, "/");
}

function unwrapRedirectUrl(rawUrl) {
  let clean = decodeHtmlEntities(rawUrl).trim().replace(/[),.!;'"\]>*]+$/, "");
  try {
    const u = new URL(clean);
    const host = u.hostname.toLowerCase();
    if ((host.endsWith("youtube.com") && u.pathname === "/redirect") || host === "l.tiktok.com") {
      const target = u.searchParams.get("q") || u.searchParams.get("u");
      if (target && /^https?:\/\//i.test(target)) {
        clean = target.trim();
      }
    }
  } catch {
    // Biarkan apa adanya bila gagal diparse
  }
  return clean;
}

/* ==========================================================================
   4. KLASIFIKASI PRESET (5 MB) VS XML & DETEKSI KONTEKS
   ========================================================================== */
const PRESET_HOSTS = [
  "alight.link",
  "alightcreative.com",
  "alightmotion.app.link",
];

const XML_FILE_HOSTS = [
  "drive.google.com",
  "docs.google.com",
  "mediafire.com",
  "sfile.mobi",
  "dropbox.com",
  "dl.dropboxusercontent.com",
  "mega.nz",
  "terabox.com",
  "1024terabox.com",
  "teraboxapp.com",
  "pixeldrain.com",
  "pastebin.com",
  "gist.github.com",
  "raw.githubusercontent.com",
  "catbox.moe",
  "files.catbox.moe",
];

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "s.id",
  "tinyurl.com",
  "cutt.ly",
  "is.gd",
  "rb.gy",
  "shorturl.at",
  "rebrand.ly",
  "t.co",
  "tiny.cc",
]);

const BIO_HUB_HOSTS = new Set([
  "linktr.ee",
  "lynk.id",
  "heylink.me",
  "bio.link",
  "msha.ke",
  "beacons.ai",
  "taplink.cc",
  "desty.page",
  "carrd.co",
]);

const IGNORED_HOSTS = [
  "youtube.com",
  "youtu.be",
  "ytimg.com",
  "ggpht.com",
  "gstatic.com",
  "googleapis.com",
  "accounts.google.com",
  "support.google.com",
  "play.google.com",
  "apps.apple.com",
  "tiktok.com",
  "tiktokcdn.com",
  "tiktokv.com",
  "ttwstatic.com",
  "instagram.com",
  "facebook.com",
  "fb.watch",
  "twitter.com",
  "x.com",
  "threads.net",
  "wa.me",
  "whatsapp.com",
  "saweria.co",
  "trakteer.id",
  "sociabuzz.com",
  "ko-fi.com",
  "shopee.co.id",
  "shp.ee",
  "tokopedia.com",
  "lazada.co.id",
  "discord.gg",
  "discord.com",
  "spotify.com",
  "open.spotify.com",
  "soundcloud.com",
];

function hostMatches(host, list) {
  const h = host.toLowerCase().replace(/^www\./, "");
  return list.some((d) => h === d || h.endsWith("." + d));
}

function isSafePublicUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".test") ||
      h.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) ||
      h === "[::1]"
    ) {
      return false;
    }
    return h.includes(".");
  } catch {
    return false;
  }
}

const BARE_DOMAIN_REGEX =
  /(?:https?:\/\/[^\s"'<>]+|(?:(?:www\.)?(?:alight\.link|alightcreative\.com\/am\/share|drive\.google\.com\/(?:file|drive|open)|docs\.google\.com\/uc|mediafire\.com\/(?:file|download|folder)|sfile\.mobi|dropbox\.com\/s|mega\.nz\/(?:file|folder)|linktr\.ee|lynk\.id|heylink\.me|bio\.link|msha\.ke|beacons\.ai|taplink\.cc|desty\.page|bit\.ly|s\.id|tinyurl\.com|cutt\.ly|shorturl\.at)\/[^\s"'<>]+))/gi;

function extractRawLinksWithContext(text, source, sourceDetail = "") {
  if (!text) return [];
  const cleanText = decodeHtmlEntities(text);
  const lines = cleanText.split(/\r?\n/);
  const discovered = [];
  let currentNumber = null;
  let lastHeadingHint = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const normLine = normalizeStylizedText(line);
    const numMatch = normLine.match(/^(?:preset\s*#?\s*)?(\d{1,2})\s*[.):\-]/i);
    if (numMatch) {
      currentNumber = Number(numMatch[1]);
    }

    if (!/https?:\/\//i.test(line) && !BARE_DOMAIN_REGEX.test(line)) {
      BARE_DOMAIN_REGEX.lastIndex = 0;
      if (/\b(xml|5\s*mb|5mb|preset|dibawah|diatas|bawah|atas|sound|lagu|tutorial|cara\s+pasang)\b/i.test(normLine)) {
        lastHeadingHint = normLine;
      }
      continue;
    }

    BARE_DOMAIN_REGEX.lastIndex = 0;
    const prevNorm = i > 0 ? normalizeStylizedText(lines[i - 1]) : "";
    const contextNorm = `${lastHeadingHint} ${prevNorm} ${normLine}`.trim();

    let match;
    while ((match = BARE_DOMAIN_REGEX.exec(line)) !== null) {
      let raw = match[0];
      if (!/^https?:\/\//i.test(raw)) {
        raw = "https://" + raw.replace(/^\/+/, "");
      }
      const unwrapped = unwrapRedirectUrl(raw);
      if (!isSafePublicUrl(unwrapped)) continue;

      discovered.push({
        url: unwrapped,
        source,
        sourceDetail: sourceDetail || source,
        contextNorm,
        lineNorm: normLine,
        itemNumber: currentNumber,
      });
    }
  }

  return discovered;
}

async function resolveShortenerOnce(urlStr) {
  let current = urlStr;
  for (let hop = 0; hop < 3; hop++) {
    if (!isSafePublicUrl(current)) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    try {
      const res = await fetch(current, {
        method: "GET",
        redirect: "manual",
        headers: { "user-agent": USER_AGENT },
        signal: controller.signal,
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        const nextUrl = new URL(loc, current).toString();
        if (!isSafePublicUrl(nextUrl)) break;
        current = nextUrl;
        const nextHost = new URL(current).hostname.toLowerCase().replace(/^www\./, "");
        if (!SHORTENER_HOSTS.has(nextHost)) break;
        continue;
      }
      break;
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  return current;
}

async function expandBioHubLinks(hubUrl, sourceDetail) {
  const res = await safeFetchText(hubUrl, {}, 3600);
  if (!res.ok || !res.text) return [];
  const results = [];
  const anchorRegex = /<a[^>]+href=["'](https?:\/\/[^"'<>]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = anchorRegex.exec(res.text)) !== null) {
    const href = unwrapRedirectUrl(m[1]);
    const labelRaw = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!isSafePublicUrl(href)) continue;
    results.push({
      url: href,
      source: "Bio",
      sourceDetail: sourceDetail || "Tautan Bio",
      contextNorm: normalizeStylizedText(labelRaw),
      lineNorm: normalizeStylizedText(labelRaw),
      customTitle: labelRaw.slice(0, 70),
      itemNumber: null,
    });
  }
  // Juga pindai JSON tersemat (mis. __NEXT_DATA__ pada Linktree)
  const jsonUrls = [...res.text.matchAll(/"url"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/g)];
  for (const jm of jsonUrls) {
    const href = unwrapRedirectUrl(jm[1]);
    if (!isSafePublicUrl(href)) continue;
    results.push({
      url: href,
      source: "Bio",
      sourceDetail: sourceDetail || "Tautan Bio",
      contextNorm: "preset bio",
      lineNorm: "preset bio",
      itemNumber: null,
    });
  }
  return results;
}

function classifyPresetLink(entry) {
  let parsed;
  try {
    parsed = new URL(entry.url);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const pathLower = (parsed.pathname + parsed.search).toLowerCase();
  const pathnameOnly = parsed.pathname.toLowerCase();
  const ctx = entry.contextNorm || "";
  const line = entry.lineNorm || "";

  if (hostMatches(host, IGNORED_HOSTS)) return null;

  // Abaikan file media/audio/gambar/aplikasi langsung (.mp3, .mp4, .png, .apk, dll.)
  if (/\.(?:mp3|mp4|m4a|wav|ogg|flac|aac|mov|mkv|webm|jpg|jpeg|png|webp|gif|apk|exe)(?:$|[?#])/i.test(pathnameOnly)) {
    return null;
  }

  // Abaikan Telegram untuk jualan/order AM prem kecuali eksplisit preset/xml
  if (host === "t.me" || host === "telegram.me") {
    if (/\b(order|prem|langganan|jual|beli|murah|testi)\b/.test(ctx)) return null;
    if (!/\b(preset|xml|5\s*mb|5mb)\b/.test(ctx)) return null;
  }

  // Abaikan link yang secara eksplisit dilabeli tutorial / sound / musik
  if (
    /\b(cara\s+pakai|cara\s+pasang|tutorial|sound\b|lagu\b|audio\b|mentahan\s+lagu|subscribe|donasi)\b/.test(line) &&
    !hostMatches(host, PRESET_HOSTS) &&
    !pathLower.includes(".xml")
  ) {
    return null;
  }

  let type = null; // "Preset" | "XML"
  let subtitle = "";

  // 1. Domain resmi Alight Motion Cloud (Preset 5 MB)
  if (hostMatches(host, PRESET_HOSTS)) {
    type = "Preset";
    subtitle = "Preset Alight Motion (5 MB)";
  }
  // 2. File berekstensi .xml langsung
  else if (/\.xml(?:$|[?&#/])/i.test(pathLower)) {
    type = "XML";
    subtitle = `File Preset XML · ${host}`;
  }
  // 3. Konteks baris menyebutkan XML atau > 5MB
  else if (/\b(xml|di\s*atas\s*5\s*mb|atas\s*5\s*mb|>\s*5\s*mb)\b/.test(line)) {
    type = "XML";
    subtitle = `File Preset XML · ${host}`;
  }
  // 4. Konteks baris menyebutkan 5 MB / dibawah 5 MB / preset AM
  else if (/\b(5\s*mb|5mb|di\s*bawah\s*5|bawah\s*5|alight\s*motion|preset)\b/.test(line) && !BIO_HUB_HOSTS.has(host)) {
    if (hostMatches(host, XML_FILE_HOSTS) && !/\b(5\s*mb|5mb|bawah\s*5)\b/.test(line)) {
      type = "XML";
      subtitle = `File Preset XML · ${host}`;
    } else if (hostMatches(host, XML_FILE_HOSTS) && /\bxml\b/.test(ctx)) {
      type = "XML";
      subtitle = `File Preset XML · ${host}`;
    } else {
      type = hostMatches(host, XML_FILE_HOSTS) ? "XML" : "Preset";
      subtitle = type === "XML" ? `File Preset XML · ${host}` : `Tautan Preset · ${host}`;
    }
  }
  // 5. Penyimpanan cloud umum untuk XML (Google Drive, MediaFire, Sfile, Dropbox, Mega)
  else if (hostMatches(host, XML_FILE_HOSTS)) {
    type = "XML";
    const providerName =
      host.includes("drive.google") || host.includes("docs.google")
        ? "Google Drive"
        : host.includes("mediafire")
          ? "MediaFire"
          : host.includes("sfile")
            ? "Sfile.mobi"
            : host.includes("dropbox")
              ? "Dropbox"
              : host.includes("mega.nz")
                ? "MEGA"
                : host;
    subtitle = `File Preset XML · ${providerName}`;
  }
  // 6. Link-in-Bio Kreator (jika bio/video berkaitan dengan preset)
  else if (BIO_HUB_HOSTS.has(host)) {
    if (entry.source === "Bio" || /\b(preset|xml|5\s*mb|5mb|am|alight)\b/.test(ctx)) {
      type = "Preset";
      subtitle = `Kumpulan Preset di Bio · ${host}`;
    }
  }
  // 7. Shortener yang masih tersisa namun konteks jelas preset / xml
  else if (SHORTENER_HOSTS.has(host)) {
    if (/\bxml\b/.test(ctx)) {
      type = "XML";
      subtitle = `Tautan Singkat XML · ${host}`;
    } else if (/\b(preset|5\s*mb|5mb|alight|am)\b/.test(ctx)) {
      type = "Preset";
      subtitle = `Tautan Singkat Preset · ${host}`;
    }
  }

  if (!type) return null;

  let title = entry.customTitle || "";
  if (!title) {
    if (entry.itemNumber) {
      title = type === "Preset" ? `Preset #${entry.itemNumber} (5 MB)` : `File XML #${entry.itemNumber}`;
    } else {
      title = type === "Preset" ? subtitle : subtitle;
    }
  }

  return {
    type, // "Preset" atau "XML"
    title,
    url: entry.url,
    host,
    source: entry.source, // "Caption" | "Bio" | "Komentar"
    sourceDetail: entry.sourceDetail || entry.source,
  };
}

async function processDiscoveredCandidates(rawCandidates) {
  // 1. Ekspansi maksimal 2 halaman Link-in-Bio agar link alight.link / drive di dalam bio ikut terambil
  const hubUrls = [];
  for (const c of rawCandidates) {
    try {
      const h = new URL(c.url).hostname.toLowerCase().replace(/^www\./, "");
      if (BIO_HUB_HOSTS.has(h) && !hubUrls.includes(c.url) && hubUrls.length < 2) {
        hubUrls.push(c.url);
      }
    } catch {
      // Abaikan
    }
  }

  const hubChildrenArrays = await Promise.all(
    hubUrls.map((u) => expandBioHubLinks(u, "Halaman Bio Kreator"))
  );
  const expanded = [...rawCandidates, ...hubChildrenArrays.flat()];

  // 2. Buka maks. 6 shortener secara paralel agar bit.ly / s.id terklasifikasi akurat ke Preset vs XML
  let shortenerCount = 0;
  await Promise.all(
    expanded.map(async (entry) => {
      try {
        const h = new URL(entry.url).hostname.toLowerCase().replace(/^www\./, "");
        if (SHORTENER_HOSTS.has(h) && shortenerCount < 6) {
          shortenerCount++;
          entry.url = await resolveShortenerOnce(entry.url);
        }
      } catch {
        // Abaikan
      }
    })
  );

  // 3. Klasifikasi & deduplikasi URL (jika isi Link-in-Bio sudah berhasil diekstrak, sembunyikan hub pembungkusnya)
  const hasDirectFromBio = expanded.some((e) => {
    if (e.source !== "Bio") return false;
    try {
      const h = new URL(e.url).hostname.toLowerCase().replace(/^www\./, "");
      return hostMatches(h, PRESET_HOSTS) || hostMatches(h, XML_FILE_HOSTS);
    } catch {
      return false;
    }
  });

  const deduped = new Map();
  for (const entry of expanded) {
    try {
      const h = new URL(entry.url).hostname.toLowerCase().replace(/^www\./, "");
      if (hasDirectFromBio && BIO_HUB_HOSTS.has(h)) continue;
    } catch {
      continue;
    }

    const item = classifyPresetLink(entry);
    if (!item) continue;

    const normKey = item.url.replace(/\/+$/, "");
    if (!deduped.has(normKey)) {
      deduped.set(normKey, item);
    }
  }

  return [...deduped.values()];
}

/* ==========================================================================
   5. EKSTRAKTOR YOUTUBE (CAPTION/DESKRIPSI + BIO CHANNEL + KOMENTAR)
   ========================================================================== */
function collectCommentTokens(node, bucket = []) {
  if (!node || typeof node !== "object") return bucket;
  if (
    node.sectionIdentifier === "comment-item-section" ||
    node.panelIdentifier === "engagement-panel-comments-section" ||
    node.targetId === "engagement-panel-comments-section"
  ) {
    const serialized = JSON.stringify(node);
    for (const m of serialized.matchAll(/"token"\s*:\s*"([^"]+)"/g)) {
      if (!bucket.includes(m[1])) bucket.push(m[1]);
    }
  }
  for (const k of Object.keys(node)) {
    collectCommentTokens(node[k], bucket);
  }
  return bucket;
}

function expandAttributedDescription(attrDesc) {
  if (!attrDesc || typeof attrDesc.content !== "string") return "";
  const content = attrDesc.content;
  const runs = Array.isArray(attrDesc.commandRuns) ? [...attrDesc.commandRuns] : [];
  runs.sort((a, b) => (b.startIndex ?? 0) - (a.startIndex ?? 0));

  let out = content;
  for (const cr of runs) {
    const start = cr?.startIndex;
    const len = cr?.length;
    const rawTarget = cr?.onTap?.innertubeCommand?.urlEndpoint?.url || "";
    if (typeof start !== "number" || typeof len !== "number" || !rawTarget) continue;
    if (!/^https?:\/\//i.test(rawTarget)) continue;
    const fullUrl = unwrapRedirectUrl(rawTarget);
    // Gunakan Array.from / code units UTF-16 (indeks YouTube memakai UTF-16 code units seperti JS String.slice)
    out = out.slice(0, start) + fullUrl + out.slice(start + len);
  }
  return out;
}

function parseYouTubeNextMetadata(nextJson) {
  let title = "";
  let author = "";
  let channelId = "";
  let description = "";

  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (node.videoPrimaryInfoRenderer) {
      const runs = node.videoPrimaryInfoRenderer.title?.runs;
      if (Array.isArray(runs) && !title) {
        title = runs.map((r) => r.text || "").join("");
      }
    }
    if (node.videoSecondaryInfoRenderer) {
      const sec = node.videoSecondaryInfoRenderer;
      const owner = sec.owner?.videoOwnerRenderer;
      if (owner) {
        if (!author && Array.isArray(owner.title?.runs)) {
          author = owner.title.runs.map((r) => r.text || "").join("");
        }
        if (!channelId && owner.navigationEndpoint?.browseEndpoint?.browseId) {
          channelId = owner.navigationEndpoint.browseEndpoint.browseId;
        }
      }
      if (!description) {
        if (sec.attributedDescription?.content) {
          description = expandAttributedDescription(sec.attributedDescription);
        } else if (Array.isArray(sec.description?.runs)) {
          description = sec.description.runs
            .map((r) => {
              const navUrl = r?.navigationEndpoint?.urlEndpoint?.url || "";
              return navUrl && /^https?:\/\//i.test(navUrl) ? unwrapRedirectUrl(navUrl) : r.text || "";
            })
            .join("");
        }
      }
    }
    for (const k of Object.keys(node)) {
      walk(node[k]);
    }
  }

  walk(nextJson);
  return { title, author, channelId, description };
}

async function searchYouTubePreset(videoId) {
  const ytClientContext = {
    client: {
      clientName: "WEB",
      clientVersion: "2.20241201.00.00",
      hl: "id",
      gl: "ID",
    },
  };

  // Gunakan endpoint JSON resmi Innertube /youtubei/v1/next agar cepat & andal dari IP edge Cloudflare
  const nextRes = await safeFetchText(
    "https://www.youtube.com/youtubei/v1/next?prettyPrint=false",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        context: ytClientContext,
        videoId,
      }),
    },
    9500
  );

  if (!nextRes.ok || !nextRes.text) {
    return {
      ok: false,
      status: 502,
      code: "UPSTREAM_ERROR",
      error: "Gagal menghubungi YouTube saat memeriksa video. Coba lagi sebentar lagi.",
    };
  }

  let initialData;
  try {
    initialData = JSON.parse(nextRes.text);
  } catch {
    return {
      ok: false,
      status: 502,
      code: "UPSTREAM_ERROR",
      error: "Respons metadata YouTube tidak dapat dibaca.",
    };
  }

  const parsedMeta = parseYouTubeNextMetadata(initialData);
  if (!parsedMeta.title && !parsedMeta.channelId) {
    return {
      ok: false,
      status: 404,
      code: "VIDEO_NOT_FOUND",
      error: "Video YouTube tidak ditemukan, bersifat privat, atau sudah dihapus.",
    };
  }

  const title = parsedMeta.title || "Video YouTube";
  const author = parsedMeta.author || "Kreator YouTube";
  const channelId = parsedMeta.channelId || "";
  const description = parsedMeta.description || "";
  const thumbnail = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const candidates = [];
  const sourcesChecked = { caption: true, bio: false, comments: false };

  // 1. Caption / Deskripsi Video
  candidates.push(...extractRawLinksWithContext(`${title}\n${description}`, "Caption", "Deskripsi Video"));

  // Cadangan redirect URL di payload JSON deskripsi
  for (const rm of nextRes.text.matchAll(/https?:\/\/www\.youtube\.com\/redirect\?[^"\\]+event=video_description[^"\\]+/g)) {
    const target = unwrapRedirectUrl(rm[0]);
    if (isSafePublicUrl(target)) {
      candidates.push({
        url: target,
        source: "Caption",
        sourceDetail: "Deskripsi Video",
        contextNorm: normalizeStylizedText(description),
        lineNorm: "",
        itemNumber: null,
      });
    }
  }

  // 2 & 3. Jalankan pengambilan Bio Channel (/youtubei/v1/browse) & Komentar Video secara paralel
  const commentTokens = collectCommentTokens(initialData);

  const bioPromise = channelId
    ? safeFetchText(
        "https://www.youtube.com/youtubei/v1/browse?prettyPrint=false",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            context: ytClientContext,
            browseId: channelId,
          }),
        },
        6500
      )
    : Promise.resolve(null);

  const commentsPromise = commentTokens.length
    ? safeFetchText(
        "https://www.youtube.com/youtubei/v1/next?prettyPrint=false",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            context: ytClientContext,
            continuation: commentTokens[0],
          }),
        },
        7500
      )
    : Promise.resolve(null);

  const [bioRes, commentsRes] = await Promise.all([bioPromise, commentsPromise]);

  // Proses Bio Channel
  if (bioRes?.ok && bioRes.text) {
    sourcesChecked.bio = true;
    try {
      const bioJson = JSON.parse(bioRes.text);
      const chDesc = bioJson?.metadata?.channelMetadataRenderer?.description || "";
      if (chDesc) {
        candidates.push(...extractRawLinksWithContext(chDesc, "Bio", "Bio Channel"));
      }
      for (const lm of bioRes.text.matchAll(/"channelExternalLinkViewModel"\s*:\s*\{[\s\S]{0,500}?"content"\s*:\s*"([^"]+)"[\s\S]{0,500}?"content"\s*:\s*"([^"]+)"/g)) {
        const a = decodeHtmlEntities(lm[1]);
        const b = decodeHtmlEntities(lm[2]);
        const linkPart = /\.[a-z]{2,}/i.test(b) ? b : a;
        const titlePart = linkPart === b ? a : b;
        const fullLink = /^https?:\/\//i.test(linkPart) ? linkPart : `https://${linkPart}`;
        if (isSafePublicUrl(fullLink)) {
          candidates.push({
            url: unwrapRedirectUrl(fullLink),
            source: "Bio",
            sourceDetail: "Tautan Bio Channel",
            contextNorm: normalizeStylizedText(`${titlePart} ${chDesc}`),
            lineNorm: normalizeStylizedText(titlePart),
            customTitle: titlePart.length <= 60 ? titlePart : "",
            itemNumber: null,
          });
        }
      }
    } catch {
      // Abaikan
    }
  }

  // Proses Komentar Video (prioritaskan komentar kreator / pin di urutan atas)
  if (commentsRes?.ok && commentsRes.text) {
    sourcesChecked.comments = true;
    try {
      const cmJson = JSON.parse(commentsRes.text);
      const mutations = cmJson?.frameworkUpdates?.entityBatchUpdate?.mutations || [];
      const creatorComments = [];
      const viewerComments = [];

      for (const mut of mutations) {
        const cp = mut?.payload?.commentEntityPayload;
        const content = cp?.properties?.content?.content;
        if (!content) continue;
        const isCreator = Boolean(cp?.author?.isCreator);
        const authorName = cp?.author?.displayName || "Komentar";
        const bucket = isCreator ? creatorComments : viewerComments;
        bucket.push({
          text: content,
          detail: isCreator ? `Komentar Kreator (${authorName})` : `Komentar (${authorName})`,
        });
      }

      for (const c of [...creatorComments, ...viewerComments]) {
        candidates.push(...extractRawLinksWithContext(c.text, "Komentar", c.detail));
      }

      // Fallback redirect URLs di komentar
      for (const rm of commentsRes.text.matchAll(/https?:\/\/www\.youtube\.com\/redirect\?[^"\\]+event=comments[^"\\]+/g)) {
        const target = unwrapRedirectUrl(rm[0]);
        if (isSafePublicUrl(target)) {
          candidates.push({
            url: target,
            source: "Komentar",
            sourceDetail: "Komentar Video",
            contextNorm: "preset komentar",
            lineNorm: "",
            itemNumber: null,
          });
        }
      }
    } catch {
      // Abaikan jika JSON komentar gagal diurai
    }
  }

  const items = await processDiscoveredCandidates(candidates);

  return {
    ok: true,
    platform: "YouTube",
    video: {
      id: videoId,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      title,
      author,
      thumbnail,
    },
    sourcesChecked,
    items,
  };
}

/* ==========================================================================
   6. EKSTRAKTOR TIKTOK (CAPTION + BIO PROFIL + KOMENTAR PUBLIK)
   ========================================================================== */
async function resolveTikTokCanonical(initialUrl) {
  let current = initialUrl;
  let videoId = "";
  let username = "";

  for (let hop = 0; hop < 5; hop++) {
    let parsed;
    try {
      parsed = new URL(current);
    } catch {
      break;
    }

    const shape = inspectTikTokUrlShape(parsed);
    if (shape.videoId) videoId = shape.videoId;
    if (shape.username) username = shape.username;
    if (videoId && !shape.isShort) break;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(current, {
        method: "GET",
        redirect: "manual",
        headers: { "user-agent": USER_AGENT },
        signal: controller.signal,
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        const nextUrl = new URL(loc, current);
        if (!ALLOWED_TT_HOSTS.has(nextUrl.hostname.toLowerCase())) break;
        current = nextUrl.toString();
        continue;
      }
      break;
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    const finalParsed = new URL(current);
    const shape = inspectTikTokUrlShape(finalParsed);
    if (shape.videoId) videoId = shape.videoId;
    if (shape.username) username = shape.username;
  } catch {
    // Abaikan
  }

  return { canonicalUrl: current, videoId, username };
}

function parseTikTokRehydrationHtml(html) {
  if (!html) return null;
  const m = html.match(/<script[^>]*id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i);
  if (m) {
    try {
      return JSON.parse(m[1]);
    } catch {
      return null;
    }
  }
  return null;
}

async function searchTikTokPreset(validated) {
  const { canonicalUrl, videoId, username: resolvedUser } = await resolveTikTokCanonical(validated.url);

  if (!videoId) {
    return {
      ok: false,
      status: 404,
      code: "VIDEO_NOT_FOUND",
      error: "Link video TikTok tidak valid atau video sudah tidak tersedia.",
    };
  }

  let username = resolvedUser || validated.username || "";
  const cleanVideoUrl = username
    ? `https://www.tiktok.com/@${username}/video/${videoId}`
    : `https://www.tiktok.com/video/${videoId}`;

  // 1. Cek oEmbed resmi TikTok + halaman video secara paralel
  const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(cleanVideoUrl)}`;
  const [oembedRes, pageRes] = await Promise.all([
    safeFetchText(oembedUrl, {}, 6000),
    safeFetchText(cleanVideoUrl, {}, 7000),
  ]);

  if (oembedRes.status === 400 || oembedRes.status === 404) {
    return {
      ok: false,
      status: 404,
      code: "VIDEO_NOT_FOUND",
      error: "Video TikTok tidak ditemukan, bersifat privat, atau sudah dihapus.",
    };
  }

  let oembed = null;
  if (oembedRes.ok && oembedRes.text) {
    try {
      oembed = JSON.parse(oembedRes.text);
    } catch {
      oembed = null;
    }
  }

  if (!username && oembed?.author_url) {
    const um = String(oembed.author_url).match(/tiktok\.com\/@([^/?#]+)/i);
    if (um) username = um[1];
  }

  let title = oembed?.title || "";
  let author = oembed?.author_name || (username ? `@${username}` : "Kreator TikTok");
  let thumbnail = oembed?.thumbnail_url || "";
  let bioSignature = "";
  let bioExternalLink = "";
  let wafLimited = false;

  const candidates = [];
  const sourcesChecked = { caption: false, bio: false, comments: false };

  // Parse SSR data halaman video bila tersedia tanpa tantangan WAF
  const rehyd = parseTikTokRehydrationHtml(pageRes.text);
  if (rehyd) {
    const item = rehyd?.["__DEFAULT_SCOPE__"]?.["webapp.video-detail"]?.itemInfo?.itemStruct;
    if (item) {
      title = item.desc || title;
      author = item.author?.nickname || item.author?.uniqueId || author;
      username = item.author?.uniqueId || username;
      thumbnail = item.video?.cover || thumbnail;
      bioSignature = item.author?.signature || "";
      bioExternalLink = item.author?.bioLink?.link || "";
    }
  } else if (pageRes.text && pageRes.text.includes("_wafchallengeid")) {
    wafLimited = true;
  }

  if (!title && pageRes.text) {
    const ogDesc = pageRes.text.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i)?.[1];
    if (ogDesc) title = decodeHtmlEntities(ogDesc);
  }

  if (title) {
    sourcesChecked.caption = true;
    candidates.push(...extractRawLinksWithContext(title, "Caption", "Caption TikTok"));
  }

  // 2 & 3. Ambil profil kreator (Bio) & daftar komentar publik secara paralel
  const profilePromise =
    username && (!bioSignature && !bioExternalLink)
      ? safeFetchText(`https://www.tiktok.com/@${encodeURIComponent(username)}`, {}, 5500)
      : Promise.resolve(null);

  const profileOembedPromise =
    username && !oembed?.author_name
      ? safeFetchText(`https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@${username}`)}`, {}, 4500)
      : Promise.resolve(null);

  const commentsPromise = safeFetchText(
    `https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=${encodeURIComponent(videoId)}&count=50&cursor=0`,
    { headers: { referer: cleanVideoUrl } },
    6000
  );

  const [profRes, profOeRes, cmRes] = await Promise.all([
    profilePromise,
    profileOembedPromise,
    commentsPromise,
  ]);

  if (profOeRes?.ok && profOeRes.text) {
    try {
      const poe = JSON.parse(profOeRes.text);
      if (poe?.author_name && author === "Kreator TikTok") author = poe.author_name;
    } catch {
      // Abaikan
    }
  }

  if (profRes?.ok && profRes.text) {
    const profRehyd = parseTikTokRehydrationHtml(profRes.text);
    const u = profRehyd?.["__DEFAULT_SCOPE__"]?.["webapp.user-detail"]?.userInfo?.user;
    if (u) {
      bioSignature = u.signature || bioSignature;
      bioExternalLink = u.bioLink?.link || bioExternalLink;
    }
  }

  if (cmRes?.ok && cmRes.text && cmRes.text.trim().startsWith("{")) {
    try {
      const cmJson = JSON.parse(cmRes.text);
      let list = Array.isArray(cmJson?.comments) ? [...cmJson.comments] : [];

      // Ambil halaman komentar ke-2 bila masih tersedia agar komentar kreator/penonton tidak terlewat
      if (cmJson?.has_more === 1 && typeof cmJson?.cursor === "number") {
        const cmRes2 = await safeFetchText(
          `https://www.tiktok.com/api/comment/list/?aid=1988&aweme_id=${encodeURIComponent(videoId)}&count=50&cursor=${cmJson.cursor}`,
          { headers: { referer: cleanVideoUrl } },
          4500
        );
        if (cmRes2.ok && cmRes2.text.trim().startsWith("{")) {
          const cmJson2 = JSON.parse(cmRes2.text);
          if (Array.isArray(cmJson2?.comments)) {
            list.push(...cmJson2.comments);
          }
        }
      }

      // Ambil caption asli video dari share_info.title bila belum terbaca dari halaman utama
      const sharedCaption = list.find((c) => c?.share_info?.title)?.share_info?.title || "";
      if (!title && sharedCaption) {
        title = sharedCaption.trim();
        sourcesChecked.caption = true;
        candidates.unshift(...extractRawLinksWithContext(title, "Caption", "Caption TikTok"));
      }

      // Deteksi akun kreator dari label komentar bertipe 1 ("Creator") bila URL pendek tidak memuat @username
      const creatorCommentObj = list.find(
        (c) => Array.isArray(c?.label_list) && c.label_list.some((l) => l?.type === 1)
      );
      if (creatorCommentObj?.user) {
        if (!username && creatorCommentObj.user.unique_id) {
          username = creatorCommentObj.user.unique_id;
        }
        if (author === "Kreator TikTok") {
          author = creatorCommentObj.user.nickname || `@${creatorCommentObj.user.unique_id}`;
        }
      }

      if (list.length > 0) {
        sourcesChecked.comments = true;
        // Urutkan komentar yang di-pin & komentar kreator di urutan paling atas
        list.sort((a, b) => {
          const aPri = (a?.author_pin ? 4 : 0) + (Array.isArray(a?.label_list) && a.label_list.some((l) => l?.type === 1) ? 2 : 0);
          const bPri = (b?.author_pin ? 4 : 0) + (Array.isArray(b?.label_list) && b.label_list.some((l) => l?.type === 1) ? 2 : 0);
          return bPri - aPri;
        });

        for (const c of list) {
          const text = c?.text || "";
          const cUser = c?.user?.unique_id || c?.user?.nickname || "Komentar";
          const isCreator =
            Boolean(c?.author_pin) ||
            (username && c?.user?.unique_id === username) ||
            (Array.isArray(c?.label_list) && c.label_list.some((l) => l?.type === 1));
          const detailLabel = c?.author_pin
            ? `Komentar Di-pin (@${cUser})`
            : isCreator
              ? `Komentar Kreator (@${cUser})`
              : `Komentar (@${cUser})`;

          candidates.push(...extractRawLinksWithContext(text, "Komentar", detailLabel));

          if (Array.isArray(c?.reply_comment)) {
            for (const rep of c.reply_comment) {
              const rUser = rep?.user?.unique_id || rep?.user?.nickname || "Balasan";
              candidates.push(
                ...extractRawLinksWithContext(rep?.text || "", "Komentar", `Balasan Komentar (@${rUser})`)
              );
            }
          }
        }
      }
    } catch {
      // Abaikan
    }
  }

  if (bioSignature || bioExternalLink) {
    sourcesChecked.bio = true;
    if (bioSignature) {
      candidates.push(...extractRawLinksWithContext(bioSignature, "Bio", "Bio Profil TikTok"));
    }
    if (bioExternalLink && isSafePublicUrl(bioExternalLink)) {
      candidates.push({
        url: unwrapRedirectUrl(bioExternalLink),
        source: "Bio",
        sourceDetail: "Tautan Bio TikTok",
        contextNorm: normalizeStylizedText(`${bioSignature} preset`),
        lineNorm: normalizeStylizedText(bioSignature || "preset bio"),
        itemNumber: null,
      });
    }
  }

  const items = await processDiscoveredCandidates(candidates);

  return {
    ok: true,
    platform: "TikTok",
    video: {
      id: videoId,
      url: username ? `https://www.tiktok.com/@${username}/video/${videoId}` : canonicalUrl,
      title: title || `Video TikTok #${videoId}`,
      author,
      thumbnail,
    },
    sourcesChecked,
    wafLimited: wafLimited && items.length === 0,
    items,
  };
}

/* ==========================================================================
   7. HANDLER UTAMA CLOUDFLARE PAGES FUNCTION (/api/search)
   ========================================================================== */
async function handleSearch(rawUrl) {
  const checked = extractCandidateUrl(rawUrl);
  if (checked.error) {
    return json({ ok: false, code: checked.code, error: checked.error }, checked.status || 400);
  }

  try {
    const result =
      checked.platform === "YouTube"
        ? await searchYouTubePreset(checked.videoId)
        : await searchTikTokPreset(checked);

    if (!result.ok) {
      return json(
        { ok: false, code: result.code || "SEARCH_FAILED", error: result.error },
        result.status || 422
      );
    }

    console.log(
      JSON.stringify({
        event: "caripreset_search",
        platform: result.platform,
        videoId: result.video?.id,
        foundCount: result.items.length,
      })
    );

    return json(result, 200);
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "caripreset_error",
        message: String(err?.message || err),
      })
    );
    return json(
      {
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Terjadi kendala saat memindai video ini. Silakan coba kembali.",
      },
      500
    );
  }
}

export async function onRequestPost({ request }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, code: "BAD_JSON", error: "Format permintaan tidak valid." }, 400);
  }
  return handleSearch(body?.url ?? "");
}

export async function onRequestGet({ request }) {
  const u = new URL(request.url);
  const target = u.searchParams.get("url");
  if (!target) {
    return json({ ok: true, service: "CariPreset API", platforms: ["YouTube", "TikTok"] });
  }
  return handleSearch(target);
}
