import { defineBackend } from "@lzc-movie/plugin-sdk/backend"
import {
  appendQueryParam,
  buildAuthHeaders,
  detectEffectiveApiMode,
  extractYear,
  fileBaseName,
  interpolateTemplateUrl,
  isHttpUrl,
  normalizeCommentsPayload,
  parseAnimeCandidate,
  pickEpisode,
  rankAnimeCandidates,
  resolveApiBase,
} from "./match.mjs"

const DEFAULT_SERVICE_URL = "https://danmaku.axy.asia/lazycat"
const EMPTY_RESPONSE_BODY = JSON.stringify({ count: 0, comments: [] })
const SEARCH_CACHE_TTL_SEC = 24 * 60 * 60
const MIN_MATCH_SCORE = 55

function jsonResponse(payload) {
  return {
    kind: "body",
    status: 200,
    contentType: "application/json; charset=utf-8",
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  }
}

function getCacheJson(key) {
  try {
    const res = host.cache.get(key)
    if (!res || !res.found || !res.value) return null
    return JSON.parse(res.value)
  } catch {
    return null
  }
}

function putCacheJson(key, value, ttlSec = SEARCH_CACHE_TTL_SEC) {
  try {
    host.cache.put(key, JSON.stringify(value), { ttlSec })
  } catch {
    // cache write is best-effort
  }
}

async function fetchJson(url, settings, init = {}) {
  const headers = { ...buildAuthHeaders(settings), ...(init.headers || {}) }
  if (init.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json"
  }
  const res = await fetch(url, {
    method: init.method || "GET",
    headers,
    body: init.body ? (typeof init.body === "string" ? init.body : JSON.stringify(init.body)) : undefined,
    timeoutMs: init.timeoutMs || 12000,
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

async function fetchText(url, settings, timeoutMs = 15000) {
  const res = await fetch(url, {
    method: "GET",
    headers: buildAuthHeaders(settings),
    timeoutMs,
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.text()
}

function extractAnimesList(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.animes)) return payload.animes
  if (Array.isArray(payload?.data?.animes)) return payload.data.animes
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.results)) return payload.results
  return []
}

function matchesToCandidates(payload, serviceBase) {
  const list = Array.isArray(payload?.matches)
    ? payload.matches
    : Array.isArray(payload?.data?.matches)
      ? payload.data.matches
      : []
  const byAnime = new Map()
  for (const m of list) {
    const aid = String(m?.animeId ?? m?.episodeId ?? "")
    if (!aid) continue
    if (!byAnime.has(aid)) {
      byAnime.set(aid, {
        animeId: aid,
        animeTitle: m.animeTitle || m.title || "匹配结果",
        typeDescription: m.typeDescription || m.type || "",
        source: m.source || m.provider || "",
        serviceBase,
        matchBonus: payload?.isMatched ? 25 : 10,
        episodes: [],
      })
    }
    byAnime.get(aid).episodes.push({
      episodeId: m.episodeId,
      episodeTitle: m.episodeTitle || "匹配剧集",
      url: m.url || "",
    })
  }
  return [...byAnime.values()].map((raw) => parseAnimeCandidate(raw))
}

async function hydrateAnimesViaBangumi(apiBase, rawAnimes, settings) {
  const out = []
  for (const anime of rawAnimes.slice(0, 5)) {
    const id = anime?.bangumiId ?? anime?.animeId ?? anime?.id
    if (id === undefined || id === null || id === "") continue
    try {
      const detail = await fetchJson(`${apiBase}/bangumi/${encodeURIComponent(String(id))}`, settings, { timeoutMs: 8000 })
      const bangumi = detail?.bangumi || detail?.data?.bangumi || detail?.data || detail
      const episodes = Array.isArray(bangumi?.episodes) ? bangumi.episodes : []
      if (!episodes.length) continue
      out.push(
        parseAnimeCandidate({
          ...anime,
          ...bangumi,
          animeTitle: bangumi?.animeTitle || anime?.animeTitle,
          serviceBase: apiBase,
          episodes,
        })
      )
    } catch {
      // ignore single bangumi failure
    }
  }
  return out
}

async function searchSingleV2Endpoint(serviceUrl, settings, target) {
  const apiBase = resolveApiBase(serviceUrl)
  if (!apiBase) return []

  const keyword = String(target.title || target.originalTitle || "").trim()
  const collected = []

  if (keyword) {
    let needBangumiFallback = false
    try {
      const data = await fetchJson(`${apiBase}/search/episodes?anime=${encodeURIComponent(keyword)}`, settings)
      const animes = extractAnimesList(data)
      if (animes.length && animes.every((a) => !Array.isArray(a?.episodes) || !a.episodes.length)) {
        collected.push(...(await hydrateAnimesViaBangumi(apiBase, animes, settings)))
      } else {
        for (const a of animes) {
          const parsed = parseAnimeCandidate({ ...a, serviceBase: apiBase })
          if (parsed.episodes.length) collected.push(parsed)
        }
      }
      if (!collected.length) needBangumiFallback = true
    } catch {
      needBangumiFallback = true
    }

    if (needBangumiFallback && !collected.length) {
      try {
        const animeData = await fetchJson(`${apiBase}/search/anime?keyword=${encodeURIComponent(keyword)}`, settings)
        const rawAnimes = extractAnimesList(animeData)
        if (rawAnimes.length) {
          collected.push(...(await hydrateAnimesViaBangumi(apiBase, rawAnimes, settings)))
        }
      } catch {
        // continue to fileName /match fallback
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
          matchMode: "hashAndFileName",
        },
        timeoutMs: 10000,
      })
      collected.push(...matchesToCandidates(matchData, apiBase))
    } catch {
      // ignore
    }
  }

  return collected
}

async function resolveTarget(mediaId) {
  const item = host.ext.media.get(mediaId)
  if (!item) return null

  let series = null
  if (item.itemType === "Episode" && item.seriesId) {
    try {
      series = host.ext.media.get(item.seriesId)
    } catch {
      // fallback to fields already on item
    }
  }

  const title = item.itemType === "Episode"
    ? String(series?.title || item.seriesTitle || item.title || "").trim()
    : String(item.title || "").trim()
  const originalTitle = item.itemType === "Episode"
    ? String(series?.originalTitle || item.originalTitle || "").trim()
    : String(item.originalTitle || "").trim()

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
    durationSeconds: Number(item.durationSeconds) || 0,
  }
}

async function fetchDirectProtocolComments(mode, settings, target) {
  let url = ""
  if (mode === "template") {
    url = interpolateTemplateUrl(settings.serviceUrl, target)
  } else if (mode === "dplayer") {
    const id = target.tmdbId
      ? `${target.tmdbId}${target.seasonNumber ? `-s${target.seasonNumber}e${target.episodeNumber}` : ""}`
      : `${target.title}${target.episodeNumber ? `-${target.episodeNumber}` : ""}`
    url = appendQueryParam(settings.serviceUrl, "id", id)
  } else if (mode === "dmku") {
    const id = `${target.title}${target.episodeNumber ? ` 第${target.episodeNumber}集` : ""}`
    url = appendQueryParam(settings.serviceUrl, "id", id)
    if (!/[?&]ac=dm(?:&|$)/i.test(url)) {
      url = appendQueryParam(url, "ac", "dm")
    }
  }
  if (!isHttpUrl(url)) return null
  const text = await fetchText(url, settings)
  return normalizeCommentsPayload(text)
}

async function resolveV2Candidate(settings, target) {
  const rev = Number(host.context?.settingsRevision) || 1
  const scopeKey = target.seriesId > 0
    ? `s${target.seriesId}:season${target.seasonNumber}`
    : `m${target.mediaId}`
  const cacheKey = `dm:search:rev${rev}:${scopeKey}`

  const cached = getCacheJson(cacheKey)
  if (cached && Array.isArray(cached.episodes)) {
    return cached
  }

  let candidates = await searchSingleV2Endpoint(settings.serviceUrl, settings, target)
  if (!candidates.length && isHttpUrl(settings.fallbackServiceUrl)) {
    candidates = await searchSingleV2Endpoint(settings.fallbackServiceUrl, settings, target)
  }
  if (!candidates.length) return null

  const ranked = rankAnimeCandidates(candidates, target, {
    preferredPlatform: settings.preferredPlatform,
  })
  const best = ranked.find((c) => {
    const seasonMismatch = target.seasonNumber > 0 && c.seasonNumber > 0 && c.seasonNumber !== target.seasonNumber
    return c.score >= MIN_MATCH_SCORE && !seasonMismatch
  })
  if (!best) return null

  putCacheJson(cacheKey, best, SEARCH_CACHE_TTL_SEC)
  return best
}

async function fetchEpisodeComments(candidate, episode, settings) {
  const urls = []
  const primaryBase = candidate.serviceBase || resolveApiBase(settings.serviceUrl)
  const fallbackBase = resolveApiBase(settings.fallbackServiceUrl)

  if (episode.directUrl) {
    urls.push(episode.directUrl)
  }
  if (episode.episodeId && primaryBase) {
    urls.push(`${primaryBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`)
  } else if (episode.url && primaryBase) {
    urls.push(`${primaryBase}/extcomment?url=${encodeURIComponent(episode.url)}`)
  }
  if (fallbackBase && fallbackBase !== primaryBase) {
    if (episode.episodeId) {
      urls.push(`${fallbackBase}/comment/${encodeURIComponent(episode.episodeId)}?withRelated=true`)
    } else if (episode.url) {
      urls.push(`${fallbackBase}/extcomment?url=${encodeURIComponent(episode.url)}`)
    }
  }

  for (const url of urls) {
    try {
      const text = await fetchText(url, settings)
      return normalizeCommentsPayload(text)
    } catch {
      // try next URL
    }
  }
  return null
}

export default defineBackend({
  serve: {
    async comments(req) {
      const mediaId = Number(req?.query?.mediaId)
      if (!Number.isInteger(mediaId) || mediaId <= 0) {
        return jsonResponse(EMPTY_RESPONSE_BODY)
      }

      const rawSettings = host.settings.all() || {}
      const settings = {
        ...rawSettings,
        serviceUrl: isHttpUrl(rawSettings.serviceUrl) ? rawSettings.serviceUrl : DEFAULT_SERVICE_URL,
      }

      const target = await resolveTarget(mediaId)
      if (!target || (!target.title && !target.fileName)) {
        return jsonResponse(EMPTY_RESPONSE_BODY)
      }

      const mode = detectEffectiveApiMode(settings)
      try {
        if (mode !== "dandan_v2") {
          const direct = await fetchDirectProtocolComments(mode, settings, target)
          return jsonResponse(direct || EMPTY_RESPONSE_BODY)
        }

        const candidate = await resolveV2Candidate(settings, target)
        if (!candidate) return jsonResponse(EMPTY_RESPONSE_BODY)

        const episode = pickEpisode(candidate, target)
        if (!episode) return jsonResponse(EMPTY_RESPONSE_BODY)

        const payload = await fetchEpisodeComments(candidate, episode, settings)
        return jsonResponse(payload || EMPTY_RESPONSE_BODY)
      } catch (err) {
        host.log.warn("danmaku fetch failed", { mediaId, error: String(err?.message || err) })
        return jsonResponse(EMPTY_RESPONSE_BODY)
      }
    },
  },
})
