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

// src/match.mjs
var TITLE_PUNCT_RE = /[\s·・:：\-—_~～!！?？,，.。()（）【】[\]《》<>'"“”‘’/\\]+/g;
var EXTRA_RE = /(?:预告|花絮|彩蛋|特辑|先导|片花|番外|幕后(?:花絮|特辑|制作|纪实|纪录|揭秘)|^幕后(?:$|[\s:：-])|\b(?:SP|OVA|OAD|PV|CM|NCOP|NCED|Trailer|Teaser|Preview)\b)/i;
var SPINOFF_RE = /(?:预告|花絮|彩蛋|特辑|幕后(?:花絮|特辑|制作|纪实|纪录|揭秘)|先导|片花|精编版|速看|解说|合集|\breaction\b)/i;
var CN_NUMS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
var CJK_RE = /[\u3400-\u9fff]/;
var PLATFORM_RULES = [
  { id: "bilibili", rank: 14, re: /(?:bilibili|b站|哔哩哔哩|b23\.tv)/i },
  { id: "tencent", rank: 13, re: /(?:tencent|qq\.com|v\.qq|腾讯)/i },
  { id: "iqiyi", rank: 12, re: /(?:iqiyi|iq\.com|爱奇艺)/i },
  { id: "youku", rank: 11, re: /(?:youku|优酷)/i },
  { id: "mgtv", rank: 10, re: /(?:mgtv|芒果)/i }
];
var PLATFORM_LABELS = {
  bilibili: { zh: "哔哩哔哩", en: "Bilibili" },
  tencent: { zh: "腾讯视频", en: "Tencent" },
  iqiyi: { zh: "爱奇艺", en: "iQIYI" },
  youku: { zh: "优酷", en: "Youku" },
  mgtv: { zh: "芒果TV", en: "MangoTV" },
  dandan: { zh: "弹弹play", en: "Dandanplay" },
  dandanplay: { zh: "弹弹play", en: "Dandanplay" },
  renren: { zh: "人人视频", en: "Renren" },
  hanjukankan: { zh: "韩剧看看", en: "Hanjukankan" },
  bahamut: { zh: "巴哈姆特", en: "Bahamut" },
  hongguo: { zh: "红果短剧", en: "Hongguo" },
  other: { zh: "其他源", en: "Other" }
};
function formatPlatformLabel(platformId, lang = "zh") {
  const id = String(platformId || "").trim().toLowerCase() || "other";
  const entry = PLATFORM_LABELS[id];
  if (entry) return lang === "en" ? entry.en : entry.zh;
  return id;
}
function hasCjk(value) {
  return CJK_RE.test(String(value || ""));
}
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
var VIDEO_EXT_RE = /\.(mkv|mp4|avi|rmvb|rm|wmv|mov|flv|ts|m2ts|webm|iso|mpg|mpeg)$/i;
var FILE_NOISE_RE = new RegExp(
  [
    "^(?:\\d{3,4}[pi]|[248]k|uhd|hdr\\d*|bd|bdrip|bluray|blu-ray|remux|web|web-dl|webdl|webrip|hdtv|dvd|dvdrip|hd|hdrip)(?![a-z])",
    "^(?:x26[45]|h\\.?26[45]|hevc|avc|aac|ac3|eac3|ddp\\d*(?:\\.\\d)?|dts|truehd|atmos|flac|10bit|8bit)$",
    "^(?:19|20)\\d{2}$",
    "^s\\d{1,2}(?:e\\d{1,4})?(?:v\\d)?$",
    "^ep?\\d{1,4}(?:v\\d)?$",
    "^第\\s*(?:\\d{1,4}|[一二三四五六七八九十]{1,3})\\s*[集话話期回篇季]$",
    "中字|中英|双语|国语|粤语|国粤|简繁|字幕|导演|剪辑|加长|未删|完整|修复|重制|蓝光|高清|超清|原盘|特效"
  ].join("|"),
  "i"
);
var SEASON_DIR_RE = /^(?:season\s*(\d{1,2})|s(\d{1,2})|第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|specials?|sp|ova|bdmv|stream|video_ts)$/i;
var USER_HOME_PARENT_RE = /^(?:\.remotefs|home|users)$/i;
var GENERIC_DIR_RE = /^(?:downloads?|videos?|movies?|tv|tv[\s._-]*shows?|series|animes?|cartoons?|media|medialib|others?|files?|home|root|share|shared|public|nas|usb|disk\d*|vol\d*|volume\d*|mnt|data|cloud|aliyun|quark|baidu|115|pikpak|strm|电影|电视剧|剧集|动漫|动画|番剧|日番|国漫|美剧|日剧|韩剧|港剧|综艺|纪录片|视频|影视|下载|其他|未分类|网盘|云盘)$/i;
function cleanFileNameTitle(fileName) {
  let base = String(fileName || "").trim().replace(VIDEO_EXT_RE, "");
  if (!base) return "";
  base = base.replace(/[【\[(（][^】\])）]*[】\])）]/g, " ");
  const tokens = base.split(/[.\s_]+/).filter(Boolean);
  const kept = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (kept.length > 0) {
      if (FILE_NOISE_RE.test(token)) break;
      if (token === "-" || token === "—") {
        const next = tokens[i + 1];
        if (!next || /^\d{1,4}(?:v\d)?$/i.test(next) || FILE_NOISE_RE.test(next)) break;
      }
    }
    kept.push(token);
  }
  return kept.join(" ").replace(/\s+/g, " ").trim();
}
function parseVideoFileHints(pathStr, rawFileName) {
  const fileName = String(rawFileName || fileBaseName(pathStr) || "").trim();
  const stem = fileName.replace(VIDEO_EXT_RE, "").replace(/\[[0-9a-f]{8}\]/gi, " ");
  const cleanTitle = cleanFileNameTitle(fileName);
  let seasonNumber = 0;
  let episodeNumber = 0;
  const seMatch = /(?:^|[\s._\-[【(])S(\d{1,2})\s*E(\d{1,4})(?:v\d)?(?=$|[\s._\-\]】)])/i.exec(stem);
  if (seMatch) {
    seasonNumber = Number(seMatch[1]) || 0;
    episodeNumber = Number(seMatch[2]) || 0;
  } else {
    const cnSeason = /第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季/.exec(stem);
    if (cnSeason) seasonNumber = parseCnOrDigits(cnSeason[1]) || 0;
    const cnEp = /第\s*(\d{1,4}|[一二三四五六七八九十]{1,3})\s*[集话話期回]/.exec(stem);
    if (cnEp) {
      episodeNumber = parseCnOrDigits(cnEp[1]) || 0;
    } else {
      const epMatch = /(?:^|[\s._\-[【(])EP?\s*(\d{1,4})(?:v\d)?(?=$|[\s._\-\]】)])/i.exec(stem);
      if (epMatch) {
        episodeNumber = Number(epMatch[1]) || 0;
      } else {
        const dashEp = /\s-\s*(\d{1,4})(?:v\d)?(?=$|[\s._[\](（])/.exec(stem);
        if (dashEp) episodeNumber = Number(dashEp[1]) || 0;
      }
    }
  }
  let year = 0;
  const tokens = stem.replace(/[【\[(（][^】\])）]*[】\])）]/g, " ").split(/[.\s_]+/).filter(Boolean);
  for (let i = 1; i < tokens.length; i++) {
    if (/^(?:19|20)\d{2}$/.test(tokens[i])) {
      year = Number(tokens[i]);
      break;
    }
  }
  let folderTitle = "";
  const segments = String(pathStr || "").trim().split(/[\\/]+/).filter(Boolean);
  if (segments.length >= 2) {
    let dirIdx = segments.length - 2;
    while (dirIdx >= 0 && SEASON_DIR_RE.test(segments[dirIdx])) {
      const sm = SEASON_DIR_RE.exec(segments[dirIdx]);
      if (!seasonNumber && sm) {
        seasonNumber = parseCnOrDigits(sm[1] || sm[2] || sm[3]) || 0;
      }
      dirIdx -= 1;
    }
    if (dirIdx >= 0) {
      const candidateDir = segments[dirIdx];
      const parentOfDir = dirIdx > 0 ? segments[dirIdx - 1] : "";
      const isUserRoot = USER_HOME_PARENT_RE.test(parentOfDir);
      const isHiddenOrDrive = candidateDir.startsWith(".") || /^[a-z]:$/i.test(candidateDir);
      if (!isUserRoot && !isHiddenOrDrive && !GENERIC_DIR_RE.test(candidateDir)) {
        folderTitle = cleanFileNameTitle(candidateDir) || candidateDir.trim();
      }
    }
  }
  return { cleanTitle, folderTitle, seasonNumber, episodeNumber, year };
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
  const fromMatch = /\bfrom\s+([a-z0-9_.-]+)\s*$/i.exec(String(rawTitle || "").trim());
  if (fromMatch && fromMatch[1]) {
    return { id: fromMatch[1].toLowerCase(), rank: 8 };
  }
  const hint = String(sourceHint || "").trim().toLowerCase();
  if (hint && /^[a-z0-9_.-]+$/.test(hint)) {
    return { id: hint, rank: 8 };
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
    platformLabel: formatPlatformLabel(platform.id, "zh"),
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
function charDiceSimilarity(a, b) {
  if (!a || !b || a.length < 2 || b.length < 2) return 0;
  if (!hasCjk(a) || !hasCjk(b)) return 0;
  const counts = /* @__PURE__ */ new Map();
  for (const ch of a) counts.set(ch, (counts.get(ch) || 0) + 1);
  let common = 0;
  for (const ch of b) {
    const c = counts.get(ch) || 0;
    if (c > 0) {
      common += 1;
      counts.set(ch, c - 1);
    }
  }
  return 2 * common / (a.length + b.length);
}
function isContinuousAbsoluteMatch(cand, target = {}) {
  const targetSeason = Number(target.seasonNumber) || 0;
  const targetEp = Number(target.episodeNumber) || 0;
  if (targetSeason <= 1 || targetEp <= 24) return false;
  const candSeason = Number(cand?.seasonNumber) || 0;
  if (candSeason > 1) return false;
  const episodes = Array.isArray(cand?.episodes) ? cand.episodes : [];
  return episodes.some((e) => !e.isExtra && e.episodeNumber === targetEp);
}
function rankAnimeCandidates(rawList, target = {}, options = {}) {
  const preferred = String(options.preferredPlatform || "auto").trim().toLowerCase();
  const candidates = (Array.isArray(rawList) ? rawList : []).map((item) => item?.cleanTitle && Array.isArray(item?.episodes) ? item : parseAnimeCandidate(item)).filter((item) => item.episodes.length > 0);
  const rawTitles = [target.title, target.originalTitle, ...Array.isArray(target.altTitles) ? target.altTitles : []];
  const targetTitles = [...new Set(rawTitles.map((v) => normalizeTitle(v)).filter(Boolean))];
  const rawTargetText = rawTitles.filter(Boolean).join(" ");
  const targetYear = Number(target.year) || 0;
  const targetSeason = Number(target.seasonNumber) || 0;
  const targetEp = Number(target.episodeNumber) || 0;
  const targetEpCount = Number(target.episodeCount) || 0;
  const isMovie = target.itemType === "Movie" || target.itemType === "Video" && !targetSeason && !targetEp;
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
      } else {
        const dice = charDiceSimilarity(t, normBase);
        if (dice >= 0.6) {
          titleScore = Math.max(titleScore, Math.round(dice * 72));
        }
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
    const continuousAbs = isContinuousAbsoluteMatch(cand, target);
    if (targetSeason > 0 && cand.seasonNumber > 0) {
      if (cand.seasonNumber === targetSeason) score += 35;
      else if (!continuousAbs) score -= 45;
    } else if (targetSeason > 1 && cand.seasonNumber === 0 && !cand.cleanTitle.includes(String(targetSeason))) {
      if (!continuousAbs) score -= 18;
    }
    const isCandMovie = cand.category.includes("电影") || cand.category.toLowerCase() === "movie";
    const isCandShortDrama = /(?:短剧|微短剧)/.test(cand.category);
    if (isMovie) {
      if (isCandMovie) score += 30;
      if (isCandShortDrama) score -= 150;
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
  const rawEpNum = Number(target.episodeNumber) || 0;
  const offset = Number(target.episodeOffset) || 0;
  const epNum = rawEpNum > 0 ? rawEpNum + offset : 0;
  const nonExtra = episodes.filter((e) => !e.isExtra);
  if (rawEpNum > 0 && epNum <= 0) {
    return null;
  }
  if (epNum > 0) {
    const exact = nonExtra.find((e) => e.episodeNumber === epNum);
    if (exact) return exact;
    if (nonExtra[epNum - 1]) return nonExtra[epNum - 1];
    if (episodes.length === 1 && Number(candidate?.matchBonus) >= 25) return episodes[0];
    return null;
  }
  if (episodes.length === 1) return episodes[0];
  const isCandMovie = String(candidate?.category || "").includes("电影") || String(candidate?.category || "").toLowerCase() === "movie";
  if (target.itemType === "Video" && (nonExtra.length === 1 || isCandMovie)) {
    return nonExtra[0] || episodes[0];
  }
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
var DEFAULT_SERVICE_URL = "https://dm.syemby.com/shunyingdm";
var EMPTY_RESPONSE_BODY = JSON.stringify({ count: 0, comments: [] });
var MANUAL_BINDING_PREFIX = "dm:bind:";
var SEARCH_CACHE_TTL_SEC = 6 * 60 * 60;
var EMPTY_MATCH_CACHE_TTL_SEC = 5 * 60;
var MIN_MATCH_SCORE = 55;
var SINGLE_SOURCE_SEARCH_TIMEOUT_MS = 3e4;
var SINGLE_SOURCE_SEARCH_RETRY_TIMEOUT_MS = 18e3;
var FALLBACK_AWARE_SEARCH_TIMEOUT_MS = 22e3;
var FALLBACK_AWARE_SEARCH_RETRY_TIMEOUT_MS = 12e3;
var FALLBACK_AWARE_COMMENT_TIMEOUT_MS = 22e3;
var SINGLE_SOURCE_TEXT_COMMENT_TIMEOUT_MS = 28e3;
var PROBE_TIMEOUT_MS = 15e3;
function getEffectiveSettings() {
  const rawSettings = host?.settings?.all?.() || {};
  return {
    ...rawSettings,
    serviceUrl: isHttpUrl(rawSettings.serviceUrl) ? rawSettings.serviceUrl : DEFAULT_SERVICE_URL
  };
}
function movieBindingKey(mediaId) {
  return `${MANUAL_BINDING_PREFIX}m:${Number(mediaId)}`;
}
function seasonBindingKey(seriesId, seasonNumber) {
  return `${MANUAL_BINDING_PREFIX}s:${Number(seriesId)}:season${Number(seasonNumber)}`;
}
function episodeBindingKey(episodeMediaId) {
  return `${MANUAL_BINDING_PREFIX}e:${Number(episodeMediaId)}`;
}
function getKvJson(key) {
  if (!key || typeof host?.kv?.get !== "function") return null;
  try {
    const res = host.kv.get(key, { scope: "user" });
    if (!res || !res.found || res.value === void 0 || res.value === null) return null;
    return typeof res.value === "string" ? JSON.parse(res.value) : res.value;
  } catch {
    return null;
  }
}
function setKvJson(key, value) {
  if (!key || typeof host?.kv?.set !== "function") return;
  host.kv.set(key, value, { scope: "user" });
}
function deleteKvKey(key) {
  if (!key || typeof host?.kv?.delete !== "function") return;
  try {
    host.kv.delete(key, { scope: "user" });
  } catch {
  }
}
function listAllManualBindings() {
  if (typeof host?.kv?.list !== "function") return [];
  const items = [];
  let cursor = void 0;
  for (let page = 0; page < 10; page++) {
    const res = host.kv.list({
      scope: "user",
      prefix: MANUAL_BINDING_PREFIX,
      limit: 200,
      ...cursor ? { cursor } : {}
    });
    const batch = Array.isArray(res?.items) ? res.items : [];
    for (const entry of batch) {
      if (!entry?.key || !entry?.value) continue;
      const value = typeof entry.value === "string" ? (() => {
        try {
          return JSON.parse(entry.value);
        } catch {
          return null;
        }
      })() : entry.value;
      if (value && typeof value === "object") {
        items.push({ key: entry.key, value, updatedAt: Number(entry.updatedAt || value.updatedAt || 0) });
      }
    }
    if (!res?.nextCursor || batch.length === 0) break;
    cursor = res.nextCursor;
  }
  return items;
}
function sanitizeEpisodeForStorage(ep) {
  if (!ep || typeof ep !== "object") return null;
  const episodeId = ep.episodeId !== void 0 && ep.episodeId !== null ? String(ep.episodeId).trim() : "";
  const directUrl = isHttpUrl(ep.directUrl) ? String(ep.directUrl).trim() : "";
  const url = isHttpUrl(ep.url) ? String(ep.url).trim() : "";
  if (!episodeId && !directUrl && !url) return null;
  return {
    episodeId,
    directUrl,
    url,
    episodeNumber: Number(ep.episodeNumber) || 0,
    title: String(ep.title || ep.episodeTitle || "").trim(),
    isExtra: Boolean(ep.isExtra)
  };
}
function sanitizeCandidateForStorage(cand, fallbackServiceBase = "") {
  if (!cand || typeof cand !== "object") return null;
  const episodes = (Array.isArray(cand.episodes) ? cand.episodes : []).map(sanitizeEpisodeForStorage).filter(Boolean);
  if (!episodes.length) return null;
  const platform = String(cand.platform || "other").trim().toLowerCase() || "other";
  const cleanTitle = String(cand.cleanTitle || cand.rawTitle || cand.animeTitle || "").trim();
  return {
    animeId: String(cand.animeId || cleanTitle),
    rawTitle: String(cand.rawTitle || cleanTitle),
    cleanTitle,
    baseTitle: String(cand.baseTitle || cleanTitle),
    platform,
    platformLabel: String(cand.platformLabel || formatPlatformLabel(platform, "zh")),
    category: String(cand.category || ""),
    year: Number(cand.year) || 0,
    seasonNumber: Number(cand.seasonNumber) || 0,
    episodeCount: Number(cand.episodeCount) || episodes.filter((e) => !e.isExtra).length || episodes.length,
    serviceBase: isHttpUrl(cand.serviceBase) ? String(cand.serviceBase).trim() : fallbackServiceBase,
    episodes
  };
}
function summarizeBinding(record) {
  if (!record || typeof record !== "object") return null;
  const base = {
    kind: record.kind,
    scopeType: record.scopeType,
    mediaId: Number(record.mediaId) || 0,
    seriesId: Number(record.seriesId) || 0,
    seasonNumber: Number(record.seasonNumber) || 0,
    episodeMediaId: Number(record.episodeMediaId) || 0,
    episodeOffset: Number(record.episodeOffset) || 0,
    updatedAt: Number(record.updatedAt) || 0
  };
  if (record.kind === "disabled") {
    return base;
  }
  if (record.kind === "episode") {
    const platform2 = String(record.platform || "other");
    return {
      ...base,
      animeId: String(record.animeId || ""),
      animeTitle: String(record.animeTitle || ""),
      platform: platform2,
      platformLabel: String(record.platformLabel || formatPlatformLabel(platform2, "zh")),
      episode: record.episode || null
    };
  }
  const cand = record.candidate || {};
  const platform = String(cand.platform || "other");
  return {
    ...base,
    animeId: String(cand.animeId || ""),
    animeTitle: String(cand.cleanTitle || cand.rawTitle || ""),
    rawTitle: String(cand.rawTitle || ""),
    platform,
    platformLabel: String(cand.platformLabel || formatPlatformLabel(platform, "zh")),
    year: Number(cand.year) || 0,
    category: String(cand.category || ""),
    episodeCount: Number(cand.episodeCount) || (Array.isArray(cand.episodes) ? cand.episodes.length : 0)
  };
}
function resolveManualBindingForTarget(target) {
  if (!target) return null;
  if (target.itemType === "Episode" && target.mediaId > 0) {
    const epKey = episodeBindingKey(target.mediaId);
    const epBind = getKvJson(epKey);
    if (epBind && typeof epBind === "object") {
      return { key: epKey, binding: epBind, scopeType: "episode" };
    }
  }
  if (target.seriesId > 0 && target.seasonNumber > 0) {
    const sKey = seasonBindingKey(target.seriesId, target.seasonNumber);
    const sBind = getKvJson(sKey);
    if (sBind && typeof sBind === "object") {
      return { key: sKey, binding: sBind, scopeType: "season" };
    }
  }
  if (target.mediaId > 0) {
    const mKey = movieBindingKey(target.mediaId);
    const mBind = getKvJson(mKey);
    if (mBind && typeof mBind === "object") {
      return { key: mKey, binding: mBind, scopeType: "movie" };
    }
  }
  return null;
}
function jsonResponse(payload, opts = {}) {
  const status = opts.status || 200;
  const resp = {
    kind: "body",
    status,
    contentType: "application/json; charset=utf-8",
    body: typeof payload === "string" ? payload : JSON.stringify(payload)
  };
  if (status === 200 && Number(opts.cacheTtlSec) > 0) {
    resp.cacheTtlSec = Number(opts.cacheTtlSec);
  }
  return resp;
}
function errorResponse(status, message) {
  return jsonResponse({ error: String(message || "upstream danmaku error"), count: 0, comments: [] }, { status });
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
function deleteCacheKey(key) {
  if (!key) return;
  try {
    host?.cache?.delete?.(key);
  } catch {
  }
}
function remainingBudgetMs(reserveMs = 1500) {
  const deadline = Number(host?.context?.deadlineMs || 0);
  if (!deadline) return 45e3;
  return Math.max(0, deadline - Date.now() - reserveMs);
}
function isTransientNetworkError(msg) {
  return /tls handshake timeout|context deadline exceeded|client\.timeout|awaiting headers|timed out|eof|connection reset|broken pipe|i\/o timeout|upstream returned http 50[234]|^http 50[234]$/i.test(
    String(msg || "")
  );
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
function logInfo(message, fields) {
  try {
    host?.log?.info?.(message, fields);
  } catch {
  }
}
function logWarn(message, fields) {
  try {
    host?.log?.warn?.(message, fields);
  } catch {
  }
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
        matchBonus: payload?.isMatched ? 65 : 10,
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
    const budget = remainingBudgetMs(2500);
    if (budget < 3e3) break;
    try {
      const detail = await fetchJson(`${apiBase}/bangumi/${encodeURIComponent(String(id))}`, settings, {
        timeoutMs: Math.min(1e4, budget)
      });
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
function pickBestRankedCandidate(candidates, target, settings) {
  if (!Array.isArray(candidates) || !candidates.length) {
    return { best: null, ranked: [] };
  }
  const ranked = rankAnimeCandidates(candidates, target, {
    preferredPlatform: settings?.preferredPlatform
  });
  const hasPickableEpisode = (c) => Boolean(pickEpisode(c, target));
  const strictBest = ranked.find((c) => {
    const seasonMismatch = target.seasonNumber > 0 && c.seasonNumber > 0 && c.seasonNumber !== target.seasonNumber;
    return c.score >= MIN_MATCH_SCORE && !seasonMismatch && hasPickableEpisode(c);
  });
  if (strictBest) return { best: strictBest, ranked };
  const absBest = ranked.find((c) => {
    const seasonMismatch = target.seasonNumber > 0 && c.seasonNumber > 0 && c.seasonNumber !== target.seasonNumber && !isContinuousAbsoluteMatch(c, target);
    return c.score >= MIN_MATCH_SCORE && !seasonMismatch && hasPickableEpisode(c);
  });
  return { best: absBest || null, ranked };
}
function buildSearchKeywords(target) {
  const raw = target.itemType === "Video" ? [target.title, ...Array.isArray(target.altTitles) ? target.altTitles : [], target.originalTitle, cleanFileNameTitle(target.fileName)] : [target.title, target.originalTitle, cleanFileNameTitle(target.fileName)];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of raw) {
    const trimmed = String(item || "").trim();
    const norm = normalizeTitle(trimmed);
    if (!trimmed || !norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push(trimmed);
    if (out.length >= 2) break;
  }
  return out;
}
function buildMatchFileNames(target) {
  const out = [];
  const ep = Number(target.episodeNumber) || 0;
  const season = Number(target.seasonNumber) || 0;
  if (target.title && ep > 0 && (season > 1 && ep > 24 || hasCjk(target.title) && !hasCjk(target.fileName))) {
    out.push(`${target.title} S01E${ep}.mkv`);
  }
  if (target.fileName && !out.includes(target.fileName)) {
    out.push(target.fileName);
  }
  return out.slice(0, 2);
}
async function searchSingleV2Endpoint(serviceUrl, settings, target, opts = {}) {
  const apiBase = resolveApiBase(serviceUrl);
  if (!apiBase) return { candidates: [], hadUpstreamError: false };
  const hasFallback = Boolean(opts.hasFallback);
  const firstAttemptTimeoutCap = hasFallback ? FALLBACK_AWARE_SEARCH_TIMEOUT_MS : SINGLE_SOURCE_SEARCH_TIMEOUT_MS;
  const retryAttemptTimeoutCap = hasFallback ? FALLBACK_AWARE_SEARCH_RETRY_TIMEOUT_MS : SINGLE_SOURCE_SEARCH_RETRY_TIMEOUT_MS;
  const minRetryBudget = hasFallback ? 16e3 : 8e3;
  const overrideKeywords = Array.isArray(opts.keywordsOverride) ? opts.keywordsOverride.map((k) => String(k || "").trim()).filter(Boolean) : [];
  const keywords = overrideKeywords.length ? overrideKeywords : buildSearchKeywords(target);
  const collected = [];
  let hadUpstreamError = false;
  for (let kwIdx = 0; kwIdx < keywords.length; kwIdx++) {
    if (collected.length > 0 || hadUpstreamError) break;
    if (kwIdx > 0 && remainingBudgetMs(4e3) < 6e3) break;
    const keyword = keywords[kwIdx];
    let needBangumiFallback = false;
    let data = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const budget = remainingBudgetMs(2500);
      const timeoutMs = attempt === 1 ? Math.min(firstAttemptTimeoutCap, Math.max(5e3, budget)) : Math.min(retryAttemptTimeoutCap, budget);
      if (timeoutMs < 3e3) break;
      try {
        data = await fetchJson(`${apiBase}/search/episodes?anime=${encodeURIComponent(keyword)}`, settings, {
          timeoutMs
        });
        break;
      } catch (err) {
        const msg = String(err?.message || err);
        logWarn("danmaku search/episodes failed", {
          mediaId: target.mediaId,
          apiBase,
          keyword,
          attempt,
          timeoutMs,
          error: msg
        });
        const status = Number(err?.status || 0);
        if (status === 404 || status === 405) {
          needBangumiFallback = true;
          break;
        }
        if (attempt < 2 && isTransientNetworkError(msg) && remainingBudgetMs(2500) >= minRetryBudget) {
          continue;
        }
        hadUpstreamError = true;
        break;
      }
    }
    if (data !== null) {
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
    }
    if (needBangumiFallback && !collected.length && !hadUpstreamError) {
      const animeBudget = remainingBudgetMs(2500);
      if (animeBudget >= 3e3) {
        try {
          const animeData = await fetchJson(`${apiBase}/search/anime?keyword=${encodeURIComponent(keyword)}`, settings, {
            timeoutMs: Math.min(12e3, Math.max(4e3, animeBudget))
          });
          const rawAnimes = extractAnimesList(animeData);
          if (rawAnimes.length) {
            collected.push(...await hydrateAnimesViaBangumi(apiBase, rawAnimes, settings));
          }
        } catch (err) {
          hadUpstreamError = true;
          logWarn("danmaku search/anime failed", {
            mediaId: target.mediaId,
            apiBase,
            keyword,
            error: String(err?.message || err)
          });
        }
      }
    }
  }
  const matchFileNames = opts.skipMatchFallback ? [] : buildMatchFileNames(target);
  if (!pickBestRankedCandidate(collected, target, settings).best && !hadUpstreamError && matchFileNames.length) {
    for (const mf of matchFileNames) {
      const matchBudget = remainingBudgetMs(2500);
      if (matchBudget < 4e3) break;
      try {
        const matchData = await fetchJson(`${apiBase}/match`, settings, {
          method: "POST",
          body: {
            fileName: mf,
            fileHash: "00000000000000000000000000000000",
            fileSize: 0,
            videoDuration: target.durationSeconds || 0,
            matchMode: "hashAndFileName"
          },
          timeoutMs: Math.min(14e3, Math.max(5e3, matchBudget))
        });
        const matched = matchesToCandidates(matchData, apiBase);
        if (matched.length) {
          collected.push(...matched);
          if (pickBestRankedCandidate(collected, target, settings).best) break;
        }
      } catch (err) {
        if (!collected.length) hadUpstreamError = true;
        logWarn("danmaku match failed", {
          mediaId: target.mediaId,
          apiBase,
          fileName: mf,
          error: String(err?.message || err)
        });
        break;
      }
    }
  }
  return { candidates: collected, hadUpstreamError };
}
async function resolveTarget(mediaId) {
  const item = host.ext.media.get(mediaId);
  if (!item) return null;
  const itemType = String(item.itemType || "Movie");
  const fileName = fileBaseName(item.path);
  let series = null;
  if (itemType === "Episode" && item.seriesId) {
    try {
      series = host.ext.media.get(item.seriesId);
    } catch {
    }
  }
  let title = itemType === "Episode" ? String(series?.title || item.seriesTitle || item.title || "").trim() : String(item.title || "").trim();
  let originalTitle = itemType === "Episode" ? String(series?.originalTitle || item.originalTitle || "").trim() : String(item.originalTitle || "").trim();
  let year = extractYear(series || item);
  let seasonNumber = Number(item.seasonNumber) || 0;
  let episodeNumber = Number(item.episodeNumber) || 0;
  const altTitles = [];
  if (itemType === "Video" || !item.tmdbId && !item.seriesId && itemType !== "Movie" && !episodeNumber) {
    let hints = parseVideoFileHints(item.path, fileName || title);
    if (!hints.folderTitle && Number(item.parentId) > 0) {
      try {
        const parent = host.ext.media.get(Number(item.parentId));
        if (parent?.itemType === "Directory" && parent?.title) {
          const parentHints = parseVideoFileHints(`${parent.title}/${fileName || "video.mkv"}`, fileName || title);
          if (parentHints.folderTitle) hints = { ...hints, folderTitle: parentHints.folderTitle };
        }
      } catch {
      }
    }
    const rawStem = String(fileName || "").replace(/\.[^.]+$/, "").trim();
    const isRawFileTitle = !title || title === fileName || title === rawStem;
    const fileTitle = hints.cleanTitle || cleanFileNameTitle(title);
    const folderTitle = hints.folderTitle;
    if (itemType === "Video") {
      if (!isRawFileTitle && title && title !== fileTitle) {
        altTitles.push(title);
      }
      if (hasCjk(folderTitle) && !hasCjk(fileTitle)) {
        title = folderTitle;
        originalTitle = fileTitle || originalTitle;
      } else {
        title = (isRawFileTitle ? fileTitle : title) || folderTitle || title;
        originalTitle = folderTitle && folderTitle !== title ? folderTitle : isRawFileTitle ? "" : originalTitle;
      }
      for (const candidateTitle of [folderTitle, fileTitle]) {
        if (candidateTitle && !altTitles.includes(candidateTitle)) altTitles.push(candidateTitle);
      }
    }
    if (!seasonNumber && hints.seasonNumber > 0) seasonNumber = hints.seasonNumber;
    if (!episodeNumber && hints.episodeNumber > 0) episodeNumber = hints.episodeNumber;
    if (!year && hints.year > 0) year = hints.year;
  }
  return {
    mediaId: Number(item.id) || mediaId,
    seriesId: Number(item.seriesId) || 0,
    itemType,
    title,
    originalTitle,
    ...altTitles.length ? { altTitles } : {},
    year,
    seasonNumber,
    episodeNumber,
    episodeCount: Number(item.seasonEpisodeCount) || 0,
    tmdbId: String(item.topTmdbId || series?.tmdbId || item.tmdbId || ""),
    fileName,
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
function hashString(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = (h * 33 ^ str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function buildSearchCacheKey(target) {
  const rev = Number(host.context?.settingsRevision) || 1;
  const scopeKey = target.seriesId > 0 ? `s${target.seriesId}:season${target.seasonNumber}` : `m${target.mediaId}`;
  const metaKey = (target.seriesId > 0 ? [target.title, target.originalTitle, target.tmdbId, target.year, target.seasonNumber] : [target.itemType, target.title, target.originalTitle, target.tmdbId, target.year, target.fileName]).map((v) => String(v ?? "")).join("|");
  return `dm:search:rev${rev}:${scopeKey}:${hashString(metaKey)}`;
}
async function resolveV2Candidate(settings, target, opts = {}) {
  const cacheKey = buildSearchCacheKey(target);
  if (!opts.skipCache) {
    const cached = getCacheJson(cacheKey);
    if (cached && Array.isArray(cached.episodes)) {
      return { candidate: cached, cacheKey, fromCache: true, upstreamFailed: false };
    }
  }
  const primaryBase = resolveApiBase(settings.serviceUrl);
  const fallbackBase = isHttpUrl(settings.fallbackServiceUrl) ? resolveApiBase(settings.fallbackServiceUrl) : "";
  const hasFallback = Boolean(fallbackBase && fallbackBase !== primaryBase);
  let { candidates, hadUpstreamError } = await searchSingleV2Endpoint(settings.serviceUrl, settings, target, {
    hasFallback
  });
  if (!candidates.length && hasFallback) {
    const fb = await searchSingleV2Endpoint(settings.fallbackServiceUrl, settings, target, {
      hasFallback: false
    });
    candidates = fb.candidates;
    hadUpstreamError = hadUpstreamError && fb.hadUpstreamError;
  }
  if (!candidates.length) {
    logWarn("danmaku no candidates", {
      mediaId: target.mediaId,
      title: target.title,
      originalTitle: target.originalTitle,
      year: target.year,
      serviceUrl: settings.serviceUrl,
      upstreamFailed: hadUpstreamError
    });
    return { candidate: null, cacheKey, fromCache: false, upstreamFailed: hadUpstreamError };
  }
  const { best, ranked } = pickBestRankedCandidate(candidates, target, settings);
  if (!best) {
    const top = ranked[0];
    logWarn("danmaku candidate below threshold", {
      mediaId: target.mediaId,
      title: target.title,
      seasonNumber: target.seasonNumber,
      episodeNumber: target.episodeNumber,
      candidateCount: ranked.length,
      topTitle: top?.cleanTitle || top?.rawTitle || "",
      topScore: top?.score ?? 0,
      topSeason: top?.seasonNumber ?? 0,
      minScore: MIN_MATCH_SCORE
    });
    return { candidate: null, cacheKey, fromCache: false, upstreamFailed: false };
  }
  putCacheJson(cacheKey, best, SEARCH_CACHE_TTL_SEC);
  return { candidate: best, cacheKey, fromCache: false, upstreamFailed: false };
}
var COMMENT_CACHE_TTL_SEC = 6 * 60 * 60;
var MAX_LARGE_DANMAKU_BYTES = 64 * 1024 * 1024;
var SINGLE_SOURCE_COMMENT_TIMEOUT_MS = 36e3;
function hashStringHex(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}
function resolveEpisodeCacheId(episode) {
  if (episode?.episodeId) return String(episode.episodeId);
  const rawUrl = episode?.url || episode?.directUrl || "";
  if (rawUrl) return `url_${hashStringHex(rawUrl)}`;
  return "";
}
function buildRawCommentCacheKey(cacheId) {
  const rev = Number(host.context?.settingsRevision) || 1;
  const safeEp = String(cacheId || "").replace(/[^a-zA-Z0-9._-]/g, "_");
  return `dm:raw:rev${rev}:ep${safeEp}`;
}
function tryFetchLargeToCache(url, cacheId, settings, timeoutMs = SINGLE_SOURCE_COMMENT_TIMEOUT_MS) {
  if (typeof host?.cache?.fetchToCache !== "function" || !cacheId) return null;
  const key = buildRawCommentCacheKey(cacheId);
  const res = host.cache.fetchToCache({
    url,
    method: "GET",
    headers: buildAuthHeaders(settings),
    key,
    ttlSec: COMMENT_CACHE_TTL_SEC,
    maxBytes: MAX_LARGE_DANMAKU_BYTES,
    timeoutMs,
    contentType: "application/json; charset=utf-8"
  });
  try {
    host.kv.set(key, { size: Number(res?.size || 0), cachedAt: Date.now() }, {
      scope: "user",
      ttlSec: COMMENT_CACHE_TTL_SEC - 300
    });
  } catch {
  }
  return {
    kind: "cacheFile",
    key,
    contentType: "application/json; charset=utf-8",
    _size: Number(res?.size || 0)
  };
}
async function fetchEpisodeComments(candidate, episode, settings) {
  const epKey = resolveEpisodeCacheId(episode);
  const canStreamToCache = Boolean(epKey && typeof host?.cache?.fetchToCache === "function");
  if (canStreamToCache) {
    try {
      const rawKey = buildRawCommentCacheKey(epKey);
      const hit = host.kv.get(rawKey, { scope: "user" });
      if (hit?.found) {
        return {
          payload: {
            kind: "cacheFile",
            key: rawKey,
            contentType: "application/json; charset=utf-8",
            _size: Number(hit.value?.size || 0),
            _cached: true
          },
          rateLimited: false
        };
      }
    } catch {
    }
  }
  const entries = [];
  const primaryBase = candidate.serviceBase || resolveApiBase(settings.serviceUrl);
  const fallbackBase = resolveApiBase(settings.fallbackServiceUrl);
  if (episode.directUrl) {
    entries.push({ url: episode.directUrl, base: "" });
  }
  if (episode.episodeId && primaryBase) {
    entries.push({ url: `${primaryBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`, base: primaryBase });
  }
  if (episode.url && primaryBase) {
    entries.push({
      url: `${primaryBase}/extcomment?url=${encodeURIComponent(episode.url)}`,
      base: primaryBase,
      onlyOn404OfBase: episode.episodeId ? primaryBase : ""
    });
  }
  if (fallbackBase && fallbackBase !== primaryBase) {
    if (episode.episodeId) {
      entries.push({ url: `${fallbackBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`, base: fallbackBase });
    }
    if (episode.url) {
      entries.push({
        url: `${fallbackBase}/extcomment?url=${encodeURIComponent(episode.url)}`,
        base: fallbackBase,
        onlyOn404OfBase: episode.episodeId ? fallbackBase : ""
      });
    }
  }
  const rateLimitedBases = /* @__PURE__ */ new Set();
  const notFoundBases = /* @__PURE__ */ new Set();
  let sawRateLimit = false;
  for (let urlIdx = 0; urlIdx < entries.length; urlIdx++) {
    const { url, base, onlyOn404OfBase } = entries[urlIdx];
    if (base && rateLimitedBases.has(base)) continue;
    if (onlyOn404OfBase && !notFoundBases.has(onlyOn404OfBase)) continue;
    const hasOtherBase = entries.slice(urlIdx + 1).some((e) => e.base !== base && (!e.onlyOn404OfBase || notFoundBases.has(e.onlyOn404OfBase)));
    if (canStreamToCache) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const budget2 = remainingBudgetMs();
        if (budget2 < 2500) break;
        const timeoutMs = hasOtherBase ? Math.min(FALLBACK_AWARE_COMMENT_TIMEOUT_MS, Math.max(4e3, Math.floor(budget2 * 0.6))) : Math.min(SINGLE_SOURCE_COMMENT_TIMEOUT_MS, budget2);
        try {
          const cached = tryFetchLargeToCache(url, epKey, settings, timeoutMs);
          if (cached) return { payload: cached, rateLimited: false };
        } catch (err) {
          const msg = String(err?.message || err);
          logWarn("danmaku comment fetchToCache failed", {
            episodeId: epKey,
            url,
            attempt,
            timeoutMs,
            error: msg
          });
          if (/\bhttp 429\b/i.test(msg) || Number(err?.status) === 429) {
            sawRateLimit = true;
            if (base) rateLimitedBases.add(base);
            break;
          }
          if (/\bhttp 404\b/i.test(msg) || Number(err?.status) === 404) {
            if (base) notFoundBases.add(base);
            break;
          }
          if (attempt < 2 && isTransientNetworkError(msg) && remainingBudgetMs() >= (hasOtherBase ? 12e3 : 5e3)) {
            continue;
          }
          break;
        }
      }
      continue;
    }
    const budget = remainingBudgetMs();
    if (budget < 2500) break;
    try {
      const textTimeoutMs = Math.min(
        hasOtherBase ? FALLBACK_AWARE_COMMENT_TIMEOUT_MS : SINGLE_SOURCE_TEXT_COMMENT_TIMEOUT_MS,
        budget
      );
      const text = await fetchText(url, settings, textTimeoutMs);
      return { payload: normalizeCommentsPayload(text), rateLimited: false };
    } catch (err) {
      const msg = String(err?.message || err);
      logWarn("danmaku comment url failed", {
        episodeId: epKey,
        url,
        error: msg
      });
      if (/\bhttp 429\b/i.test(msg) || Number(err?.status) === 429) {
        sawRateLimit = true;
        if (base) rateLimitedBases.add(base);
      } else if (/\bhttp 404\b/i.test(msg) || Number(err?.status) === 404) {
        if (base) notFoundBases.add(base);
      }
    }
  }
  return { payload: null, rateLimited: sawRateLimit };
}
function clearRawCommentCacheForEpisode(episode) {
  const epKey = resolveEpisodeCacheId(episode);
  if (!epKey) return;
  const rawKey = buildRawCommentCacheKey(epKey);
  deleteKvKey(rawKey);
  deleteCacheKey(rawKey);
}
function clearCachesForBinding(oldRecord, targetHint) {
  if (targetHint) {
    deleteCacheKey(buildSearchCacheKey(targetHint));
  }
  if (!oldRecord || typeof oldRecord !== "object") return;
  if (oldRecord.kind === "episode" && oldRecord.episode) {
    clearRawCommentCacheForEpisode(oldRecord.episode);
  } else if (oldRecord.kind === "candidate" && Array.isArray(oldRecord.candidate?.episodes)) {
    for (const ep of oldRecord.candidate.episodes.slice(0, 200)) {
      clearRawCommentCacheForEpisode(ep);
    }
  }
}
async function searchAllV2Candidates(settings, target, opts = {}) {
  const primaryBase = resolveApiBase(settings.serviceUrl);
  const fallbackBase = isHttpUrl(settings.fallbackServiceUrl) ? resolveApiBase(settings.fallbackServiceUrl) : "";
  const hasFallback = Boolean(fallbackBase && fallbackBase !== primaryBase);
  const primary = await searchSingleV2Endpoint(settings.serviceUrl, settings, target, {
    hasFallback,
    keywordsOverride: opts.keywordsOverride,
    skipMatchFallback: opts.skipMatchFallback
  });
  let candidates = [...primary.candidates];
  let hadUpstreamError = primary.hadUpstreamError;
  if (hasFallback && (!candidates.length || opts.includeFallback)) {
    const fb = await searchSingleV2Endpoint(settings.fallbackServiceUrl, settings, target, {
      hasFallback: false,
      keywordsOverride: opts.keywordsOverride,
      skipMatchFallback: opts.skipMatchFallback
    });
    const seen = new Set(candidates.map((c) => `${c.serviceBase}|${c.platform}|${c.animeId}`));
    for (const item of fb.candidates) {
      const sig = `${item.serviceBase}|${item.platform}|${item.animeId}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        candidates.push(item);
      }
    }
    hadUpstreamError = hadUpstreamError && fb.hadUpstreamError;
  }
  return { candidates, hadUpstreamError };
}
function matchSamePlatformCandidate(candidates, prevCandidate, target) {
  const prevPlatform = String(prevCandidate?.platform || "").trim().toLowerCase();
  const samePlatform = prevPlatform ? candidates.filter((c) => String(c.platform || "").trim().toLowerCase() === prevPlatform) : candidates;
  if (!samePlatform.length) return null;
  const prevId = String(prevCandidate?.animeId || "");
  const exactId = prevId ? samePlatform.find((c) => String(c.animeId || "") === prevId) : null;
  if (exactId) return exactId;
  const prevNormClean = normalizeTitle(prevCandidate?.cleanTitle || prevCandidate?.rawTitle || "");
  const prevNormBase = normalizeTitle(prevCandidate?.baseTitle || "");
  const exactTitle = samePlatform.find((c) => {
    const nc = normalizeTitle(c.cleanTitle || c.rawTitle || "");
    const nb = normalizeTitle(c.baseTitle || "");
    const seasonOk = !(Number(prevCandidate?.seasonNumber) > 0 && Number(c.seasonNumber) > 0) || Number(prevCandidate.seasonNumber) === Number(c.seasonNumber);
    return seasonOk && (prevNormClean && nc === prevNormClean || prevNormBase && nb === prevNormBase);
  });
  if (exactTitle) return exactTitle;
  const ranked = rankAnimeCandidates(samePlatform, target, { preferredPlatform: prevPlatform || "auto" });
  return ranked[0] || null;
}
async function refreshManualBoundCandidate(manual, settings, target) {
  const prevCandidate = manual.binding.candidate;
  const keyword = String(prevCandidate?.cleanTitle || prevCandidate?.baseTitle || target.title || "").trim();
  if (!keyword || remainingBudgetMs() < 6e3) return null;
  const { candidates } = await searchAllV2Candidates(settings, target, {
    keywordsOverride: [keyword],
    skipMatchFallback: true
  });
  const matched = matchSamePlatformCandidate(candidates, prevCandidate, target);
  if (!matched) return null;
  const refreshedCandidate = sanitizeCandidateForStorage(matched, resolveApiBase(settings.serviceUrl));
  if (!refreshedCandidate) return null;
  const updatedRecord = {
    ...manual.binding,
    candidate: refreshedCandidate,
    updatedAt: Date.now()
  };
  try {
    setKvJson(manual.key, updatedRecord);
  } catch {
  }
  return refreshedCandidate;
}
async function serveManualBinding(manual, settings, target, startedAt) {
  const { binding } = manual;
  if (binding.kind === "disabled") {
    logInfo("danmaku disabled by manual binding", {
      mediaId: target.mediaId,
      scopeType: manual.scopeType,
      title: target.title
    });
    return jsonResponse(EMPTY_RESPONSE_BODY);
  }
  if (binding.kind === "episode") {
    const episode2 = sanitizeEpisodeForStorage(binding.episode);
    if (!episode2) return jsonResponse(EMPTY_RESPONSE_BODY);
    const epCandidate = {
      animeId: String(binding.animeId || ""),
      cleanTitle: String(binding.animeTitle || target.title || ""),
      rawTitle: String(binding.animeTitle || target.title || ""),
      platform: String(binding.platform || "other"),
      serviceBase: isHttpUrl(binding.serviceBase) ? binding.serviceBase : resolveApiBase(settings.serviceUrl),
      episodes: [episode2]
    };
    const { payload: payload2, rateLimited: rateLimited2 } = await fetchEpisodeComments(epCandidate, episode2, settings);
    if (!payload2) {
      if (rateLimited2) return errorResponse(429, "danmaku upstream rate limited");
      return errorResponse(504, "danmaku comment fetch failed");
    }
    if (payload2.kind === "cacheFile") {
      logInfo("danmaku served manual episode cacheFile", {
        mediaId: target.mediaId,
        animeTitle: epCandidate.cleanTitle,
        platform: epCandidate.platform,
        episodeId: episode2.episodeId || "",
        sizeBytes: payload2._size || 0,
        cached: Boolean(payload2._cached),
        elapsedMs: Date.now() - startedAt
      });
      return { kind: "cacheFile", key: payload2.key, contentType: payload2.contentType };
    }
    logInfo("danmaku served manual episode", {
      mediaId: target.mediaId,
      animeTitle: epCandidate.cleanTitle,
      platform: epCandidate.platform,
      episodeId: episode2.episodeId || "",
      count: payload2.count ?? 0,
      elapsedMs: Date.now() - startedAt
    });
    return jsonResponse(payload2);
  }
  let candidate = binding.candidate;
  if (!candidate || !Array.isArray(candidate.episodes) || !candidate.episodes.length) {
    return jsonResponse(EMPTY_RESPONSE_BODY);
  }
  const episodeOffset = Number(binding.episodeOffset) || 0;
  const effectiveTarget = episodeOffset ? { ...target, episodeOffset } : target;
  let episode = pickEpisode(candidate, effectiveTarget);
  let refreshedOnce = false;
  if (!episode && remainingBudgetMs() >= 6e3) {
    refreshedOnce = true;
    const refreshed = await refreshManualBoundCandidate(manual, settings, effectiveTarget);
    if (refreshed) {
      candidate = refreshed;
      episode = pickEpisode(candidate, effectiveTarget);
    }
  }
  if (!episode) {
    logWarn("danmaku manual binding episode not found", {
      mediaId: target.mediaId,
      title: target.title,
      animeTitle: candidate.cleanTitle || candidate.rawTitle || "",
      platform: candidate.platform || "",
      episodeNumber: target.episodeNumber,
      episodeOffset
    });
    return jsonResponse(EMPTY_RESPONSE_BODY, { cacheTtlSec: EMPTY_MATCH_CACHE_TTL_SEC });
  }
  let { payload, rateLimited } = await fetchEpisodeComments(candidate, episode, settings);
  if (!payload && !rateLimited && !refreshedOnce && remainingBudgetMs() >= 6e3) {
    logInfo("danmaku manual binding episode stale, refreshing same platform", {
      mediaId: target.mediaId,
      animeTitle: candidate.cleanTitle || candidate.rawTitle || "",
      platform: candidate.platform || "",
      staleEpisodeId: episode.episodeId || ""
    });
    const refreshed = await refreshManualBoundCandidate(manual, settings, effectiveTarget);
    if (refreshed) {
      candidate = refreshed;
      const refreshedEpisode = pickEpisode(candidate, effectiveTarget);
      if (refreshedEpisode) {
        episode = refreshedEpisode;
        const retried = await fetchEpisodeComments(candidate, episode, settings);
        payload = retried.payload;
        rateLimited = retried.rateLimited;
      }
    }
  }
  if (!payload) {
    logWarn("danmaku manual binding comment fetch empty", {
      mediaId: target.mediaId,
      title: target.title,
      animeTitle: candidate.cleanTitle || candidate.rawTitle || "",
      platform: candidate.platform || "",
      episodeId: episode.episodeId || "",
      rateLimited,
      elapsedMs: Date.now() - startedAt
    });
    if (rateLimited) return errorResponse(429, "danmaku upstream rate limited");
    return errorResponse(504, "danmaku comment fetch failed");
  }
  if (payload.kind === "cacheFile") {
    logInfo("danmaku served manual cacheFile", {
      mediaId: target.mediaId,
      title: target.title,
      animeTitle: candidate.cleanTitle || candidate.rawTitle || "",
      platform: candidate.platform || "",
      episodeId: episode.episodeId || "",
      sizeBytes: payload._size || 0,
      cached: Boolean(payload._cached),
      elapsedMs: Date.now() - startedAt
    });
    return { kind: "cacheFile", key: payload.key, contentType: payload.contentType };
  }
  logInfo("danmaku served manual", {
    mediaId: target.mediaId,
    title: target.title,
    animeTitle: candidate.cleanTitle || candidate.rawTitle || "",
    platform: candidate.platform || "",
    episodeId: episode.episodeId || "",
    count: payload.count ?? 0,
    elapsedMs: Date.now() - startedAt
  });
  return jsonResponse(payload);
}
function listAllChildren(parentMediaId) {
  if (typeof host?.ext?.media?.children !== "function" || !(parentMediaId > 0)) return [];
  const items = [];
  let afterId = 0;
  for (let page = 0; page < 20; page++) {
    const res = host.ext.media.children(parentMediaId, { afterId, limit: 100 });
    const batch = Array.isArray(res?.items) ? res.items : [];
    items.push(...batch);
    if (!res?.hasMore || !res?.nextCursor || batch.length === 0) break;
    afterId = Number(res.nextCursor);
  }
  return items;
}
function buildProbeUrls(candidate, episode, settings) {
  const urls = [];
  const primaryBase = candidate?.serviceBase || resolveApiBase(settings.serviceUrl);
  const fallbackBase = resolveApiBase(settings.fallbackServiceUrl);
  if (episode?.directUrl) urls.push(episode.directUrl);
  if (episode?.episodeId && primaryBase) {
    urls.push(`${primaryBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`);
  }
  if (episode?.url && primaryBase) {
    urls.push(`${primaryBase}/extcomment?url=${encodeURIComponent(episode.url)}`);
  }
  if (fallbackBase && fallbackBase !== primaryBase) {
    if (episode?.episodeId) {
      urls.push(`${fallbackBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`);
    }
    if (episode?.url) {
      urls.push(`${fallbackBase}/extcomment?url=${encodeURIComponent(episode.url)}`);
    }
  }
  return urls;
}
var actions = {
  async listBindings() {
    const settings = getEffectiveSettings();
    const entries = listAllManualBindings();
    const byMediaId = {};
    const bySeriesId = {};
    const items = [];
    for (const entry of entries) {
      const summary = summarizeBinding(entry.value);
      if (!summary) continue;
      items.push(summary);
      if (summary.scopeType === "movie" && summary.mediaId > 0) {
        byMediaId[String(summary.mediaId)] = summary;
      } else if (summary.scopeType === "season" && summary.seriesId > 0) {
        const sKey = String(summary.seriesId);
        if (!bySeriesId[sKey]) bySeriesId[sKey] = { seasons: {}, episodeOverrides: 0 };
        bySeriesId[sKey].seasons[String(summary.seasonNumber)] = summary;
      } else if (summary.scopeType === "episode" && summary.episodeMediaId > 0) {
        byMediaId[String(summary.episodeMediaId)] = summary;
        if (summary.seriesId > 0) {
          const sKey = String(summary.seriesId);
          if (!bySeriesId[sKey]) bySeriesId[sKey] = { seasons: {}, episodeOverrides: 0 };
          bySeriesId[sKey].episodeOverrides += 1;
        }
      }
    }
    return {
      items,
      byMediaId,
      bySeriesId,
      total: items.length,
      serviceUrl: settings.serviceUrl,
      apiMode: detectEffectiveApiMode(settings)
    };
  },
  async getMediaBindingDetail(payload = {}) {
    const mediaId = Number(payload?.mediaId);
    if (!Number.isInteger(mediaId) || mediaId <= 0) {
      throw new Error("invalid mediaId");
    }
    const item = host.ext.media.get(mediaId);
    if (!item) {
      throw new Error("media not found");
    }
    const settings = getEffectiveSettings();
    const itemType = String(item.itemType || "Movie");
    const result = {
      media: {
        id: Number(item.id) || mediaId,
        itemType,
        title: String(item.title || ""),
        originalTitle: String(item.originalTitle || ""),
        year: extractYear(item),
        poster: String(item.poster || "")
      },
      apiMode: detectEffectiveApiMode(settings),
      serviceUrl: settings.serviceUrl,
      movieBinding: null,
      seasons: []
    };
    if (itemType === "Series") {
      const children = listAllChildren(mediaId);
      const seasonNodes = children.filter((c) => String(c?.itemType) === "Season").sort((a, b) => (Number(a.seasonNumber) || 0) - (Number(b.seasonNumber) || 0));
      if (seasonNodes.length) {
        for (const season of seasonNodes) {
          const seasonNumber = Number(season.seasonNumber) || 0;
          if (seasonNumber <= 0) continue;
          const eps = listAllChildren(Number(season.id)).filter((e) => String(e?.itemType) === "Episode").sort((a, b) => (Number(a.episodeNumber) || 0) - (Number(b.episodeNumber) || 0));
          const sBind = getKvJson(seasonBindingKey(mediaId, seasonNumber));
          const episodeList = eps.map((ep) => {
            const epId = Number(ep.id);
            const epBind = getKvJson(episodeBindingKey(epId));
            return {
              id: epId,
              title: String(ep.title || ""),
              seasonNumber,
              episodeNumber: Number(ep.episodeNumber) || 0,
              binding: summarizeBinding(epBind)
            };
          });
          result.seasons.push({
            id: Number(season.id),
            seasonNumber,
            title: String(season.title || ""),
            episodeCount: episodeList.length || Number(season.episodeCount) || 0,
            binding: summarizeBinding(sBind),
            boundCandidate: sBind?.kind === "candidate" ? sBind.candidate : null,
            episodes: episodeList
          });
        }
      } else {
        const directEps = children.filter((c) => String(c?.itemType) === "Episode").sort((a, b) => (Number(a.episodeNumber) || 0) - (Number(b.episodeNumber) || 0));
        const grouped = /* @__PURE__ */ new Map();
        for (const ep of directEps) {
          const sn = Number(ep.seasonNumber) || 1;
          if (!grouped.has(sn)) grouped.set(sn, []);
          grouped.get(sn).push(ep);
        }
        const sortedSeasons = [...grouped.keys()].sort((a, b) => a - b);
        if (!sortedSeasons.length) sortedSeasons.push(1);
        for (const seasonNumber of sortedSeasons) {
          const sBind = getKvJson(seasonBindingKey(mediaId, seasonNumber));
          const eps = (grouped.get(seasonNumber) || []).map((ep) => {
            const epId = Number(ep.id);
            const epBind = getKvJson(episodeBindingKey(epId));
            return {
              id: epId,
              title: String(ep.title || ""),
              seasonNumber,
              episodeNumber: Number(ep.episodeNumber) || 0,
              binding: summarizeBinding(epBind)
            };
          });
          result.seasons.push({
            id: 0,
            seasonNumber,
            title: "",
            episodeCount: eps.length,
            binding: summarizeBinding(sBind),
            boundCandidate: sBind?.kind === "candidate" ? sBind.candidate : null,
            episodes: eps
          });
        }
      }
    } else {
      const mBind = getKvJson(movieBindingKey(mediaId));
      result.movieBinding = summarizeBinding(mBind);
      result.boundCandidate = mBind?.kind === "candidate" ? mBind.candidate : null;
    }
    return result;
  },
  async searchCandidates(payload = {}) {
    const settings = getEffectiveSettings();
    const mode = detectEffectiveApiMode(settings);
    const mediaId = Number(payload?.mediaId) || 0;
    const seasonNumber = Number(payload?.seasonNumber) || 0;
    const episodeCount = Number(payload?.episodeCount) || 0;
    const customKeyword = String(payload?.keyword || "").trim();
    let target = {
      mediaId,
      seriesId: 0,
      itemType: seasonNumber > 0 ? "Episode" : "Movie",
      title: customKeyword,
      originalTitle: "",
      year: 0,
      seasonNumber,
      episodeNumber: seasonNumber > 0 ? 1 : 0,
      episodeCount,
      tmdbId: "",
      fileName: "",
      durationSeconds: 0
    };
    if (mediaId > 0) {
      const item = host.ext.media.get(mediaId);
      if (item) {
        if (String(item.itemType) === "Series") {
          target = {
            mediaId,
            seriesId: mediaId,
            itemType: "Episode",
            title: String(item.title || "").trim(),
            originalTitle: String(item.originalTitle || "").trim(),
            year: extractYear(item),
            seasonNumber: seasonNumber > 0 ? seasonNumber : 1,
            episodeNumber: 1,
            episodeCount,
            tmdbId: String(item.tmdbId || ""),
            fileName: "",
            durationSeconds: 0
          };
        } else {
          const resolved = await resolveTarget(mediaId);
          if (resolved) target = resolved;
        }
      }
    }
    const usedKeyword = customKeyword || target.title || cleanFileNameTitle(target.fileName);
    if (mode !== "dandan_v2") {
      return {
        keyword: usedKeyword,
        candidates: [],
        platforms: [],
        apiMode: mode,
        serviceUrl: settings.serviceUrl,
        upstreamFailed: false
      };
    }
    if (!usedKeyword) {
      return {
        keyword: "",
        candidates: [],
        platforms: [],
        apiMode: mode,
        serviceUrl: settings.serviceUrl,
        upstreamFailed: false
      };
    }
    const { candidates: rawCandidates, hadUpstreamError } = await searchAllV2Candidates(settings, target, {
      keywordsOverride: customKeyword ? [customKeyword] : void 0,
      skipMatchFallback: Boolean(customKeyword),
      includeFallback: true
    });
    const rankTarget = customKeyword ? { ...target, title: customKeyword, altTitles: target.title && target.title !== customKeyword ? [target.title] : [] } : target;
    const ranked = rankAnimeCandidates(rawCandidates, rankTarget, {
      preferredPlatform: settings?.preferredPlatform
    });
    const platformMap = /* @__PURE__ */ new Map();
    for (const cand of ranked) {
      const pid = cand.platform || "other";
      if (!platformMap.has(pid)) {
        platformMap.set(pid, {
          id: pid,
          label: cand.platformLabel || formatPlatformLabel(pid, "zh"),
          count: 0
        });
      }
      platformMap.get(pid).count += 1;
    }
    return {
      keyword: usedKeyword,
      candidates: ranked.slice(0, 60).map((c) => ({
        animeId: c.animeId,
        rawTitle: c.rawTitle,
        cleanTitle: c.cleanTitle,
        baseTitle: c.baseTitle,
        platform: c.platform,
        platformLabel: c.platformLabel || formatPlatformLabel(c.platform, "zh"),
        category: c.category,
        year: c.year,
        seasonNumber: c.seasonNumber,
        episodeCount: c.episodeCount,
        score: c.score,
        serviceBase: c.serviceBase,
        episodes: c.episodes
      })),
      platforms: [...platformMap.values()],
      apiMode: mode,
      serviceUrl: settings.serviceUrl,
      upstreamFailed: hadUpstreamError
    };
  },
  async bindSource(payload = {}) {
    const scopeType = String(payload?.scopeType || "").trim();
    if (!["movie", "season", "episode"].includes(scopeType)) {
      throw new Error("invalid scopeType");
    }
    const mediaId = Number(payload?.mediaId) || 0;
    const seriesId = Number(payload?.seriesId) || 0;
    const seasonNumber = Number(payload?.seasonNumber) || 0;
    const episodeMediaId = Number(payload?.episodeMediaId) || 0;
    const disable = Boolean(payload?.disable);
    const rawOffset = Number(payload?.episodeOffset) || 0;
    const episodeOffset = Math.max(-1e3, Math.min(1e3, Math.trunc(rawOffset)));
    let key = "";
    let targetHint = null;
    if (scopeType === "movie") {
      if (!(mediaId > 0)) throw new Error("invalid mediaId");
      key = movieBindingKey(mediaId);
      targetHint = await resolveTarget(mediaId);
    } else if (scopeType === "season") {
      if (!(seriesId > 0) || !(seasonNumber > 0)) throw new Error("invalid seriesId or seasonNumber");
      key = seasonBindingKey(seriesId, seasonNumber);
      const series = host.ext.media.get(seriesId);
      if (series) {
        targetHint = {
          mediaId: seriesId,
          seriesId,
          itemType: "Episode",
          title: String(series.title || "").trim(),
          originalTitle: String(series.originalTitle || "").trim(),
          tmdbId: String(series.tmdbId || ""),
          year: extractYear(series),
          seasonNumber
        };
      }
    } else {
      if (!(episodeMediaId > 0)) throw new Error("invalid episodeMediaId");
      key = episodeBindingKey(episodeMediaId);
      targetHint = await resolveTarget(episodeMediaId);
    }
    const oldRecord = getKvJson(key);
    const settings = getEffectiveSettings();
    let record = null;
    if (disable) {
      record = {
        version: 1,
        kind: "disabled",
        scopeType,
        mediaId: scopeType === "movie" ? mediaId : seriesId || mediaId,
        seriesId,
        seasonNumber,
        episodeMediaId,
        episodeOffset: 0,
        updatedAt: Date.now()
      };
    } else if (scopeType === "episode") {
      const ep = sanitizeEpisodeForStorage(payload?.episode);
      if (!ep) throw new Error("invalid episode");
      const platform = String(payload?.platform || payload?.candidate?.platform || "other").trim().toLowerCase() || "other";
      record = {
        version: 1,
        kind: "episode",
        scopeType,
        mediaId: seriesId || episodeMediaId,
        seriesId,
        seasonNumber,
        episodeMediaId,
        animeId: String(payload?.animeId || payload?.candidate?.animeId || ""),
        animeTitle: String(payload?.animeTitle || payload?.candidate?.cleanTitle || payload?.candidate?.rawTitle || ""),
        platform,
        platformLabel: String(payload?.platformLabel || payload?.candidate?.platformLabel || formatPlatformLabel(platform, "zh")),
        serviceBase: isHttpUrl(payload?.serviceBase || payload?.candidate?.serviceBase) ? String(payload?.serviceBase || payload?.candidate?.serviceBase).trim() : resolveApiBase(settings.serviceUrl),
        episode: ep,
        updatedAt: Date.now()
      };
    } else {
      const candidate = sanitizeCandidateForStorage(payload?.candidate, resolveApiBase(settings.serviceUrl));
      if (!candidate) throw new Error("invalid candidate");
      record = {
        version: 1,
        kind: "candidate",
        scopeType,
        mediaId: scopeType === "movie" ? mediaId : seriesId,
        seriesId,
        seasonNumber,
        episodeMediaId: 0,
        episodeOffset: scopeType === "season" ? episodeOffset : 0,
        serviceUrl: settings.serviceUrl,
        candidate,
        updatedAt: Date.now()
      };
    }
    setKvJson(key, record);
    clearCachesForBinding(oldRecord, targetHint);
    return {
      ok: true,
      key,
      binding: summarizeBinding(record)
    };
  },
  async clearBinding(payload = {}) {
    const scopeType = String(payload?.scopeType || "").trim();
    if (!["movie", "season", "episode"].includes(scopeType)) {
      throw new Error("invalid scopeType");
    }
    const mediaId = Number(payload?.mediaId) || 0;
    const seriesId = Number(payload?.seriesId) || 0;
    const seasonNumber = Number(payload?.seasonNumber) || 0;
    const episodeMediaId = Number(payload?.episodeMediaId) || 0;
    let key = "";
    let targetHint = null;
    if (scopeType === "movie") {
      if (!(mediaId > 0)) throw new Error("invalid mediaId");
      key = movieBindingKey(mediaId);
      targetHint = await resolveTarget(mediaId);
    } else if (scopeType === "season") {
      if (!(seriesId > 0) || !(seasonNumber > 0)) throw new Error("invalid seriesId or seasonNumber");
      key = seasonBindingKey(seriesId, seasonNumber);
      const series = host.ext.media.get(seriesId);
      if (series) {
        targetHint = {
          mediaId: seriesId,
          seriesId,
          itemType: "Episode",
          title: String(series.title || "").trim(),
          originalTitle: String(series.originalTitle || "").trim(),
          tmdbId: String(series.tmdbId || ""),
          year: extractYear(series),
          seasonNumber
        };
      }
    } else {
      if (!(episodeMediaId > 0)) throw new Error("invalid episodeMediaId");
      key = episodeBindingKey(episodeMediaId);
      targetHint = await resolveTarget(episodeMediaId);
    }
    const oldRecord = getKvJson(key);
    deleteKvKey(key);
    clearCachesForBinding(oldRecord, targetHint);
    return { ok: true, key };
  },
  async probeSource(payload = {}) {
    const settings = getEffectiveSettings();
    const startedAt = Date.now();
    const candidate = payload?.candidate;
    let episode = sanitizeEpisodeForStorage(payload?.episode);
    if (!episode && candidate) {
      const targetType = String(payload?.targetType || "Movie");
      const episodeNumber = Number(payload?.episodeNumber) || (targetType === "Movie" ? 0 : 1);
      const episodeOffset = Number(payload?.episodeOffset) || 0;
      episode = pickEpisode(candidate, {
        itemType: targetType,
        episodeNumber,
        episodeOffset
      }) || (Array.isArray(candidate.episodes) ? sanitizeEpisodeForStorage(candidate.episodes[0]) : null);
    }
    if (!episode) {
      return {
        ok: false,
        count: 0,
        samples: [],
        elapsedMs: Date.now() - startedAt,
        error: "no_episode"
      };
    }
    const urls = buildProbeUrls(candidate, episode, settings);
    let lastError = "";
    let rateLimited = false;
    for (const url of urls) {
      const budget = remainingBudgetMs(2e3);
      if (budget < 2500) break;
      try {
        const text = await fetchText(url, settings, Math.min(PROBE_TIMEOUT_MS, budget));
        const normalized = normalizeCommentsPayload(text);
        const samples = [];
        const seen = /* @__PURE__ */ new Set();
        for (const c of normalized.comments || []) {
          const msg = String(c?.m || "").trim();
          if (!msg || seen.has(msg)) continue;
          seen.add(msg);
          samples.push(msg.length > 48 ? `${msg.slice(0, 48)}…` : msg);
          if (samples.length >= 3) break;
        }
        return {
          ok: true,
          count: normalized.count ?? 0,
          samples,
          episodeTitle: episode.title || "",
          episodeNumber: episode.episodeNumber || 0,
          elapsedMs: Date.now() - startedAt
        };
      } catch (err) {
        const msg = String(err?.message || err);
        lastError = msg;
        if (/too large|exceed|max.*bytes|limit|8\s*mib|8388608/i.test(msg)) {
          return {
            ok: true,
            oversized: true,
            count: null,
            samples: [],
            episodeTitle: episode.title || "",
            episodeNumber: episode.episodeNumber || 0,
            elapsedMs: Date.now() - startedAt
          };
        }
        if (/\bhttp 429\b/i.test(msg) || Number(err?.status) === 429) {
          rateLimited = true;
          break;
        }
      }
    }
    return {
      ok: false,
      rateLimited,
      count: 0,
      samples: [],
      episodeTitle: episode.title || "",
      episodeNumber: episode.episodeNumber || 0,
      elapsedMs: Date.now() - startedAt,
      error: lastError || "fetch_failed"
    };
  }
};
var backend_default = {
  actions,
  serve: {
    async comments(req) {
      const mediaId = Number(req?.query?.mediaId);
      if (!Number.isInteger(mediaId) || mediaId <= 0) {
        return jsonResponse(EMPTY_RESPONSE_BODY);
      }
      const settings = getEffectiveSettings();
      const startedAt = Date.now();
      const target = await resolveTarget(mediaId);
      if (!target || !target.title && !target.fileName) {
        logWarn("danmaku target unresolved", { mediaId });
        return jsonResponse(EMPTY_RESPONSE_BODY);
      }
      const manual = resolveManualBindingForTarget(target);
      if (manual) {
        try {
          return await serveManualBinding(manual, settings, target, startedAt);
        } catch (err) {
          logWarn("danmaku manual fetch failed", {
            mediaId,
            title: target.title,
            scopeType: manual.scopeType,
            error: String(err?.message || err),
            elapsedMs: Date.now() - startedAt
          });
          return errorResponse(504, err?.message || "danmaku fetch failed");
        }
      }
      const mode = detectEffectiveApiMode(settings);
      try {
        if (mode !== "dandan_v2") {
          const direct = await fetchDirectProtocolComments(mode, settings, target);
          logInfo("danmaku served direct", {
            mediaId,
            mode,
            title: target.title,
            count: direct?.count ?? 0,
            elapsedMs: Date.now() - startedAt
          });
          return jsonResponse(direct || EMPTY_RESPONSE_BODY);
        }
        let { candidate, cacheKey, fromCache, upstreamFailed } = await resolveV2Candidate(settings, target);
        if (!candidate) {
          if (upstreamFailed) {
            return errorResponse(504, "danmaku upstream timeout or error");
          }
          return jsonResponse(EMPTY_RESPONSE_BODY, { cacheTtlSec: EMPTY_MATCH_CACHE_TTL_SEC });
        }
        let animeTitle = candidate.cleanTitle || candidate.rawTitle || "";
        let episode = pickEpisode(candidate, target);
        if (!episode && fromCache && cacheKey) {
          deleteCacheKey(cacheKey);
          const refreshed = await resolveV2Candidate(settings, target, { skipCache: true });
          candidate = refreshed.candidate;
          cacheKey = refreshed.cacheKey;
          fromCache = false;
          upstreamFailed = refreshed.upstreamFailed;
          if (!candidate) {
            if (upstreamFailed) {
              return errorResponse(504, "danmaku upstream timeout or error");
            }
            return jsonResponse(EMPTY_RESPONSE_BODY, { cacheTtlSec: EMPTY_MATCH_CACHE_TTL_SEC });
          }
          animeTitle = candidate.cleanTitle || candidate.rawTitle || "";
          episode = pickEpisode(candidate, target);
        }
        if (!episode) {
          logWarn("danmaku episode not found", {
            mediaId,
            title: target.title,
            animeTitle,
            episodeNumber: target.episodeNumber,
            availableEpisodes: Array.isArray(candidate.episodes) ? candidate.episodes.length : 0
          });
          return jsonResponse(EMPTY_RESPONSE_BODY, { cacheTtlSec: EMPTY_MATCH_CACHE_TTL_SEC });
        }
        let { payload, rateLimited } = await fetchEpisodeComments(candidate, episode, settings);
        if (!payload && !rateLimited && fromCache && cacheKey && remainingBudgetMs() >= 6e3) {
          logInfo("danmaku cached candidate failed, refreshing search", {
            mediaId,
            title: target.title,
            staleEpisodeId: episode.episodeId || ""
          });
          deleteCacheKey(cacheKey);
          const refreshed = await resolveV2Candidate(settings, target, { skipCache: true });
          if (refreshed.candidate) {
            candidate = refreshed.candidate;
            animeTitle = candidate.cleanTitle || candidate.rawTitle || "";
            const refreshedEpisode = pickEpisode(candidate, target);
            if (refreshedEpisode) {
              episode = refreshedEpisode;
              const retried = await fetchEpisodeComments(candidate, episode, settings);
              payload = retried.payload;
              rateLimited = retried.rateLimited;
            }
          } else if (!refreshed.upstreamFailed) {
            return jsonResponse(EMPTY_RESPONSE_BODY, { cacheTtlSec: EMPTY_MATCH_CACHE_TTL_SEC });
          }
        }
        if (!payload) {
          logWarn("danmaku comment fetch empty", {
            mediaId,
            title: target.title,
            animeTitle,
            episodeId: episode.episodeId || "",
            rateLimited,
            elapsedMs: Date.now() - startedAt
          });
          if (rateLimited) {
            return errorResponse(429, "danmaku upstream rate limited");
          }
          return errorResponse(504, "danmaku comment fetch failed");
        }
        if (payload.kind === "cacheFile") {
          logInfo("danmaku served cacheFile", {
            mediaId,
            title: target.title,
            animeTitle,
            episodeId: episode.episodeId || "",
            sizeBytes: payload._size || 0,
            cached: Boolean(payload._cached),
            elapsedMs: Date.now() - startedAt
          });
          return {
            kind: "cacheFile",
            key: payload.key,
            contentType: payload.contentType
          };
        }
        logInfo("danmaku served", {
          mediaId,
          title: target.title,
          animeTitle,
          episodeId: episode.episodeId || "",
          count: payload.count ?? 0,
          elapsedMs: Date.now() - startedAt
        });
        return jsonResponse(payload);
      } catch (err) {
        logWarn("danmaku fetch failed", {
          mediaId,
          title: target.title,
          error: String(err?.message || err),
          elapsedMs: Date.now() - startedAt
        });
        return errorResponse(504, err?.message || "danmaku fetch failed");
      }
    }
  }
};
