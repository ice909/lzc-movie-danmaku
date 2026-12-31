import assert from "node:assert/strict"
import fs from "node:fs"
import module from "node:module"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import vm from "node:vm"
import {
  cleanFileNameTitle,
  detectEffectiveApiMode,
  formatPlatformLabel,
  interpolateTemplateUrl,
  normalizeCommentsPayload,
  parseVideoFileHints,
  pickEpisode,
  rankAnimeCandidates,
} from "../src/match.mjs"

if (typeof module.registerHooks === "function") {
  const vueStubUrl = "data:text/javascript," + encodeURIComponent(
    [
      "export const defineComponent = (opts) => opts;",
      "export const h = (type, props, children) => ({ type, props, children });",
      "export const ref = (value) => ({ value });",
      "export const reactive = (obj) => obj;",
      "export const computed = (fn) => ({ get value() { return fn(); } });",
      "export const watch = () => () => {};",
      "export const onMounted = () => {};",
      "export const onBeforeUnmount = () => {};",
    ].join("\n")
  )
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "vue") return { url: vueStubUrl, shortCircuit: true }
      return nextResolve(specifier, context)
    },
  })
}

function hashString(str) {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0
  return h.toString(36)
}

function movieSearchKey(id, title, year) {
  return `dm:search:rev1:m${id}:${hashString(["Movie", title, "", "", year, ""].join("|"))}`
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_DIR = path.resolve(__dirname, "..")

function createDanmakuTestHost({ pluginDir, settings = {}, mediaItems = [], fetchImpl, fetchToCacheImpl, deadlineMs }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, "plugin.json"), "utf8"))
  const mergedSettings = {}
  for (const s of manifest.settings || []) {
    if (s.default !== undefined) mergedSettings[s.key] = s.default
  }
  Object.assign(mergedSettings, settings)

  const cache = new Map()
  const kv = new Map()
  const mediaById = new Map(mediaItems.map((it) => [Number(it.id), it]))

  const host = {
    context: {
      userId: "u1",
      canManage: true,
      settingsRevision: 1,
      deadlineMs: deadlineMs ?? Date.now() + 45_000,
      isCancelled: () => false,
    },
    settings: {
      get: (key) => mergedSettings[key],
      all: () => ({ ...mergedSettings }),
    },
    kv: {
      get(key) {
        if (!kv.has(key)) return { found: false, value: null }
        return { found: true, value: kv.get(key) }
      },
      set(key, value) {
        kv.set(key, value)
      },
      delete(key) {
        kv.delete(key)
      },
      list(opts = {}) {
        const prefix = String(opts?.prefix || "")
        const items = []
        for (const [key, value] of kv.entries()) {
          if (!prefix || key.startsWith(prefix)) {
            items.push({ key, value, updatedAt: Number(value?.updatedAt) || Date.now() })
          }
        }
        return { items, nextCursor: null }
      },
    },
    cache: {
      get(key) {
        if (!cache.has(key)) return { found: false }
        return { found: true, value: cache.get(key) }
      },
      put(key, value) {
        cache.set(key, String(value))
      },
      delete(key) {
        cache.delete(key)
      },
      ...(fetchToCacheImpl ? { fetchToCache: fetchToCacheImpl } : {}),
    },
    fetch: fetchImpl,
    log: { info() {}, warn() {}, error() {}, debug() {} },
    ext: {
      media: {
        get: (id) => mediaById.get(Number(id)) || null,
        children: (parentId) => {
          const items = mediaItems.filter((it) => Number(it.parentId) === Number(parentId))
          return { items, nextCursor: null, hasMore: false }
        },
      },
    },
  }

  const code = fs.readFileSync(path.join(pluginDir, manifest.runtime.backend), "utf8")
  const sandbox = { module: { exports: {} }, exports: {}, host, fetch: fetchImpl, URL, URLSearchParams, TextEncoder, TextDecoder, console }
  vm.createContext(sandbox)
  vm.runInContext(code, sandbox)
  const root = sandbox.module.exports?.default || sandbox.module.exports
  return {
    cache,
    kv,
    context: host.context,
    serve: (route, query = {}) => root.serve[route]({ method: "GET", route, query, headers: {} }),
    invoke: (action, payload = {}) => {
      const spec = root.actions?.[action]
      if (!spec) throw new Error(`missing action ${action}`)
      return typeof spec === "function" ? spec(payload) : spec.handler(payload)
    },
  }
}

test("match helpers rank candidates, pick episodes, and normalize comment formats", () => {
  const ranked = rankAnimeCandidates(
    [
      {
        animeId: 10,
        animeTitle: "三体 精编版",
        year: 2023,
        episodes: [{ episodeId: 1001, episodeTitle: "第1集" }],
      },
      {
        animeId: 20,
        animeTitle: "三体 (2023) from tencent",
        year: 2023,
        episodes: [
          { episodeId: 2001, episodeTitle: "第1集" },
          { episodeId: 2002, episodeTitle: "第2集" },
        ],
      },
    ],
    { itemType: "Episode", title: "三体", year: 2023, seasonNumber: 1, episodeNumber: 2, episodeCount: 2 },
    { preferredPlatform: "tencent" }
  )
  assert.equal(ranked[0].animeId, "20")
  assert.equal(pickEpisode(ranked[0], { itemType: "Episode", episodeNumber: 2 })?.episodeId, "2002")

  assert.equal(detectEffectiveApiMode({ serviceUrl: "https://dm.example.com/{title}/{episode}" }), "template")
  assert.equal(
    interpolateTemplateUrl("https://dm.example.com/{title}?s={season}&e={episode}", {
      title: "三体",
      seasonNumber: 1,
      episodeNumber: 2,
    }),
    "https://dm.example.com/%E4%B8%89%E4%BD%93?s=1&e=2"
  )

  const fromXml = normalizeCommentsPayload('<i ><d p="12.5,1,25,16777215,0">前方高能</d></i>')
  assert.equal(fromXml.count, 1)
  assert.equal(fromXml.comments[0].m, "前方高能")

  const fromDPlayer = normalizeCommentsPayload(JSON.stringify({ code: 0, data: [[3.2, 0, 16777215, "u", "好看"]] }))
  assert.equal(fromDPlayer.count, 1)
  assert.equal(fromDPlayer.comments[0].m, "好看")
})

test("serve.comments matches episode on demand and caches series search across episodes", async () => {
  const calls = []
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: {
      serviceUrl: "https://danmu.test/token",
      apiToken: "secret-123",
      preferredPlatform: "bilibili",
    },
    mediaItems: [
      { id: 100, itemType: "Series", title: "三体", productionYear: 2023 },
      { id: 101, itemType: "Episode", seriesId: 100, seriesTitle: "三体", title: "第1集", seasonNumber: 1, episodeNumber: 1, seasonEpisodeCount: 2 },
      { id: 102, itemType: "Episode", seriesId: 100, seriesTitle: "三体", title: "第2集", seasonNumber: 1, episodeNumber: 2, seasonEpisodeCount: 2 },
    ],
    fetchImpl: async (url, init) => {
      calls.push({ url, auth: init?.headers?.Authorization })
      if (url.includes("/search/episodes")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 500,
                animeTitle: "三体 (2023) from bilibili",
                episodes: [
                  { episodeId: 5001, episodeTitle: "第1集" },
                  { episodeId: 5002, episodeTitle: "第2集" },
                ],
              },
            ],
          }),
        }
      }
      if (url.includes("/comment/5001")) {
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ count: 1, comments: [{ cid: 1, p: "1.0,1,16777215,u", m: "ep1 弹幕" }] }),
        }
      }
      if (url.includes("/comment/5002")) {
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ count: 1, comments: [{ cid: 2, p: "2.0,1,16777215,u", m: "ep2 弹幕" }] }),
        }
      }
      return { status: 404, ok: false, text: async () => "" }
    },
  })

  const res1 = await host.serve("comments", { mediaId: "101" })
  assert.equal(res1.status, 200)
  const body1 = JSON.parse(res1.body)
  assert.equal(body1.count, 1)
  assert.equal(body1.comments[0].m, "ep1 弹幕")
  assert.equal(calls[0].auth, "Bearer secret-123")

  // Episode 2 of the same series reuses cached search result -> only 1 extra comment request, no second search!
  const res2 = await host.serve("comments", { mediaId: "102" })
  const body2 = JSON.parse(res2.body)
  assert.equal(body2.count, 1)
  assert.equal(body2.comments[0].m, "ep2 弹幕")
  assert.equal(calls.filter((c) => c.url.includes("/search/episodes")).length, 1)
  assert.equal(calls.filter((c) => c.url.includes("/comment/")).length, 2)
})

test("dandan_v2 prefers fetchToCache + cacheFile and retries transient/timeout errors", async () => {
  const cacheFetches = []
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: "https://danmu.test/lazycat" },
    mediaItems: [
      { id: 18246, itemType: "Movie", title: "昆仑神宫", productionYear: 2020 },
    ],
    fetchImpl: async (url) => {
      if (url.includes("/search/episodes")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 648,
                animeTitle: "昆仑神宫 (2020) from tencent",
                typeDescription: "电影",
                episodes: [{ episodeId: 648081, episodeTitle: "正片" }],
              },
            ],
          }),
        }
      }
      throw new Error("comment payload must not go through memory-capped fetch when fetchToCache is available")
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params)
      if (cacheFetches.length === 1) {
        throw new Error('Get "https://danmu.test/lazycat/api/v2/comment/648081?withRelated=true": context deadline exceeded')
      }
      return { ok: true, key: params.key, size: 8_397_668 }
    },
  })

  const res1 = await host.serve("comments", { mediaId: "18246" })
  assert.equal(res1.kind, "cacheFile")
  assert.equal(res1.key, "dm:raw:rev1:ep648081")
  assert.equal(cacheFetches.length, 2)
  assert.ok(cacheFetches[0].timeoutMs >= 30000 && cacheFetches[0].timeoutMs <= 36000)

  // Second play hits KV index directly without calling fetchToCache again.
  const res2 = await host.serve("comments", { mediaId: "18246" })
  assert.equal(res2.kind, "cacheFile")
  assert.equal(res2.key, "dm:raw:rev1:ep648081")
  assert.equal(cacheFetches.length, 2)
})

test("stale cached episodeId returning HTTP 404 clears search cache or falls back to extcomment", async () => {
  const proto = ["https:", "", "danmu.test"].join("/")
  const mockVideoPage = ["https:", "", "video.test", "kunlun.html"].join("/")
  let searchCount = 0
  const cacheFetches = []
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [
      { id: 18246, itemType: "Movie", title: "昆仑神宫", productionYear: 2020 },
    ],
    fetchImpl: async (url) => {
      if (url.includes("/search/episodes")) {
        searchCount += 1
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 651,
                animeTitle: "昆仑神宫 (2020) from tencent",
                typeDescription: "电影",
                episodes: [
                  {
                    episodeId: 651999,
                    episodeTitle: "正片",
                    url: mockVideoPage,
                  },
                ],
              },
            ],
          }),
        }
      }
      throw new Error(`unexpected fetch ${url}`)
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params.url)
      if (params.url.includes("/comment/648081")) {
        throw new Error("upstream returned HTTP 404")
      }
      if (params.url.includes("/comment/651999")) {
        return { ok: true, key: params.key, size: 8_397_668 }
      }
      if (params.url.includes("/extcomment?")) {
        return { ok: true, key: params.key, size: 8_397_668 }
      }
      throw new Error(`unexpected fetchToCache ${params.url}`)
    },
  })

  host.cache.set(
    movieSearchKey(18246, "昆仑神宫", 2020),
    JSON.stringify({
      animeId: "648",
      cleanTitle: "昆仑神宫",
      episodes: [{ episodeId: "648081", title: "正片", episodeNumber: 1, isExtra: false }],
    })
  )

  const res = await host.serve("comments", { mediaId: "18246" })
  assert.equal(res.kind, "cacheFile")
  assert.equal(res.key, "dm:raw:rev1:ep651999")
  assert.equal(searchCount, 1)
  assert.equal(cacheFetches.length, 2)
  assert.ok(cacheFetches[0].includes("/comment/648081"))
  assert.ok(cacheFetches[1].includes("/comment/651999"))

  cacheFetches.length = 0
  const hostExt = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [
      { id: 18246, itemType: "Movie", title: "昆仑神宫", productionYear: 2020 },
    ],
    fetchImpl: async () => {
      throw new Error("should not re-search when extcomment succeeds")
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params.url)
      if (params.url.includes("/comment/651999")) {
        throw new Error("upstream returned HTTP 404")
      }
      if (params.url.includes("/extcomment?")) {
        return { ok: true, key: params.key, size: 8_397_668 }
      }
      throw new Error(`unexpected ${params.url}`)
    },
  })
  hostExt.cache.set(movieSearchKey(18246, "昆仑神宫", 2020), host.cache.get(movieSearchKey(18246, "昆仑神宫", 2020)))
  const resExt = await hostExt.serve("comments", { mediaId: "18246" })
  assert.equal(resExt.kind, "cacheFile")
  assert.equal(cacheFetches.length, 2)
  assert.ok(cacheFetches[1].includes("/extcomment?url="))
})

test("Movie target rejects same-title short drama (短剧) candidates", () => {
  const ranked = rankAnimeCandidates(
    [
      {
        animeId: 6801709,
        animeTitle: "穿普拉达的女王2(2026)【短剧】from hongguo",
        type: "短剧",
        typeDescription: "短剧",
        episodes: [
          { episodeId: 651243, episodeTitle: "【hongguo】 第1集（视频ID待解析）" },
          { episodeId: 651244, episodeTitle: "【hongguo】 第2集（视频ID待解析）" },
        ],
      },
    ],
    { itemType: "Movie", title: "穿普拉达的女王2", originalTitle: "The Devil Wears Prada 2", year: 2026 }
  )
  assert.equal(ranked.length, 1)
  assert.ok(ranked[0].score < 55, `expected short drama score < 55 for Movie, got ${ranked[0].score}`)
})

test("HTTP 429 rate limit skips same-origin extcomment, preserves cached search, and returns 429", async () => {
  const proto = ["https:", "", "danmu.test"].join("/")
  const mockVideoPage = ["https:", "", "video.test", "alien.html"].join("/")
  const cacheFetches = []
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [
      { id: 22536, itemType: "Movie", title: "疯狂的外星人", productionYear: 2019 },
    ],
    fetchImpl: async () => {
      throw new Error("must not re-search when upstream is rate-limited (HTTP 429)")
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params.url)
      throw new Error("upstream returned HTTP 429")
    },
  })

  host.cache.set(
    movieSearchKey(22536, "疯狂的外星人", 2019),
    JSON.stringify({
      animeId: "122",
      cleanTitle: "疯狂的外星人",
      serviceBase: `${proto}/lazycat/api/v2`,
      episodes: [{ episodeId: "12272", url: mockVideoPage, title: "正片", episodeNumber: 1, isExtra: false }],
    })
  )

  const res = await host.serve("comments", { mediaId: "22536" })
  assert.equal(res.status, 429)
  assert.equal(cacheFetches.length, 1)
  assert.equal(host.cache.has(movieSearchKey(22536, "疯狂的外星人", 2019)), true)
})

test("cleanFileNameTitle and parseVideoFileHints extract series, folder, and 4-digit episode metadata", () => {
  assert.equal(cleanFileNameTitle("阳光姐妹淘.导演剪辑加长版.1080p.BD中字.mkv"), "阳光姐妹淘")
  assert.equal(cleanFileNameTitle("The.Matrix.1999.1080p.BluRay.x264.mkv"), "The Matrix")
  assert.equal(cleanFileNameTitle("[字幕组] 某电影 [1080p].mp4"), "某电影")
  assert.equal(cleanFileNameTitle("One.Piece.S22E1111 - OPFansMaplesnow.1080P.mkv"), "One Piece")
  assert.equal(cleanFileNameTitle("[SubsPlease] Sousou no Frieren - 05 (1080p).mkv"), "Sousou no Frieren")
  assert.equal(cleanFileNameTitle(""), "")

  const opHints = parseVideoFileHints(
    "/.remotefs/zfang/Downloads/海贼王/One.Piece.S22E1111 - OPFansMaplesnow.1080P.mkv",
    "One.Piece.S22E1111 - OPFansMaplesnow.1080P.mkv"
  )
  assert.deepEqual(opHints, {
    cleanTitle: "One Piece",
    folderTitle: "海贼王",
    seasonNumber: 22,
    episodeNumber: 1111,
    year: 0,
  })

  const seasonDirHints = parseVideoFileHints(
    "/.remotefs/ice/动漫/葬送的芙莉莲/Season 1/[SubsPlease] Sousou no Frieren - 05 (1080p).mkv"
  )
  assert.equal(seasonDirHints.folderTitle, "葬送的芙莉莲")
  assert.equal(seasonDirHints.seasonNumber, 1)
  assert.equal(seasonDirHints.episodeNumber, 5)

  const rootHomeHints = parseVideoFileHints("/.remotefs/zfang/The.Matrix.1999.1080p.mkv")
  assert.equal(rootHomeHints.folderTitle, "")
  assert.equal(rootHomeHints.year, 1999)
})

test("unscraped Video with S22E1111 and Chinese parent folder resolves absolute episode without false extra or season mismatch", async () => {
  const proto = ["https:", "", "danmu.test"].join("/")
  const mockIqiyiUrl = ["https:", "", "video.test", "op1111.html"].join("/")
  const searchUrls = []
  const cacheFetches = []

  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [
      {
        id: 1004,
        parentId: 1048,
        seriesId: 0,
        itemType: "Video",
        title: "One.Piece.S22E1111 - OPFansMaplesnow.1080P",
        originalTitle: "One.Piece.S22E1111 - OPFansMaplesnow.1080P",
        seasonNumber: 0,
        episodeNumber: 0,
        tmdbId: "",
        path: "/.remotefs/zfang/Downloads/海贼王/One.Piece.S22E1111 - OPFansMaplesnow.1080P.mkv",
      },
    ],
    fetchImpl: async (url) => {
      searchUrls.push(url)
      if (url.includes("/search/episodes?anime=%E6%B5%B7%E8%B4%BC%E7%8E%8B")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 12950,
                animeTitle: "航海王(1999)【日番】from iqiyi",
                typeDescription: "日番",
                episodes: [
                  { episodeId: 15452, episodeTitle: "【qiyi】 航海王 第1110集", url: "" },
                  {
                    episodeId: 15453,
                    episodeTitle: "【qiyi】 航海王 第1111集 奥哈拉事件重现! 幕后黑手的野心!",
                    url: mockIqiyiUrl,
                  },
                ],
              },
            ],
          }),
        }
      }
      throw new Error(`unexpected fetch ${url}`)
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params.url)
      return { ok: true, key: params.key, size: 512_000 }
    },
  })

  const res = await host.serve("comments", { mediaId: "1004" })
  assert.equal(res.kind, "cacheFile")
  assert.equal(res.key, "dm:raw:rev1:ep15453")
  assert.equal(searchUrls.length, 1)
  assert.equal(cacheFetches.length, 1)
})

test("timeout on /comment/:id does not burn extra request on same-origin /extcomment, and normal S02E03 rejects Season 1", async () => {
  const proto = ["https:", "", "danmu.test"].join("/")
  const mockBiliUrl = ["https:", "", "video.test", "hp5.html"].join("/")
  const cacheFetches = []

  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [
      { id: 10151, itemType: "Movie", title: "哈利·波特与凤凰社", productionYear: 2007 },
      {
        id: 2001,
        itemType: "Episode",
        seriesId: 2000,
        seriesTitle: "庆余年",
        title: "第3集",
        seasonNumber: 2,
        episodeNumber: 3,
      },
    ],
    fetchImpl: async (url) => {
      if (url.includes("%E5%BA%86%E4%BD%99%E5%B9%B4")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 900,
                animeTitle: "庆余年 第1季 (2019) from tencent",
                episodes: [
                  { episodeId: 9001, episodeTitle: "第1集" },
                  { episodeId: 9002, episodeTitle: "第2集" },
                  { episodeId: 9003, episodeTitle: "第3集" },
                ],
              },
            ],
          }),
        }
      }
      return {
        status: 200,
        ok: true,
        json: async () => ({
          animes: [
            {
              animeId: 2215468,
              animeTitle: "哈利·波特与凤凰社(2007)【外语电影】from bilibili",
              typeDescription: "外语电影",
              episodes: [{ episodeId: 13599, episodeTitle: "正片", url: mockBiliUrl }],
            },
          ],
        }),
      }
    },
    fetchToCacheImpl: (params) => {
      cacheFetches.push(params.url)
      throw new Error("context deadline exceeded")
    },
  })

  const hpRes = await host.serve("comments", { mediaId: "10151" })
  assert.equal(hpRes.status, 504)
  assert.ok(cacheFetches.every((u) => u.includes("/comment/13599")), "timeout must not hit same-origin /extcomment")

  const s2Res = await host.serve("comments", { mediaId: "2001" })
  assert.equal(s2Res.status, 200)
  assert.equal(JSON.parse(s2Res.body).count, 0)
})

test("cold search relaxes single-source timeouts to 30s/18s under 55s budget and preserves 22s primary cap with fallback", async () => {
  const proto = ["https:", "", "danmu.test"].join("/")
  const singleSearchTimeouts = []
  const singleHost = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    deadlineMs: Date.now() + 55_000,
    settings: { serviceUrl: `${proto}/lazycat` },
    mediaItems: [{ id: 3001, itemType: "Movie", title: "流浪地球2", productionYear: 2023 }],
    fetchImpl: async (url, init) => {
      if (url.includes("/search/episodes")) {
        singleSearchTimeouts.push(init?.timeoutMs)
        if (singleSearchTimeouts.length === 1) {
          throw new Error("context deadline exceeded (Client.Timeout exceeded while awaiting headers)")
        }
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 801,
                animeTitle: "流浪地球2 (2023) from tencent",
                typeDescription: "电影",
                episodes: [{ episodeId: 80101, episodeTitle: "正片" }],
              },
            ],
          }),
        }
      }
      throw new Error(`unexpected fetch ${url}`)
    },
    fetchToCacheImpl: (params) => ({ ok: true, key: params.key, size: 123_456 }),
  })

  const singleRes = await singleHost.serve("comments", { mediaId: "3001" })
  assert.equal(singleRes.kind, "cacheFile")
  assert.deepEqual(singleSearchTimeouts, [30_000, 18_000])

  const fallbackCalls = []
  let fallbackHost = null
  fallbackHost = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    deadlineMs: Date.now() + 55_000,
    settings: {
      serviceUrl: `${proto}/primary`,
      fallbackServiceUrl: `${proto}/backup`,
    },
    mediaItems: [{ id: 3002, itemType: "Movie", title: "流浪地球2", productionYear: 2023 }],
    fetchImpl: async (url, init) => {
      fallbackCalls.push({ url, timeoutMs: init?.timeoutMs })
      if (url.includes("/primary/api/v2/search/episodes")) {
        // Simulate a slow primary timeout consuming most of the budget so primary retry is skipped for fallback.
        fallbackHost.context.deadlineMs = Date.now() + 17_000
        throw new Error("context deadline exceeded")
      }
      if (url.includes("/backup/api/v2/search/episodes")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 802,
                animeTitle: "流浪地球2 (2023) from tencent",
                typeDescription: "电影",
                episodes: [{ episodeId: 80201, episodeTitle: "正片" }],
              },
            ],
          }),
        }
      }
      throw new Error(`unexpected fetch ${url}`)
    },
    fetchToCacheImpl: (params) => ({ ok: true, key: params.key, size: 65_536 }),
  })

  const fbRes = await fallbackHost.serve("comments", { mediaId: "3002" })
  assert.equal(fbRes.kind, "cacheFile")
  assert.equal(fallbackCalls.filter((c) => c.url.includes("/primary/")).length, 1)
  assert.equal(fallbackCalls.filter((c) => c.url.includes("/backup/")).length, 1)
  assert.equal(fallbackCalls[0].timeoutMs, 22_000)
})

test("manual source binding overrides auto matching, supports offset, single-episode override, disable, and restore", async () => {
  const calls = []
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: "https://danmu.test/token" },
    mediaItems: [
      { id: 500, itemType: "Series", title: "三体", productionYear: 2023 },
      { id: 510, parentId: 500, itemType: "Season", seriesId: 500, seasonNumber: 1, title: "第 1 季" },
      { id: 511, parentId: 510, itemType: "Episode", seriesId: 500, seriesTitle: "三体", title: "第1集", seasonNumber: 1, episodeNumber: 1 },
      { id: 512, parentId: 510, itemType: "Episode", seriesId: 500, seriesTitle: "三体", title: "第13集", seasonNumber: 1, episodeNumber: 13 },
    ],
    fetchImpl: async (url) => {
      calls.push(url)
      if (url.includes("/search/episodes")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 1001,
                animeTitle: "三体 (2023) from bilibili",
                episodes: [
                  { episodeId: 10011, episodeTitle: "第1集" },
                  { episodeId: 10012, episodeTitle: "第13集" },
                ],
              },
              {
                animeId: 2002,
                animeTitle: "三体 (2023) from iqiyi",
                episodes: [
                  { episodeId: 20021, episodeTitle: "第1集" },
                  { episodeId: 20022, episodeTitle: "第2集" },
                ],
              },
            ],
          }),
        }
      }
      if (url.includes("/comment/10011")) {
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ count: 1, comments: [{ cid: 1, p: "1.0,1,16777215,u", m: "B站自动第1集" }] }),
        }
      }
      if (url.includes("/comment/20021")) {
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ count: 1, comments: [{ cid: 2, p: "1.0,1,16777215,u", m: "爱奇艺手动第1集" }] }),
        }
      }
      if (url.includes("/comment/20022")) {
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ count: 1, comments: [{ cid: 3, p: "2.0,1,16777215,u", m: "爱奇艺单集第2集" }] }),
        }
      }
      return { status: 404, ok: false, text: async () => "" }
    },
  })

  // 1. Default auto match picks higher-ranked bilibili.
  const autoRes = await host.serve("comments", { mediaId: "511" })
  assert.equal(JSON.parse(autoRes.body).comments[0].m, "B站自动第1集")

  // 2. Search candidates returns both platforms.
  const searchRes = await host.invoke("searchCandidates", { mediaId: 500, seasonNumber: 1, keyword: "三体" })
  assert.equal(searchRes.candidates.length, 2)
  assert.equal(searchRes.platforms.length, 2)
  const iqiyiCand = searchRes.candidates.find((c) => c.platform === "iqiyi")
  assert.ok(iqiyiCand)

  // 3. Bind Season 1 to iqiyi with offset -12 (so local Ep 13 -> remote Ep 1).
  await host.invoke("bindSource", {
    scopeType: "season",
    mediaId: 500,
    seriesId: 500,
    seasonNumber: 1,
    episodeOffset: -12,
    candidate: iqiyiCand,
  })
  const ep13Res = await host.serve("comments", { mediaId: "512" })
  assert.equal(JSON.parse(ep13Res.body).comments[0].m, "爱奇艺手动第1集")

  // 4. Single episode override beats season binding.
  await host.invoke("bindSource", {
    scopeType: "episode",
    mediaId: 500,
    seriesId: 500,
    seasonNumber: 1,
    episodeMediaId: 511,
    candidate: iqiyiCand,
    episode: iqiyiCand.episodes[1],
  })
  const ep1OverrideRes = await host.serve("comments", { mediaId: "511" })
  assert.equal(JSON.parse(ep1OverrideRes.body).comments[0].m, "爱奇艺单集第2集")

  // 5. listBindings and getMediaBindingDetail reflect season + episode bindings.
  const listRes = await host.invoke("listBindings")
  assert.equal(listRes.total, 2)
  assert.equal(listRes.bySeriesId["500"].seasons["1"].platform, "iqiyi")
  assert.equal(listRes.bySeriesId["500"].episodeOverrides, 1)

  const detailRes = await host.invoke("getMediaBindingDetail", { mediaId: 500 })
  assert.equal(detailRes.seasons.length, 1)
  assert.equal(detailRes.seasons[0].binding.episodeOffset, -12)
  assert.equal(detailRes.seasons[0].episodes[0].binding.kind, "episode")

  // 6. Disable episode prevents any upstream HTTP call.
  const callsBeforeDisable = calls.length
  await host.invoke("bindSource", {
    scopeType: "episode",
    mediaId: 500,
    seriesId: 500,
    seasonNumber: 1,
    episodeMediaId: 511,
    disable: true,
  })
  const disabledRes = await host.serve("comments", { mediaId: "511" })
  assert.equal(JSON.parse(disabledRes.body).count, 0)
  assert.equal(calls.length, callsBeforeDisable)

  // 7. Clear both bindings restores default automatic bilibili match.
  await host.invoke("clearBinding", { scopeType: "episode", episodeMediaId: 511 })
  await host.invoke("clearBinding", { scopeType: "season", seriesId: 500, seasonNumber: 1 })
  const restoredRes = await host.serve("comments", { mediaId: "511" })
  assert.equal(JSON.parse(restoredRes.body).comments[0].m, "B站自动第1集")
})

test("manual binding self-heals stale 404 episodeId strictly within the bound platform and probeSource handles normal/oversized", async () => {
  const host = createDanmakuTestHost({
    pluginDir: PLUGIN_DIR,
    settings: { serviceUrl: "https://danmu.test/token" },
    mediaItems: [
      { id: 600, itemType: "Movie", title: "流浪地球2", productionYear: 2023 },
    ],
    fetchImpl: async (url) => {
      if (url.includes("/search/episodes")) {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            animes: [
              {
                animeId: 700,
                animeTitle: "流浪地球2 (2023) from bilibili",
                typeDescription: "电影",
                episodes: [{ episodeId: 70001, episodeTitle: "正片" }],
              },
              {
                animeId: 800,
                animeTitle: "流浪地球2 (2023) from youku",
                typeDescription: "电影",
                episodes: [{ episodeId: 80099, episodeTitle: "正片" }],
              },
            ],
          }),
        }
      }
      if (url.includes("/comment/80001")) {
        return { status: 404, ok: false, text: async () => "" }
      }
      if (url.includes("/comment/80099")) {
        return {
          status: 200,
          ok: true,
          text: async () =>
            JSON.stringify({
              count: 2,
              comments: [
                { cid: 1, p: "1.0,1,16777215,u", m: "优酷刷新后弹幕A" },
                { cid: 2, p: "2.0,1,16777215,u", m: "优酷刷新后弹幕B" },
              ],
            }),
        }
      }
      if (url.includes("/comment/99999")) {
        throw new Error("response body exceeds 8 MiB limit")
      }
      return { status: 404, ok: false, text: async () => "" }
    },
  })

  // Manually bind to youku with a stale episodeId (80001).
  await host.invoke("bindSource", {
    scopeType: "movie",
    mediaId: 600,
    candidate: {
      animeId: "800",
      rawTitle: "流浪地球2 (2023) from youku",
      cleanTitle: "流浪地球2",
      baseTitle: "流浪地球2",
      platform: "youku",
      episodes: [{ episodeId: "80001", title: "正片", episodeNumber: 1, isExtra: false }],
    },
  })

  const res = await host.serve("comments", { mediaId: "600" })
  const body = JSON.parse(res.body)
  assert.equal(body.count, 2)
  assert.equal(body.comments[0].m, "优酷刷新后弹幕A")
  assert.equal(host.kv.get("dm:bind:m:600").candidate.episodes[0].episodeId, "80099")

  // probeSource returns count + samples
  const probeOk = await host.invoke("probeSource", {
    candidate: host.kv.get("dm:bind:m:600").candidate,
    targetType: "Movie",
  })
  assert.equal(probeOk.ok, true)
  assert.equal(probeOk.count, 2)
  assert.deepEqual(Array.from(probeOk.samples), ["优酷刷新后弹幕A", "优酷刷新后弹幕B"])

  // probeSource gracefully reports >8 MiB oversized payloads
  const probeLarge = await host.invoke("probeSource", {
    candidate: {
      animeId: "999",
      platform: "bilibili",
      episodes: [{ episodeId: "99999", title: "正片", episodeNumber: 1, isExtra: false }],
    },
    targetType: "Movie",
  })
  assert.equal(probeLarge.ok, true)
  assert.equal(probeLarge.oversized, true)
  assert.equal(formatPlatformLabel("youku", "zh"), "优酷")
  assert.equal(formatPlatformLabel("youku", "en"), "Youku")
})

test("frontend entry registers complete zh/en translations and exposes danmaku management page", async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(PLUGIN_DIR, "plugin.json"), "utf8"))
  assert.equal(manifest.runtime?.frontend?.entry, "dist/frontend.mjs")
  assert.equal(manifest.runtime?.frontend?.style, "dist/style.css")
  assert.ok(fs.existsSync(path.resolve(PLUGIN_DIR, manifest.runtime.frontend.style)))
  assert.equal(typeof manifest.uninstall?.dataDescription?.zh, "string")
  assert.equal(typeof manifest.uninstall?.dataDescription?.en, "string")
  assert.ok(manifest.uninstall.dataDescription.zh.trim().length > 0)
  assert.ok(manifest.uninstall.dataDescription.en.trim().length > 0)

  const entryPath = path.resolve(PLUGIN_DIR, manifest.runtime.frontend.entry)
  const mod = await import(`${pathToFileURL(entryPath).href}?test=${Date.now()}`)
  const register = mod.register ?? mod.default
  assert.equal(typeof register, "function")

  let registeredBundles = null
  const minimalRegistration = register({
    ui: {
      registerTranslations(bundles) {
        registeredBundles = bundles
        return () => {}
      },
    },
  })

  assert.deepEqual(minimalRegistration, {})
  assert.ok(registeredBundles && registeredBundles.zh && registeredBundles.en)

  assert.equal(registeredBundles.zh["manifest.name"], manifest.name)
  assert.equal(registeredBundles.zh["manifest.description"], manifest.description)
  assert.equal(registeredBundles.zh["uninstall.dataDescription"], manifest.uninstall.dataDescription.zh)
  assert.equal(registeredBundles.en["uninstall.dataDescription"], manifest.uninstall.dataDescription.en)
  for (const setting of manifest.settings || []) {
    assert.equal(registeredBundles.zh[`settings.${setting.key}.label`], setting.label)
    if (setting.description) {
      assert.equal(registeredBundles.zh[`settings.${setting.key}.description`], setting.description)
    }
    if (setting.placeholder) {
      assert.equal(registeredBundles.zh[`settings.${setting.key}.placeholder`], setting.placeholder)
    }
  }
  assert.deepEqual(Object.keys(registeredBundles.en).sort(), Object.keys(registeredBundles.zh).sort())

  for (const [key, value] of Object.entries(registeredBundles.en)) {
    assert.equal(typeof value, "string", `en[${key}] must be string`)
    assert.ok(value.trim().length > 0, `en[${key}] must be non-empty`)
    assert.ok(!/(?<!\{)\{[a-zA-Z0-9_]+\}(?!\})/.test(value), `en[${key}] must use i18next {{var}} placeholders: ${value}`)
  }
  for (const [key, value] of Object.entries(registeredBundles.zh)) {
    assert.ok(!/(?<!\{)\{[a-zA-Z0-9_]+\}(?!\})/.test(value), `zh[${key}] must use i18next {{var}} placeholders: ${value}`)
  }
  assert.equal(manifest.settings?.length, 1)
  assert.equal(manifest.settings?.[0]?.key, "serviceUrl")
  assert.equal(manifest.settings?.[0]?.default, "https://dm.syemby.com/shunyingdm")
  assert.ok(registeredBundles.zh["settings.serviceUrl.description"].includes("LogVar API"))
  assert.ok(registeredBundles.en["settings.serviceUrl.description"].includes("LogVar API"))

  // Full host context registers the managed danmaku sidebar page and loads both all & manual lists.
  const fullRegistration = register({
    ui: {
      registerTranslations() { return () => {} },
      t: (k) => registeredBundles.zh[k] || k,
      language: { value: "zh" },
      openDialog() { return { close() {} } },
      toast: { info() {}, success() {}, error() {}, warning() {} },
      components: {
        PosterCard: {},
        Button: {},
        Input: {},
        Select: {},
        Tabs: {},
        Tag: {},
        Loading: {},
      },
    },
    media: {
      async listMedia() {
        return {
          items: [{ id: 1, itemType: "Movie", title: "三体", productionYear: 2023 }],
          maxId: 1,
          nextCursor: null,
          hasMore: false,
        }
      },
      async getMedia(id) {
        return id === 1 ? { id: 1, itemType: "Movie", title: "三体", productionYear: 2023 } : null
      },
    },
    plugin: {
      async invoke(action) {
        if (action === "listBindings") {
          return {
            items: [{ scopeType: "movie", mediaId: 1, kind: "candidate", platform: "bilibili", animeTitle: "三体", updatedAt: 100 }],
            byMediaId: { "1": { scopeType: "movie", mediaId: 1, kind: "candidate", platform: "bilibili", animeTitle: "三体" } },
            bySeriesId: {},
            total: 1,
          }
        }
        return {}
      },
    },
    navigation: { openPluginSettings() {} },
  })

  assert.ok(fullRegistration.page)
  assert.ok(fullRegistration.page.component)
  const loadPageData = fullRegistration.page.component._loadPageData
  assert.equal(typeof loadPageData, "function")
  const allPage = await loadPageData({ keyword: "", page: 1, pageSize: 30, typeFilter: "all", statusFilter: "all" })
  assert.equal(allPage.items.length, 1)
  const manualPage = await loadPageData({ keyword: "", page: 1, pageSize: 30, typeFilter: "all", statusFilter: "manual" })
  assert.equal(manualPage.items.length, 1)
  assert.equal(manualPage.items[0].id, 1)

  // Backward-compatible with hosts without registerTranslations
  assert.deepEqual(register({}), {})
})
