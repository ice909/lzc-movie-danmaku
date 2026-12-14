const TITLE_PUNCT_RE = /[\s·・:：\-—_~～!！?？,，.。()（）【】[\]《》<>'"“”‘’/\\]+/g
const EXTRA_RE = /(?:预告|花絮|彩蛋|特辑|幕后|先导|片花|番外|SP|OVA|PV|CM|NCOP|NCED|Trailer|Teaser|Preview)/i
const SPINOFF_RE = /(?:预告|花絮|彩蛋|特辑|幕后|先导|片花|精编版|速看|解说|合集|reaction)/i
const CN_NUMS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }

const PLATFORM_RULES = [
  { id: "bilibili", rank: 14, re: /(?:bilibili|b站|哔哩哔哩|b23\.tv)/i },
  { id: "tencent", rank: 13, re: /(?:tencent|qq\.com|v\.qq|腾讯)/i },
  { id: "iqiyi", rank: 12, re: /(?:iqiyi|iq\.com|爱奇艺)/i },
  { id: "youku", rank: 11, re: /(?:youku|优酷)/i },
  { id: "mgtv", rank: 10, re: /(?:mgtv|芒果)/i },
]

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

export function rankAnimeCandidates(rawList, target = {}, options = {}) {
  const preferred = String(options.preferredPlatform || "auto").trim().toLowerCase()
  const candidates = (Array.isArray(rawList) ? rawList : [])
    .map((item) => (item?.cleanTitle && Array.isArray(item?.episodes) ? item : parseAnimeCandidate(item)))
    .filter((item) => item.episodes.length > 0)

  const targetTitles = [target.title, target.originalTitle]
    .map((v) => normalizeTitle(v))
    .filter(Boolean)
  const rawTargetText = `${target.title || ""} ${target.originalTitle || ""}`
  const targetYear = Number(target.year) || 0
  const targetSeason = Number(target.seasonNumber) || 0
  const targetEpCount = Number(target.episodeCount) || 0
  const isMovie = target.itemType === "Movie"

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

    if (targetSeason > 0 && cand.seasonNumber > 0) {
      score += cand.seasonNumber === targetSeason ? 35 : -45
    } else if (targetSeason > 1 && cand.seasonNumber === 0 && !cand.cleanTitle.includes(String(targetSeason))) {
      score -= 18
    }

    const isCandMovie = cand.category.includes("电影") || cand.category.toLowerCase() === "movie"
    if (isMovie) {
      if (isCandMovie) score += 30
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
  const epNum = Number(target.episodeNumber) || 0
  if (epNum > 0) {
    const exact = episodes.find((e) => !e.isExtra && e.episodeNumber === epNum)
    if (exact) return exact
    const nonExtra = episodes.filter((e) => !e.isExtra)
    if (nonExtra[epNum - 1]) return nonExtra[epNum - 1]
  }
  if (episodes.length === 1) return episodes[0]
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
