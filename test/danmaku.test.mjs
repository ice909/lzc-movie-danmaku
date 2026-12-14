import assert from "node:assert/strict"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { createMockHost } from "@lzc-movie/plugin-sdk/testing"
import {
  detectEffectiveApiMode,
  interpolateTemplateUrl,
  normalizeCommentsPayload,
  pickEpisode,
  rankAnimeCandidates,
} from "../src/match.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_DIR = path.resolve(__dirname, "..")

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
  const host = await createMockHost({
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
