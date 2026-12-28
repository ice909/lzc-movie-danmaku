const TITLE_PUNCT_RE = /[\s·・:：\-—_~～!！?？,，.。()（）【】[\]《》<>'"“”‘’/\\]+/g
const EXTRA_RE = /(?:预告|花絮|彩蛋|特辑|先导|片花|番外|幕后(?:花絮|特辑|制作|纪实|纪录|揭秘)|^幕后(?:$|[\s:：-])|\b(?:SP|OVA|OAD|PV|CM|NCOP|NCED|Trailer|Teaser|Preview)\b)/i
const SPINOFF_RE = /(?:预告|花絮|彩蛋|特辑|幕后(?:花絮|特辑|制作|纪实|纪录|揭秘)|先导|片花|精编版|速看|解说|合集|\breaction\b)/i
const CN_NUMS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
const CJK_RE = /[\u3400-\u9fff]/

const PLATFORM_RULES = [
  { id: "bilibili", rank: 14, re: /(?:bilibili|b站|哔哩哔哩|b23\.tv)/i },
  { id: "tencent", rank: 13, re: /(?:tencent|qq\.com|v\.qq|腾讯)/i },
  { id: "iqiyi", rank: 12, re: /(?:iqiyi|iq\.com|爱奇艺)/i },
  { id: "youku", rank: 11, re: /(?:youku|优酷)/i },
  { id: "mgtv", rank: 10, re: /(?:mgtv|芒果)/i },
]

export const PLATFORM_LABELS = {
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
  other: { zh: "其他源", en: "Other" },
}

export function formatPlatformLabel(platformId, lang = "zh") {
  const id = String(platformId || "").trim().toLowerCase() || "other"
  const entry = PLATFORM_LABELS[id]
  if (entry) return lang === "en" ? entry.en : entry.zh
  return id
}

export function hasCjk(value) {
  return CJK_RE.test(String(value || ""))
}

export function isHttpUrl(raw) {
  return /^https?:\/\/[^\s]+$/i.test(String(raw || "").trim())
}

export function normalizeTitle(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(TITLE_PUNCT_RE, "")
}

export function resolveApiBase(serviceUrl) {
  const trimmed = String(serviceUrl || "").trim().replace(/\/+$/, "")
  if (!isHttpUrl(trimmed)) return ""
  if (/\/api\/v2$/i.test(trimmed)) return trimmed
  return `${trimmed}/api/v2`
}

export function detectEffectiveApiMode(settings = {}) {
  const mode = String(settings.apiMode || "auto").trim()
  if (mode && mode !== "auto") return mode
  const raw = String(settings.serviceUrl || "").trim()
  if (!raw) return "dandan_v2"
  if (/\{(?:title|originalTitle|year|season|episode|tmdbId|mediaId|fileName)\}/.test(raw)) {
    return "template"
  }
  if (/[?&]ac=dm(?:&|$)/i.test(raw) || /\/dmku\b/i.test(raw)) return "dmku"
  if (/\/v3\/?(?:\?|$)/i.test(raw) || /dplayer/i.test(raw)) return "dplayer"
  return "dandan_v2"
}

export function appendQueryParam(rawUrl, key, value) {
  const base = String(rawUrl || "").trim()
  if (!base) return ""
  const sep = base.includes("?") ? "&" : "?"
  return `${base}${sep}${encodeURIComponent(key)}=${encodeURIComponent(String(value ?? ""))}`
}

export function interpolateTemplateUrl(template, ctx = {}) {
  const vars = {
    title: ctx.title || "",
    originalTitle: ctx.originalTitle || ctx.title || "",
    year: ctx.year ? String(ctx.year) : "",
    season: ctx.seasonNumber ? String(ctx.seasonNumber) : "",
    episode: ctx.episodeNumber ? String(ctx.episodeNumber) : "",
    tmdbId: ctx.tmdbId || "",
    mediaId: ctx.mediaId ? String(ctx.mediaId) : "",
    fileName: ctx.fileName || "",
  }
  return String(template || "").replace(
    /\{(title|originalTitle|year|season|episode|tmdbId|mediaId|fileName)\}/g,
    (_, key) => encodeURIComponent(vars[key] ?? "")
  )
}

export function buildAuthHeaders(settings = {}) {
  const headers = { Accept: "application/json, text/xml, text/plain, */*" }
  const token = String(settings.apiToken || "").trim()
  if (token) {
    headers.Authorization = `Bearer ${token}`
    headers["X-Api-Key"] = token
  }
  return headers
}

export function fileBaseName(pathStr) {
  const s = String(pathStr || "").trim()
  if (!s) return ""
  const idx = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"))
  return idx >= 0 ? s.slice(idx + 1) : s
}

const VIDEO_EXT_RE = /\.(mkv|mp4|avi|rmvb|rm|wmv|mov|flv|ts|m2ts|webm|iso|mpg|mpeg)$/i
const FILE_NOISE_RE = new RegExp(
  [
    "^(?:\\d{3,4}[pi]|[248]k|uhd|hdr\\d*|bd|bdrip|bluray|blu-ray|remux|web|web-dl|webdl|webrip|hdtv|dvd|dvdrip|hd|hdrip)(?![a-z])",
    "^(?:x26[45]|h\\.?26[45]|hevc|avc|aac|ac3|eac3|ddp\\d*(?:\\.\\d)?|dts|truehd|atmos|flac|10bit|8bit)$",
    "^(?:19|20)\\d{2}$",
    "^s\\d{1,2}(?:e\\d{1,4})?(?:v\\d)?$",
    "^ep?\\d{1,4}(?:v\\d)?$",
    "^第\\s*(?:\\d{1,4}|[一二三四五六七八九十]{1,3})\\s*[集话話期回篇季]$",
    "中字|中英|双语|国语|粤语|国粤|简繁|字幕|导演|剪辑|加长|未删|完整|修复|重制|蓝光|高清|超清|原盘|特效",
  ].join("|"),
  "i"
)

const SEASON_DIR_RE = /^(?:season\s*(\d{1,2})|s(\d{1,2})|第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|specials?|sp|ova|bdmv|stream|video_ts)$/i
const USER_HOME_PARENT_RE = /^(?:\.remotefs|home|users)$/i
const GENERIC_DIR_RE = /^(?:downloads?|videos?|movies?|tv|tv[\s._-]*shows?|series|animes?|cartoons?|media|medialib|others?|files?|home|root|share|shared|public|nas|usb|disk\d*|vol\d*|volume\d*|mnt|data|cloud|aliyun|quark|baidu|115|pikpak|strm|电影|电视剧|剧集|动漫|动画|番剧|日番|国漫|美剧|日剧|韩剧|港剧|综艺|纪录片|视频|影视|下载|其他|未分类|网盘|云盘)$/i

// Turns a release-style file name ("阳光姐妹淘.导演剪辑加长版.1080p.BD中字.mkv") into a search keyword ("阳光姐妹淘").
export function cleanFileNameTitle(fileName) {
  let base = String(fileName || "").trim().replace(VIDEO_EXT_RE, "")
  if (!base) return ""
  base = base.replace(/[【\[(（][^】\])）]*[】\])）]/g, " ")
  const tokens = base.split(/[.\s_]+/).filter(Boolean)
  const kept = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (kept.length > 0) {
      if (FILE_NOISE_RE.test(token)) break
      if (token === "-" || token === "—") {
        const next = tokens[i + 1]
        if (!next || /^\d{1,4}(?:v\d)?$/i.test(next) || FILE_NOISE_RE.test(next)) break
      }
    }
    kept.push(token)
  }
  return kept.join(" ").replace(/\s+/g, " ").trim()
}

export function parseVideoFileHints(pathStr, rawFileName) {
  const fileName = String(rawFileName || fileBaseName(pathStr) || "").trim()
  const stem = fileName.replace(VIDEO_EXT_RE, "").replace(/\[[0-9a-f]{8}\]/gi, " ")
  const cleanTitle = cleanFileNameTitle(fileName)

  let seasonNumber = 0
  let episodeNumber = 0
  const seMatch = /(?:^|[\s._\-[【(])S(\d{1,2})\s*E(\d{1,4})(?:v\d)?(?=$|[\s._\-\]】)])/i.exec(stem)
  if (seMatch) {
    seasonNumber = Number(seMatch[1]) || 0
    episodeNumber = Number(seMatch[2]) || 0
  } else {
    const cnSeason = /第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季/.exec(stem)
    if (cnSeason) seasonNumber = parseCnOrDigits(cnSeason[1]) || 0
    const cnEp = /第\s*(\d{1,4}|[一二三四五六七八九十]{1,3})\s*[集话話期回]/.exec(stem)
    if (cnEp) {
      episodeNumber = parseCnOrDigits(cnEp[1]) || 0
    } else {
      const epMatch = /(?:^|[\s._\-[【(])EP?\s*(\d{1,4})(?:v\d)?(?=$|[\s._\-\]】)])/i.exec(stem)
      if (epMatch) {
        episodeNumber = Number(epMatch[1]) || 0
      } else {
        const dashEp = /\s-\s*(\d{1,4})(?:v\d)?(?=$|[\s._[\](（])/.exec(stem)
        if (dashEp) episodeNumber = Number(dashEp[1]) || 0
      }
    }
  }

  let year = 0
  const tokens = stem.replace(/[【\[(（][^】\])）]*[】\])）]/g, " ").split(/[.\s_]+/).filter(Boolean)
  for (let i = 1; i < tokens.length; i++) {
    if (/^(?:19|20)\d{2}$/.test(tokens[i])) {
      year = Number(tokens[i])
      break
    }
  }

  let folderTitle = ""
  const segments = String(pathStr || "").trim().split(/[\\/]+/).filter(Boolean)
  if (segments.length >= 2) {
    let dirIdx = segments.length - 2
    while (dirIdx >= 0 && SEASON_DIR_RE.test(segments[dirIdx])) {
      const sm = SEASON_DIR_RE.exec(segments[dirIdx])
      if (!seasonNumber && sm) {
        seasonNumber = parseCnOrDigits(sm[1] || sm[2] || sm[3]) || 0
      }
      dirIdx -= 1
    }
    if (dirIdx >= 0) {
      const candidateDir = segments[dirIdx]
      const parentOfDir = dirIdx > 0 ? segments[dirIdx - 1] : ""
      const isUserRoot = USER_HOME_PARENT_RE.test(parentOfDir)
      const isHiddenOrDrive = candidateDir.startsWith(".") || /^[a-z]:$/i.test(candidateDir)
      if (!isUserRoot && !isHiddenOrDrive && !GENERIC_DIR_RE.test(candidateDir)) {
        folderTitle = cleanFileNameTitle(candidateDir) || candidateDir.trim()
      }
    }
  }

  return { cleanTitle, folderTitle, seasonNumber, episodeNumber, year }
}

export function extractYear(media) {
  if (Number(media?.productionYear) > 1800) return Number(media.productionYear)
  const dateStr = String(media?.releaseDate || media?.airDate || "")
  const m = /^(\d{4})/.exec(dateStr)
  return m ? Number(m[1]) : 0
}

function parseCnOrDigits(raw) {
  if (!raw) return 0
  if (/^\d+$/.test(raw)) return Number(raw)
  if (raw === "十") return 10
  if (raw.length === 2 && raw[0] === "十") return 10 + (CN_NUMS[raw[1]] || 0)
  if (raw.length === 2 && raw[1] === "十") return (CN_NUMS[raw[0]] || 0) * 10
  return CN_NUMS[raw] || 0
}

function parseEpisodeNumber(rawEp, cleanTitle, fallbackNumber) {
  const explicit = Number(rawEp?.episodeNumber ?? rawEp?.episode ?? rawEp?.ep ?? rawEp?.sort)
  if (Number.isInteger(explicit) && explicit > 0) return explicit
  const cnMatch = /第\s*(\d{1,4}|[一二三四五六七八九十]{1,2})\s*[集话話期回篇]/.exec(cleanTitle)
  if (cnMatch) return parseCnOrDigits(cnMatch[1]) || fallbackNumber
  const epMatch = /(?:S\d{1,2}E|EP?)\s*(\d{1,4})\b/i.exec(cleanTitle)
  if (epMatch) return Number(epMatch[1])
  const trailMatch = /(?:^|\s|#)(\d{1,3})(?:\s|$)/.exec(cleanTitle)
  if (trailMatch) return Number(trailMatch[1])
  return fallbackNumber
}

function detectPlatform(rawTitle, firstEpisode, sourceHint) {
  const hay = `${sourceHint || ""} ${rawTitle || ""} ${firstEpisode?.url || ""}`
  for (const rule of PLATFORM_RULES) {
    if (rule.re.test(hay)) return { id: rule.id, rank: rule.rank }
  }
  const fromMatch = /\bfrom\s+([a-z0-9_.-]+)\s*$/i.exec(String(rawTitle || "").trim())
  if (fromMatch && fromMatch[1]) {
    return { id: fromMatch[1].toLowerCase(), rank: 8 }
  }
  const hint = String(sourceHint || "").trim().toLowerCase()
  if (hint && /^[a-z0-9_.-]+$/.test(hint)) {
    return { id: hint, rank: 8 }
  }
  return { id: "other", rank: 8 }
}

export function parseAnimeCandidate(raw) {
  const rawTitle = String(raw?.animeTitle ?? raw?.title ?? raw?.name ?? "").trim()
  const rawEpisodes = Array.isArray(raw?.episodes)
    ? raw.episodes
    : Array.isArray(raw?.episodeList)
      ? raw.episodeList
      : []
  const platform = detectPlatform(
    rawTitle,
    rawEpisodes[0],
    raw?.source || raw?.provider || raw?.platform || raw?.site || ""
  )

  let working = rawTitle
    .replace(/\s*\bfrom\s+[a-z0-9_.-]+\s*$/i, "")
    .replace(/\s*@[a-z0-9_.-]+\s*$/i, "")
    .replace(/\[([^\]]+)\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()

  let category = String(raw?.typeDescription || raw?.type || raw?.category || "").trim()
  const catMatch = /【([^】]+)】\s*$/.exec(working)
  if (catMatch) {
    category = catMatch[1].trim() || category
    working = working.slice(0, catMatch.index).trim()
  }

  let year = Number(raw?.year) || 0
  if (!year && raw?.startDate) {
    const ym = /^(\d{4})/.exec(String(raw.startDate))
    if (ym) year = Number(ym[1])
  }
  const yearMatch = /\((\d{4})\)\s*$/.exec(working)
  if (yearMatch) {
    year = Number(yearMatch[1]) || year
    working = working.slice(0, yearMatch.index).trim()
  }

  working = working.replace(/\s+第\s*\d+\s*[集话話期].*$/, "").trim()

  let seasonNumber = Number(raw?.seasonNumber ?? raw?.season) || 0
  const seasonMatch = /(?:第\s*(\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|Season\s*(\d{1,2})|\bS(\d{1,2})\b)/i.exec(working)
  if (seasonMatch) {
    seasonNumber = parseCnOrDigits(seasonMatch[1] || seasonMatch[2] || seasonMatch[3]) || seasonNumber
  }

  const cleanTitle = working.replace(/\s+/g, " ").trim() || rawTitle
  const baseTitle = cleanTitle
    .replace(/\s*(?:第\s*(?:\d{1,2}|[一二三四五六七八九十]{1,2})\s*季|Season\s*\d{1,2}|\bS\d{1,2}\b)\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim() || cleanTitle

  let seq = 0
  const episodes = rawEpisodes
    .map((ep) => {
      const episodeId = ep?.episodeId ?? ep?.commentId ?? ep?.cid ?? ep?.id
      const directUrl = isHttpUrl(ep?.danmakuUrl || ep?.commentUrl) ? String(ep.danmakuUrl || ep.commentUrl).trim() : ""
      const videoUrl = isHttpUrl(ep?.url) ? String(ep.url).trim() : ""
      if ((episodeId === undefined || episodeId === null || episodeId === "") && !directUrl && !videoUrl) {
        return null
      }
      const epRawTitle = String(ep?.episodeTitle ?? ep?.title ?? ep?.name ?? "").trim()
      const title = epRawTitle.replace(/^[【\[][^】\]]+[】\]]\s*/, "").trim() || `第 ${seq + 1} 集`
      const isExtra = EXTRA_RE.test(title)
      if (!isExtra) seq += 1
      const episodeNumber = parseEpisodeNumber(ep, title, isExtra ? 0 : seq)
      return {
        episodeId: episodeId !== undefined && episodeId !== null ? String(episodeId) : "",
        directUrl,
        url: videoUrl,
        episodeNumber,
        title,
        isExtra,
      }
    })
    .filter(Boolean)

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
    serviceBase: String(raw?.serviceBase || ""),
  }
}

function charDiceSimilarity(a, b) {
  if (!a || !b || a.length < 2 || b.length < 2) return 0
  if (!hasCjk(a) || !hasCjk(b)) return 0
  const counts = new Map()
  for (const ch of a) counts.set(ch, (counts.get(ch) || 0) + 1)
  let common = 0
  for (const ch of b) {
    const c = counts.get(ch) || 0
    if (c > 0) {
      common += 1
      counts.set(ch, c - 1)
    }
  }
  return (2 * common) / (a.length + b.length)
}

export function isContinuousAbsoluteMatch(cand, target = {}) {
  const targetSeason = Number(target.seasonNumber) || 0
  const targetEp = Number(target.episodeNumber) || 0
  if (targetSeason <= 1 || targetEp <= 24) return false
  const candSeason = Number(cand?.seasonNumber) || 0
  if (candSeason > 1) return false
  const episodes = Array.isArray(cand?.episodes) ? cand.episodes : []
  return episodes.some((e) => !e.isExtra && e.episodeNumber === targetEp)
}

export function rankAnimeCandidates(rawList, target = {}, options = {}) {
  const preferred = String(options.preferredPlatform || "auto").trim().toLowerCase()
  const candidates = (Array.isArray(rawList) ? rawList : [])
    .map((item) => (item?.cleanTitle && Array.isArray(item?.episodes) ? item : parseAnimeCandidate(item)))
    .filter((item) => item.episodes.length > 0)

  const rawTitles = [target.title, target.originalTitle, ...(Array.isArray(target.altTitles) ? target.altTitles : [])]
  const targetTitles = [...new Set(rawTitles.map((v) => normalizeTitle(v)).filter(Boolean))]
  const rawTargetText = rawTitles.filter(Boolean).join(" ")
  const targetYear = Number(target.year) || 0
  const targetSeason = Number(target.seasonNumber) || 0
  const targetEp = Number(target.episodeNumber) || 0
  const targetEpCount = Number(target.episodeCount) || 0
  const isMovie = target.itemType === "Movie" || (target.itemType === "Video" && !targetSeason && !targetEp)

  const scored = candidates.map((cand) => {
    let score = (cand.platformRank ?? 8) + (cand.matchBonus || 0)
    if (preferred && preferred !== "auto" && cand.platform === preferred) {
      score += 30
    }

    const normBase = normalizeTitle(cand.baseTitle)
    const normClean = normalizeTitle(cand.cleanTitle)
    let titleScore = 0
    for (const t of targetTitles) {
      if (normBase === t || normClean === t) {
        titleScore = Math.max(titleScore, 120)
      } else if (normBase.startsWith(t) || t.startsWith(normBase)) {
        const diff = Math.abs(normBase.length - t.length)
        titleScore = Math.max(titleScore, Math.max(28, 74 - diff * 5))
      } else if (normClean.includes(t) || t.includes(normBase)) {
        titleScore = Math.max(titleScore, 36)
      } else {
        const dice = charDiceSimilarity(t, normBase)
        if (dice >= 0.6) {
          titleScore = Math.max(titleScore, Math.round(dice * 72))
        }
      }
    }
    score += titleScore

    if (SPINOFF_RE.test(cand.cleanTitle) && !SPINOFF_RE.test(rawTargetText)) {
      score -= 65
    }

    if (targetYear > 0 && cand.year > 0) {
      const diff = Math.abs(cand.year - targetYear)
      if (diff === 0) score += 45
      else if (diff === 1) score += 12
      else score -= 32
    }

    const continuousAbs = isContinuousAbsoluteMatch(cand, target)
    if (targetSeason > 0 && cand.seasonNumber > 0) {
      if (cand.seasonNumber === targetSeason) score += 35
      else if (!continuousAbs) score -= 45
    } else if (targetSeason > 1 && cand.seasonNumber === 0 && !cand.cleanTitle.includes(String(targetSeason))) {
      if (!continuousAbs) score -= 18
    }

    const isCandMovie = cand.category.includes("电影") || cand.category.toLowerCase() === "movie"
    const isCandShortDrama = /(?:短剧|微短剧)/.test(cand.category)
    if (isMovie) {
      if (isCandMovie) score += 30
      if (isCandShortDrama) score -= 150
      if (cand.episodeCount === 1) score += 20
      else if (cand.episodeCount > 3) score -= 55
    } else {
      if (isCandMovie && targetEpCount !== 1) score -= 45
      if (targetEpCount > 0 && cand.episodeCount > 0) {
        const diff = Math.abs(cand.episodeCount - targetEpCount)
        if (diff <= 2) score += 28
        else if (cand.episodeCount >= targetEpCount) score += 14
        else score -= Math.min(26, diff)
      }
    }

    return { ...cand, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored
}

export function pickEpisode(candidate, target = {}) {
  const episodes = Array.isArray(candidate?.episodes) ? candidate.episodes : []
  if (!episodes.length) return null
  if (target.itemType === "Movie") {
    return episodes.find((e) => !e.isExtra) || episodes[0]
  }
  const rawEpNum = Number(target.episodeNumber) || 0
  const offset = Number(target.episodeOffset) || 0
  const epNum = rawEpNum > 0 ? rawEpNum + offset : 0
  const nonExtra = episodes.filter((e) => !e.isExtra)
  if (rawEpNum > 0 && epNum <= 0) {
    return null
  }
  if (epNum > 0) {
    const exact = nonExtra.find((e) => e.episodeNumber === epNum)
    if (exact) return exact
    if (nonExtra[epNum - 1]) return nonExtra[epNum - 1]
    if (episodes.length === 1 && Number(candidate?.matchBonus) >= 25) return episodes[0]
    return null
  }
  if (episodes.length === 1) return episodes[0]
  const isCandMovie = String(candidate?.category || "").includes("电影") || String(candidate?.category || "").toLowerCase() === "movie"
  if (target.itemType === "Video" && (nonExtra.length === 1 || isCandMovie)) {
    return nonExtra[0] || episodes[0]
  }
  return null
}

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
}

function toMode(rawType) {
  if (rawType === 1 || rawType === "top" || rawType === 5) return 5
  if (rawType === 2 || rawType === "bottom" || rawType === 4) return 4
  return 1
}

function toColorInt(rawColor) {
  if (typeof rawColor === "number" && Number.isFinite(rawColor)) return rawColor
  const s = String(rawColor || "").trim()
  if (/^#[0-9a-f]{6}$/i.test(s)) return parseInt(s.slice(1), 16)
  const n = Number(s)
  return Number.isFinite(n) && n > 0 ? n : 16777215
}

/**
 * Normalizes upstream danmaku payloads (dandanplay JSON, DPlayer v3, DMKU, Bilibili XML, NDJSON)
 * into standard dandanplay JSON: `{ count, comments: [{ cid, p, m }] }`.
 */
export function normalizeCommentsPayload(rawText) {
  const text = String(rawText || "").trim()
  if (!text) return { count: 0, comments: [] }

  // Bilibili XML: <d p="time,mode,size,color,...">text</d>
  if (text.startsWith("<")) {
    const comments = []
    const re = /<d\s+[^>]*p="([^"]+)"[^>]*>([\s\S]*?)<\/d>/gi
    let m
    let cid = 1
    while ((m = re.exec(text)) !== null) {
      const parts = m[1].split(",")
      const time = Number(parts[0]) || 0
      const mode = toMode(Number(parts[1]) || 1)
      const color = toColorInt(parts[3])
      const msg = decodeXmlEntities(m[2]).trim()
      if (!msg) continue
      comments.push({ cid: cid++, p: `${time.toFixed(2)},${mode},${color},xml`, m: msg })
    }
    return { count: comments.length, comments }
  }

  // JSON payloads
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed?.comments)) {
      return { count: parsed.comments.length, comments: parsed.comments }
    }
    // DPlayer v3: { code: 0, data: [[time, type, color, author, text], ...] }
    // DMKU: { danmuku: [[time, type, color, author, text], ...] }
    const rows = Array.isArray(parsed?.data)
      ? parsed.data
      : Array.isArray(parsed?.danmuku)
        ? parsed.danmuku
        : Array.isArray(parsed)
          ? parsed
          : null
    if (rows) {
      const comments = []
      let cid = 1
      for (const row of rows) {
        if (Array.isArray(row) && row.length >= 5) {
          const time = Number(row[0]) || 0
          const mode = toMode(row[1])
          const color = toColorInt(row[2])
          const msg = String(row[4] ?? "").trim()
          if (!msg) continue
          comments.push({ cid: cid++, p: `${time.toFixed(2)},${mode},${color},dp`, m: msg })
        } else if (row && typeof row === "object" && (row.m || row.text || row.content)) {
          const msg = String(row.m ?? row.text ?? row.content ?? "").trim()
          if (!msg) continue
          const p = row.p || `${(Number(row.time) || 0).toFixed(2)},${toMode(row.mode ?? row.type)},${toColorInt(row.color)},obj`
          comments.push({ cid: Number(row.cid) || cid++, p, m: msg })
        }
      }
      return { count: comments.length, comments }
    }
  } catch {
    // Try NDJSON fallback
    const comments = []
    let cid = 1
    for (const line of text.split("\n")) {
      const trimmed = line.trim()
      if (!trimmed) continue
      try {
        const obj = JSON.parse(trimmed)
        const msg = String(obj?.m ?? obj?.text ?? obj?.content ?? "").trim()
        if (!msg) continue
        const p = obj.p || `${(Number(obj.time) || 0).toFixed(2)},${toMode(obj.mode ?? obj.type)},${toColorInt(obj.color)},nd`
        comments.push({ cid: Number(obj.cid) || cid++, p, m: msg })
      } catch {
        // ignore malformed line
      }
    }
    if (comments.length) return { count: comments.length, comments }
  }

  return { count: 0, comments: [] }
}
