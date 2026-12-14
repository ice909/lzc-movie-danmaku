var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/backend.mjs
var backend_exports = {};
__export(backend_exports, {
  default: () => backend_default
});
module.exports = __toCommonJS(backend_exports);

// ../lzc-movie/packages/plugin-sdk/src/backend.mjs
var NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
function defineBackend(def) {
  if (!def || typeof def !== "object") throw new TypeError("defineBackend: definition object required");
  for (const [name, a] of Object.entries(def.actions || {})) {
    if (!NAME_RE.test(name)) throw new Error(`defineBackend: invalid action name "${name}"`);
    const handler = typeof a === "function" ? a : a && a.handler;
    if (typeof handler !== "function") throw new Error(`defineBackend: action "${name}" has no handler`);
  }
  for (const [id, job] of Object.entries(def.jobs || {})) {
    if (!NAME_RE.test(id)) throw new Error(`defineBackend: invalid job id "${id}"`);
    const run = typeof job === "function" ? job : job && job.run;
    if (typeof run !== "function") throw new Error(`defineBackend: job "${id}" needs a run function`);
  }
  for (const [route, fn] of Object.entries(def.serve || {})) {
    if (typeof fn !== "function") throw new Error(`defineBackend: serve route "${route}" must be a function`);
  }
  return def;
}

// src/match.mjs
var TITLE_PUNCT_RE = /[\s·・:：\-—_~～!！?？,，.。()（）【】[\]《》<>'"“”‘’/\\]+/g;
var EXTRA_RE = /(?:预告|花絮|彩蛋|特辑|幕后|先导|片花|番外|SP|OVA|PV|CM|NCOP|NCED|Trailer|Teaser|Preview)/i;
var SPINOFF_RE = /(?:预告|花絮|彩蛋|特辑|幕后|先导|片花|精编版|速看|解说|合集|reaction)/i;
var CN_NUMS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
var PLATFORM_RULES = [
  { id: "bilibili", rank: 14, re: /(?:bilibili|b站|哔哩哔哩|b23\.tv)/i },
  { id: "tencent", rank: 13, re: /(?:tencent|qq\.com|v\.qq|腾讯)/i },
  { id: "iqiyi", rank: 12, re: /(?:iqiyi|iq\.com|爱奇艺)/i },
  { id: "youku", rank: 11, re: /(?:youku|优酷)/i },
  { id: "mgtv", rank: 10, re: /(?:mgtv|芒果)/i }
];
function isHttpUrl(raw) {
  return /^https?:\/\/[^\s]+$/i.test(String(raw || "").trim());
}
function normalizeTitle(value) {
  return String(value || "").normalize("NFKC").toLowerCase().replace(TITLE_PUNCT_RE, "");
}
function resolveApiBase(serviceUrl) {
  const trimmed = String(serviceUrl || "").trim().replace(/\/+$/, "");
  if (!isHttpUrl(trimmed)) return "";
  if (/\/api\/v2$/i.test(trimmed)) return trimmed;
  return `${trimmed}/api/v2`;
}
function detectEffectiveApiMode(settings = {}) {
  const mode = String(settings.apiMode || "auto").trim();
  if (mode && mode !== "auto") return mode;
  const raw = String(settings.serviceUrl || "").trim();
  if (!raw) return "dandan_v2";
  if (/\{(?:title|originalTitle|year|season|episode|tmdbId|mediaId|fileName)\}/.test(raw)) {
    return "template";
  }
  if (/[?&]ac=dm(?:&|$)/i.test(raw) || /\/dmku\b/i.test(raw)) return "dmku";
  if (/\/v3\/?(?:\?|$)/i.test(raw) || /dplayer/i.test(raw)) return "dplayer";
  return "dandan_v2";
}
function appendQueryParam(rawUrl, key, value) {
  const base = String(rawUrl || "").trim();
  if (!base) return "";
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}${encodeURIComponent(key)}=${encodeURIComponent(String(value ?? ""))}`;
}
function interpolateTemplateUrl(template, ctx = {}) {
  const vars = {
    title: ctx.title || "",
    originalTitle: ctx.originalTitle || ctx.title || "",
    year: ctx.year ? String(ctx.year) : "",
    season: ctx.seasonNumber ? String(ctx.seasonNumber) : "",
    episode: ctx.episodeNumber ? String(ctx.episodeNumber) : "",
    tmdbId: ctx.tmdbId || "",
    mediaId: ctx.mediaId ? String(ctx.mediaId) : "",
    fileName: ctx.fileName || ""
  };
  return String(template || "").replace(
    /\{(title|originalTitle|year|season|episode|tmdbId|mediaId|fileName)\}/g,
    (_, key) => encodeURIComponent(vars[key] ?? "")
  );
}
function buildAuthHeaders(settings = {}) {
  const headers = { Accept: "application/json, text/xml, text/plain, */*" };
  const token = String(settings.apiToken || "").trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers["X-Api-Key"] = token;
  }
  return headers;
}
function fileBaseName(pathStr) {
  const s = String(pathStr || "").trim();
  if (!s) return "";
  const idx = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
  return idx >= 0 ? s.slice(idx + 1) : s;
}
function extractYear(media) {
  if (Number(media?.productionYear) > 1800) return Number(media.productionYear);
  const dateStr = String(media?.releaseDate || media?.airDate || "");
  const m = /^(\d{4})/.exec(dateStr);
  return m ? Number(m[1]) : 0;
}
function parseCnOrDigits(raw) {
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  if (raw === "十") return 10;
  if (raw.length === 2 && raw[0] === "十") return 10 + (CN_NUMS[raw[1]] || 0);
  if (raw.length === 2 && raw[1] === "十") return (CN_NUMS[raw[0]] || 0) * 10;
  return CN_NUMS[raw] || 0;
}
function parseEpisodeNumber(rawEp, cleanTitle, fallbackNumber) {
  const explicit = Number(rawEp?.episodeNumber ?? rawEp?.episode ?? rawEp?.ep ?? rawEp?.sort);
  if (Number.isInteger(explicit) && explicit > 0) return explicit;
  const cnMatch = /第\s*(\d{1,4}|[一二三四五六七八九十]{1,2})\s*[集话話期回篇]/.exec(cleanTitle);
  if (cnMatch) return parseCnOrDigits(cnMatch[1]) || fallbackNumber;
  const epMatch = /(?:S\d{1,2}E|EP?)\s*(\d{1,4})\b/i.exec(cleanTitle);
  if (epMatch) return Number(epMatch[1]);
  const trailMatch = /(?:^|\s|#)(\d{1,3})(?:\s|$)/.exec(cleanTitle);
  if (trailMatch) return Number(trailMatch[1]);
  return fallbackNumber;
}
function detectPlatform(rawTitle, firstEpisode, sourceHint) {
  const hay = `${sourceHint || ""} ${rawTitle || ""} ${firstEpisode?.url || ""}`;
  for (const rule of PLATFORM_RULES) {
    if (rule.re.test(hay)) return { id: rule.id, rank: rule.rank };
  }
  return { id: "other", rank: 8 };
}
function parseAnimeCandidate(raw) {
  const rawTitle = String(raw?.animeTitle ?? raw?.title ?? raw?.name ?? "").trim();
  const rawEpisodes = Array.isArray(raw?.episodes) ? raw.episodes : Array.isArray(raw?.episodeList) ? raw.episodeList : [];
  const platform = detectPlatform(
    rawTitle,
    rawEpisodes[0],
    raw?.source || raw?.provider || raw?.platform || raw?.site || ""
  );
  let working = rawTitle.replace(/\s*\bfrom\s+[a-z0-9_.-]+\s*$/i, "").replace(/\s*@[a-z0-9_.-]+\s*$/i, "").replace(/\[([^\]]+)\]/g, " ").replace(/\s+/g, " ").trim();
  let category = String(raw?.typeDescription || raw?.type || raw?.category || "").trim();
  const catMatch = /【([^】]+)】\s*$/.exec(working);
  if (catMatch) {
    category = catMatch[1].trim() || category;
    working = working.slice(0, catMatch.index).trim();
  }
  let year = Number(raw?.year) || 0;
  if (!year && raw?.startDate) {
    const ym = /^(\d{4})/.exec(String(raw.startDate));
    if (ym) year = Number(ym[1]);
  }
  const yearMatch = /\((\d{4})\)\s*$/.exec(working);
  if (yearMatch) {
    year = Number(yearMatch[1]) || year;
    working = working.slice(0, yearMatch.index).trim();
  }
  working = working.replace(/\s+第\s*\d+\s*[集话話期].*$/, "").trim();
  let seasonNumber = Number(raw?.seasonNumber ?? raw?.season) || 0;
  const seasonMatch = /(?:第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|Season\s*(\d{1,2})|\bS(\d{1,2})\b)/i.exec(working);
  if (seasonMatch) {
    seasonNumber = parseCnOrDigits(seasonMatch[1] || seasonMatch[2] || seasonMatch[3]) || seasonNumber;
  }
  const cleanTitle = working.replace(/\s+/g, " ").trim() || rawTitle;
  const baseTitle = cleanTitle.replace(/\s*(?:第\s*(?:\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|Season\s*\d{1,2}|\bS\d{1,2}\b)\s*/gi, " ").replace(/\s+/g, " ").trim() || cleanTitle;
  let seq = 0;
  const episodes = rawEpisodes.map((ep) => {
    const episodeId = ep?.episodeId ?? ep?.commentId ?? ep?.cid ?? ep?.id;
    const directUrl = isHttpUrl(ep?.danmakuUrl || ep?.commentUrl) ? String(ep.danmakuUrl || ep.commentUrl).trim() : "";
    const videoUrl = isHttpUrl(ep?.url) ? String(ep.url).trim() : "";
    if ((episodeId === void 0 || episodeId === null || episodeId === "") && !directUrl && !videoUrl) {
      return null;
    }
    const epRawTitle = String(ep?.episodeTitle ?? ep?.title ?? ep?.name ?? "").trim();
    const title = epRawTitle.replace(/^[【\[][^】\]]+[】\]]\s*/, "").trim() || `第 ${seq + 1} 集`;
    const isExtra = EXTRA_RE.test(title);
    if (!isExtra) seq += 1;
    const episodeNumber = parseEpisodeNumber(ep, title, isExtra ? 0 : seq);
    return {
      episodeId: episodeId !== void 0 && episodeId !== null ? String(episodeId) : "",
      directUrl,
      url: videoUrl,
      episodeNumber,
      title,
      isExtra
    };
  }).filter(Boolean);
  return {
    animeId: String(raw?.animeId ?? raw?.bangumiId ?? raw?.id ?? cleanTitle),
    rawTitle,
    cleanTitle,
    baseTitle,
    platform: platform.id,
    platformRank: platform.rank,
    category,
    year,
    seasonNumber,
    episodeCount: episodes.filter((e) => !e.isExtra).length || Number(raw?.episodeCount) || episodes.length,
    episodes,
    matchBonus: Number(raw?.matchBonus) || 0,
    serviceBase: String(raw?.serviceBase || "")
  };
}
function rankAnimeCandidates(rawList, target = {}, options = {}) {
  const preferred = String(options.preferredPlatform || "auto").trim().toLowerCase();
  const candidates = (Array.isArray(rawList) ? rawList : []).map((item) => item?.cleanTitle && Array.isArray(item?.episodes) ? item : parseAnimeCandidate(item)).filter((item) => item.episodes.length > 0);
  const targetTitles = [target.title, target.originalTitle].map((v) => normalizeTitle(v)).filter(Boolean);
  const rawTargetText = `${target.title || ""} ${target.originalTitle || ""}`;
  const targetYear = Number(target.year) || 0;
  const targetSeason = Number(target.seasonNumber) || 0;
  const targetEpCount = Number(target.episodeCount) || 0;
  const isMovie = target.itemType === "Movie";
  const scored = candidates.map((cand) => {
    let score = (cand.platformRank ?? 8) + (cand.matchBonus || 0);
    if (preferred && preferred !== "auto" && cand.platform === preferred) {
      score += 30;
    }
    const normBase = normalizeTitle(cand.baseTitle);
    const normClean = normalizeTitle(cand.cleanTitle);
    let titleScore = 0;
    for (const t of targetTitles) {
      if (normBase === t || normClean === t) {
        titleScore = Math.max(titleScore, 120);
      } else if (normBase.startsWith(t) || t.startsWith(normBase)) {
        const diff = Math.abs(normBase.length - t.length);
        titleScore = Math.max(titleScore, Math.max(28, 74 - diff * 5));
      } else if (normClean.includes(t) || t.includes(normBase)) {
        titleScore = Math.max(titleScore, 36);
      }
    }
    score += titleScore;
    if (SPINOFF_RE.test(cand.cleanTitle) && !SPINOFF_RE.test(rawTargetText)) {
      score -= 65;
    }
    if (targetYear > 0 && cand.year > 0) {
      const diff = Math.abs(cand.year - targetYear);
      if (diff === 0) score += 45;
      else if (diff === 1) score += 12;
      else score -= 32;
    }
    if (targetSeason > 0 && cand.seasonNumber > 0) {
      score += cand.seasonNumber === targetSeason ? 35 : -45;
    } else if (targetSeason > 1 && cand.seasonNumber === 0 && !cand.cleanTitle.includes(String(targetSeason))) {
      score -= 18;
    }
    const isCandMovie = cand.category.includes("电影") || cand.category.toLowerCase() === "movie";
    if (isMovie) {
      if (isCandMovie) score += 30;
      if (cand.episodeCount === 1) score += 20;
      else if (cand.episodeCount > 3) score -= 55;
    } else {
      if (isCandMovie && targetEpCount !== 1) score -= 45;
      if (targetEpCount > 0 && cand.episodeCount > 0) {
        const diff = Math.abs(cand.episodeCount - targetEpCount);
        if (diff <= 2) score += 28;
        else if (cand.episodeCount >= targetEpCount) score += 14;
        else score -= Math.min(26, diff);
      }
    }
    return { ...cand, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored;
}
function pickEpisode(candidate, target = {}) {
  const episodes = Array.isArray(candidate?.episodes) ? candidate.episodes : [];
  if (!episodes.length) return null;
  if (target.itemType === "Movie") {
    return episodes.find((e) => !e.isExtra) || episodes[0];
  }
  const epNum = Number(target.episodeNumber) || 0;
  if (epNum > 0) {
    const exact = episodes.find((e) => !e.isExtra && e.episodeNumber === epNum);
    if (exact) return exact;
    const nonExtra = episodes.filter((e) => !e.isExtra);
    if (nonExtra[epNum - 1]) return nonExtra[epNum - 1];
  }
  if (episodes.length === 1) return episodes[0];
  return null;
}
function decodeXmlEntities(str) {
  return String(str || "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
}
function toMode(rawType) {
  if (rawType === 1 || rawType === "top" || rawType === 5) return 5;
  if (rawType === 2 || rawType === "bottom" || rawType === 4) return 4;
  return 1;
}
function toColorInt(rawColor) {
  if (typeof rawColor === "number" && Number.isFinite(rawColor)) return rawColor;
  const s = String(rawColor || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(1), 16);
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 16777215;
}
function normalizeCommentsPayload(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return { count: 0, comments: [] };
  if (text.startsWith("<")) {
    const comments = [];
    const re = /<d\s+[^>]*p="([^"]+)"[^>]*>([\s\S]*?)<\/d>/gi;
    let m;
    let cid = 1;
    while ((m = re.exec(text)) !== null) {
      const parts = m[1].split(",");
      const time = Number(parts[0]) || 0;
      const mode = toMode(Number(parts[1]) || 1);
      const color = toColorInt(parts[3]);
      const msg = decodeXmlEntities(m[2]).trim();
      if (!msg) continue;
      comments.push({ cid: cid++, p: `${time.toFixed(2)},${mode},${color},xml`, m: msg });
    }
    return { count: comments.length, comments };
  }
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed?.comments)) {
      return { count: parsed.comments.length, comments: parsed.comments };
    }
    const rows = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed?.danmuku) ? parsed.danmuku : Array.isArray(parsed) ? parsed : null;
    if (rows) {
      const comments = [];
      let cid = 1;
      for (const row of rows) {
        if (Array.isArray(row) && row.length >= 5) {
          const time = Number(row[0]) || 0;
          const mode = toMode(row[1]);
          const color = toColorInt(row[2]);
          const msg = String(row[4] ?? "").trim();
          if (!msg) continue;
          comments.push({ cid: cid++, p: `${time.toFixed(2)},${mode},${color},dp`, m: msg });
        } else if (row && typeof row === "object" && (row.m || row.text || row.content)) {
          const msg = String(row.m ?? row.text ?? row.content ?? "").trim();
          if (!msg) continue;
          const p = row.p || `${(Number(row.time) || 0).toFixed(2)},${toMode(row.mode ?? row.type)},${toColorInt(row.color)},obj`;
          comments.push({ cid: Number(row.cid) || cid++, p, m: msg });
        }
      }
      return { count: comments.length, comments };
    }
  } catch {
    const comments = [];
    let cid = 1;
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const obj = JSON.parse(trimmed);
        const msg = String(obj?.m ?? obj?.text ?? obj?.content ?? "").trim();
        if (!msg) continue;
        const p = obj.p || `${(Number(obj.time) || 0).toFixed(2)},${toMode(obj.mode ?? obj.type)},${toColorInt(obj.color)},nd`;
        comments.push({ cid: Number(obj.cid) || cid++, p, m: msg });
      } catch {
      }
    }
    if (comments.length) return { count: comments.length, comments };
  }
  return { count: 0, comments: [] };
}

// src/backend.mjs
var DEFAULT_SERVICE_URL = "https://danmaku.axy.asia/lazycat";
var EMPTY_RESPONSE_BODY = JSON.stringify({ count: 0, comments: [] });
var SEARCH_CACHE_TTL_SEC = 24 * 60 * 60;
var MIN_MATCH_SCORE = 55;
function jsonResponse(payload) {
  return {
    kind: "body",
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: typeof payload === "string" ? payload : JSON.stringify(payload)
  };
}
function getCacheJson(key) {
  try {
    const res = host.cache.get(key);
    if (!res || !res.found || !res.value) return null;
    return JSON.parse(res.value);
  } catch {
    return null;
  }
}
function putCacheJson(key, value, ttlSec = SEARCH_CACHE_TTL_SEC) {
  try {
    host.cache.put(key, JSON.stringify(value), { ttlSec });
  } catch {
  }
}
async function fetchJson(url, settings, init = {}) {
  const headers = { ...buildAuthHeaders(settings), ...init.headers || {} };
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(url, {
    method: init.method || "GET",
    headers,
    body: init.body ? typeof init.body === "string" ? init.body : JSON.stringify(init.body) : void 0,
    timeoutMs: init.timeoutMs || 12e3
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
async function fetchText(url, settings, timeoutMs = 15e3) {
  const res = await fetch(url, {
    method: "GET",
    headers: buildAuthHeaders(settings),
    timeoutMs
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.text();
}
function extractAnimesList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.animes)) return payload.animes;
  if (Array.isArray(payload?.data?.animes)) return payload.data.animes;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}
function matchesToCandidates(payload, serviceBase) {
  const list = Array.isArray(payload?.matches) ? payload.matches : Array.isArray(payload?.data?.matches) ? payload.data.matches : [];
  const byAnime = /* @__PURE__ */ new Map();
  for (const m of list) {
    const aid = String(m?.animeId ?? m?.episodeId ?? "");
    if (!aid) continue;
    if (!byAnime.has(aid)) {
      byAnime.set(aid, {
        animeId: aid,
        animeTitle: m.animeTitle || m.title || "匹配结果",
        typeDescription: m.typeDescription || m.type || "",
        source: m.source || m.provider || "",
        serviceBase,
        matchBonus: payload?.isMatched ? 25 : 10,
        episodes: []
      });
    }
    byAnime.get(aid).episodes.push({
      episodeId: m.episodeId,
      episodeTitle: m.episodeTitle || "匹配剧集",
      url: m.url || ""
    });
  }
  return [...byAnime.values()].map((raw) => parseAnimeCandidate(raw));
}
async function hydrateAnimesViaBangumi(apiBase, rawAnimes, settings) {
  const out = [];
  for (const anime of rawAnimes.slice(0, 5)) {
    const id = anime?.bangumiId ?? anime?.animeId ?? anime?.id;
    if (id === void 0 || id === null || id === "") continue;
    try {
      const detail = await fetchJson(`${apiBase}/bangumi/${encodeURIComponent(String(id))}`, settings, { timeoutMs: 8e3 });
      const bangumi = detail?.bangumi || detail?.data?.bangumi || detail?.data || detail;
      const episodes = Array.isArray(bangumi?.episodes) ? bangumi.episodes : [];
      if (!episodes.length) continue;
      out.push(
        parseAnimeCandidate({
          ...anime,
          ...bangumi,
          animeTitle: bangumi?.animeTitle || anime?.animeTitle,
          serviceBase: apiBase,
          episodes
        })
      );
    } catch {
    }
  }
  return out;
}
async function searchSingleV2Endpoint(serviceUrl, settings, target) {
  const apiBase = resolveApiBase(serviceUrl);
  if (!apiBase) return [];
  const keyword = String(target.title || target.originalTitle || "").trim();
  const collected = [];
  if (keyword) {
    let needBangumiFallback = false;
    try {
      const data = await fetchJson(`${apiBase}/search/episodes?anime=${encodeURIComponent(keyword)}`, settings);
      const animes = extractAnimesList(data);
      if (animes.length && animes.every((a) => !Array.isArray(a?.episodes) || !a.episodes.length)) {
        collected.push(...await hydrateAnimesViaBangumi(apiBase, animes, settings));
      } else {
        for (const a of animes) {
          const parsed = parseAnimeCandidate({ ...a, serviceBase: apiBase });
          if (parsed.episodes.length) collected.push(parsed);
        }
      }
      if (!collected.length) needBangumiFallback = true;
    } catch {
      needBangumiFallback = true;
    }
    if (needBangumiFallback && !collected.length) {
      try {
        const animeData = await fetchJson(`${apiBase}/search/anime?keyword=${encodeURIComponent(keyword)}`, settings);
        const rawAnimes = extractAnimesList(animeData);
        if (rawAnimes.length) {
          collected.push(...await hydrateAnimesViaBangumi(apiBase, rawAnimes, settings));
        }
      } catch {
      }
    }
  }
  if (!collected.length && target.fileName) {
    try {
      const matchData = await fetchJson(`${apiBase}/match`, settings, {
        method: "POST",
        body: {
          fileName: target.fileName,
          fileHash: "00000000000000000000000000000000",
          fileSize: 0,
          videoDuration: target.durationSeconds || 0,
          matchMode: "hashAndFileName"
        },
        timeoutMs: 1e4
      });
      collected.push(...matchesToCandidates(matchData, apiBase));
    } catch {
    }
  }
  return collected;
}
async function resolveTarget(mediaId) {
  const item = host.ext.media.get(mediaId);
  if (!item) return null;
  let series = null;
  if (item.itemType === "Episode" && item.seriesId) {
    try {
      series = host.ext.media.get(item.seriesId);
    } catch {
    }
  }
  const title = item.itemType === "Episode" ? String(series?.title || item.seriesTitle || item.title || "").trim() : String(item.title || "").trim();
  const originalTitle = item.itemType === "Episode" ? String(series?.originalTitle || item.originalTitle || "").trim() : String(item.originalTitle || "").trim();
  return {
    mediaId: Number(item.id) || mediaId,
    seriesId: Number(item.seriesId) || 0,
    itemType: String(item.itemType || "Movie"),
    title,
    originalTitle,
    year: extractYear(series || item),
    seasonNumber: Number(item.seasonNumber) || 0,
    episodeNumber: Number(item.episodeNumber) || 0,
    episodeCount: Number(item.seasonEpisodeCount) || 0,
    tmdbId: String(item.topTmdbId || series?.tmdbId || item.tmdbId || ""),
    fileName: fileBaseName(item.path),
    durationSeconds: Number(item.durationSeconds) || 0
  };
}
async function fetchDirectProtocolComments(mode, settings, target) {
  let url = "";
  if (mode === "template") {
    url = interpolateTemplateUrl(settings.serviceUrl, target);
  } else if (mode === "dplayer") {
    const id = target.tmdbId ? `${target.tmdbId}${target.seasonNumber ? `-s${target.seasonNumber}e${target.episodeNumber}` : ""}` : `${target.title}${target.episodeNumber ? `-${target.episodeNumber}` : ""}`;
    url = appendQueryParam(settings.serviceUrl, "id", id);
  } else if (mode === "dmku") {
    const id = `${target.title}${target.episodeNumber ? ` 第${target.episodeNumber}集` : ""}`;
    url = appendQueryParam(settings.serviceUrl, "id", id);
    if (!/[?&]ac=dm(?:&|$)/i.test(url)) {
      url = appendQueryParam(url, "ac", "dm");
    }
  }
  if (!isHttpUrl(url)) return null;
  const text = await fetchText(url, settings);
  return normalizeCommentsPayload(text);
}
async function resolveV2Candidate(settings, target) {
  const rev = Number(host.context?.settingsRevision) || 1;
  const scopeKey = target.seriesId > 0 ? `s${target.seriesId}:season${target.seasonNumber}` : `m${target.mediaId}`;
  const cacheKey = `dm:search:rev${rev}:${scopeKey}`;
  const cached = getCacheJson(cacheKey);
  if (cached && Array.isArray(cached.episodes)) {
    return cached;
  }
  let candidates = await searchSingleV2Endpoint(settings.serviceUrl, settings, target);
  if (!candidates.length && isHttpUrl(settings.fallbackServiceUrl)) {
    candidates = await searchSingleV2Endpoint(settings.fallbackServiceUrl, settings, target);
  }
  if (!candidates.length) return null;
  const ranked = rankAnimeCandidates(candidates, target, {
    preferredPlatform: settings.preferredPlatform
  });
  const best = ranked.find((c) => {
    const seasonMismatch = target.seasonNumber > 0 && c.seasonNumber > 0 && c.seasonNumber !== target.seasonNumber;
    return c.score >= MIN_MATCH_SCORE && !seasonMismatch;
  });
  if (!best) return null;
  putCacheJson(cacheKey, best, SEARCH_CACHE_TTL_SEC);
  return best;
}
async function fetchEpisodeComments(candidate, episode, settings) {
  const urls = [];
  const primaryBase = candidate.serviceBase || resolveApiBase(settings.serviceUrl);
  const fallbackBase = resolveApiBase(settings.fallbackServiceUrl);
  if (episode.directUrl) {
    urls.push(episode.directUrl);
  }
  if (episode.episodeId && primaryBase) {
    urls.push(`${primaryBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`);
  } else if (episode.url && primaryBase) {
    urls.push(`${primaryBase}/extcomment?url=${encodeURIComponent(episode.url)}`);
  }
  if (fallbackBase && fallbackBase !== primaryBase) {
    if (episode.episodeId) {
      urls.push(`${fallbackBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`);
    } else if (episode.url) {
      urls.push(`${fallbackBase}/extcomment?url=${encodeURIComponent(episode.url)}`);
    }
  }
  for (const url of urls) {
    try {
      const text = await fetchText(url, settings);
      return normalizeCommentsPayload(text);
    } catch {
    }
  }
  return null;
}
var backend_default = defineBackend({
  serve: {
    async comments(req) {
      const mediaId = Number(req?.query?.mediaId);
      if (!Number.isInteger(mediaId) || mediaId <= 0) {
        return jsonResponse(EMPTY_RESPONSE_BODY);
      }
      const rawSettings = host.settings.all() || {};
      const settings = {
        ...rawSettings,
        serviceUrl: isHttpUrl(rawSettings.serviceUrl) ? rawSettings.serviceUrl : DEFAULT_SERVICE_URL
      };
      const target = await resolveTarget(mediaId);
      if (!target || !target.title && !target.fileName) {
        return jsonResponse(EMPTY_RESPONSE_BODY);
      }
      const mode = detectEffectiveApiMode(settings);
      try {
        if (mode !== "dandan_v2") {
          const direct = await fetchDirectProtocolComments(mode, settings, target);
          return jsonResponse(direct || EMPTY_RESPONSE_BODY);
        }
        const candidate = await resolveV2Candidate(settings, target);
        if (!candidate) return jsonResponse(EMPTY_RESPONSE_BODY);
        const episode = pickEpisode(candidate, target);
        if (!episode) return jsonResponse(EMPTY_RESPONSE_BODY);
        const payload = await fetchEpisodeComments(candidate, episode, settings);
        return jsonResponse(payload || EMPTY_RESPONSE_BODY);
      } catch (err) {
        host.log.warn("danmaku fetch failed", { mediaId, error: String(err?.message || err) });
        return jsonResponse(EMPTY_RESPONSE_BODY);
      }
    }
  }
});
