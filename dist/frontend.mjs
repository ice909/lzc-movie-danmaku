// src/frontend.mjs
import { computed, defineComponent, h, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";

// src/match.mjs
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

// src/frontend.mjs
var TRANSLATIONS = {
  zh: {
    "manifest.name": "弹幕",
    "manifest.description": "播放时实时匹配并拉取弹幕，支持手动指定影片/剧集弹幕平台源、试拉检测、集数偏移与单集覆盖；未手动指定时默认自动匹配，免入库开箱即用。",
    "uninstall.dataDescription": "弹幕服务配置、手动源绑定记录、缓存数据",
    "settings.serviceUrl.label": "弹幕服务地址",
    "settings.serviceUrl.placeholder": "https://danmu.example.com/token",
    "settings.serviceUrl.description": "默认使用公共弹幕服务，建议在懒猫应用商店安装「LogVar API」后，替换为自己的服务地址以获得更稳定体验。",
    "page.label": "弹幕",
    "page.title": "弹幕源管理",
    "page.searchPlaceholder": "搜索影片或剧集名称…",
    "page.openSettings": "插件设置",
    "page.notice": "未手动指定的影片将在播放时自动匹配弹幕；点击任意影片可提前指定平台源、调整集数偏移或禁用弹幕。",
    "page.empty": "没有找到匹配的影片",
    "page.emptyManual": "暂无手动指定的影片，切换到「全部」点击任意影片即可指定弹幕源",
    "page.filter.type": "类型",
    "page.filter.typeAll": "全部",
    "page.filter.typeMovie": "电影",
    "page.filter.typeSeries": "剧集",
    "page.filter.status": "状态",
    "page.filter.statusAll": "全部",
    "page.filter.statusManual": "已手动指定",
    "page.card.movie": "电影",
    "page.card.series": "剧集",
    "page.card.auto": "自动匹配",
    "page.card.disabled": "已禁用弹幕",
    "page.card.disabledShort": "已禁用",
    "page.card.seasonsBound": "已指定 {{count}} 季",
    "page.card.episodesBound": "单集指定 {{count}} 集",
    "dialog.title": "弹幕源 · {{title}}",
    "dialog.loading": "正在加载影片与弹幕绑定信息…",
    "dialog.seasonLabel": "第 {{season}} 季",
    "dialog.tabSeason": "整季选源",
    "dialog.tabEpisode": "单集指定",
    "dialog.statusAuto": "自动匹配（默认）",
    "dialog.statusAutoDesc": "播放时由插件自动检索并择优匹配弹幕源。",
    "dialog.statusManual": "已手动指定",
    "dialog.statusDisabled": "已禁用弹幕",
    "dialog.statusDisabledDesc": "当前范围已关闭弹幕，播放时不再请求上游弹幕服务。",
    "dialog.restoreAuto": "恢复自动",
    "dialog.disableDanmaku": "禁用弹幕",
    "dialog.searchPlaceholder": "输入关键词重新搜索弹幕源…",
    "dialog.searchBtn": "搜索",
    "dialog.searching": "正在向弹幕服务检索候选源…",
    "dialog.noCandidates": "未检索到候选弹幕源，可尝试修改关键词重新搜索",
    "dialog.upstreamError": "上游弹幕服务请求超时或异常，请稍后重试",
    "dialog.nonV2Notice": "当前弹幕服务使用直连协议（{{mode}}），不支持按平台候选列表挑选，但仍可在此禁用本片弹幕。",
    "dialog.allPlatforms": "全部 ({{count}})",
    "dialog.episodeCount": "共 {{count}} 集",
    "dialog.selected": "当前已选",
    "dialog.selectSource": "选用此源",
    "dialog.probe": "试拉检测",
    "dialog.probing": "检测中…",
    "dialog.probeOk": "检测通过（{{sec}}s）：拉取到 {{count}} 条弹幕",
    "dialog.probeOversized": "检测通过（{{sec}}s）：弹幕量极大（>8MB），播放时将通过流式缓存正常加载",
    "dialog.probeEmpty": "请求成功（{{sec}}s），但该集返回 0 条弹幕，建议换其他平台源",
    "dialog.probeRateLimit": "上游弹幕服务触发限流（HTTP 429），请稍后再试",
    "dialog.probeFail": "试拉失败：{{error}}",
    "dialog.offsetLabel": "集数偏移",
    "dialog.offsetReset": "归零",
    "dialog.offsetSave": "保存偏移",
    "dialog.offsetPreview": "示例：本地第 {{local}} 集 → 弹幕第 {{remote}} 集",
    "dialog.offsetPreviewInvalid": "示例：本地第 {{local}} 集 → 超出范围（≤0）",
    "dialog.offsetTag": "偏移 {{offset}}",
    "dialog.epSelectLocal": "选择本地剧集",
    "dialog.epSelectSource": "选择候选弹幕源",
    "dialog.epNoLocal": "当前季暂无本地剧集",
    "dialog.epNoSource": "请先在「整季选源」中搜索候选源，再挑选对应剧集",
    "dialog.epStatusFollow": "跟随整季 / 自动匹配",
    "dialog.epStatusManual": "单集已指定",
    "dialog.epStatusDisabled": "单集已禁用",
    "dialog.epBind": "绑定此集",
    "dialog.epBound": "已绑定",
    "dialog.epLabel": "第 {{num}} 集",
    "dialog.toastBound": "已绑定弹幕源：{{name}}",
    "dialog.toastDisabled": "已禁用该范围的弹幕",
    "dialog.toastRestored": "已恢复默认自动匹配",
    "dialog.toastOffsetSaved": "已更新集数偏移（{{offset}}）",
    "dialog.toastFailed": "操作失败：{{error}}"
  },
  en: {
    "manifest.name": "Danmaku",
    "manifest.description": "Match and fetch danmaku in real time during playback. Supports manual source selection, test probing, episode offset, and per-episode overrides while keeping automatic matching by default.",
    "uninstall.dataDescription": "danmaku service settings, manual source bindings, cached data",
    "settings.serviceUrl.label": "Danmaku Server URL",
    "settings.serviceUrl.placeholder": "https://danmu.example.com/token",
    "settings.serviceUrl.description": 'Uses the default public danmaku service. For better stability, install "LogVar API" from the LazyCat App Store and switch to your own server URL.',
    "page.label": "Danmaku",
    "page.title": "Danmaku Sources",
    "page.searchPlaceholder": "Search movies or shows…",
    "page.openSettings": "Plugin Settings",
    "page.notice": "Unbound titles match danmaku automatically during playback. Click any title to pin a platform source, set an episode offset, or disable danmaku.",
    "page.empty": "No matching media found",
    "page.emptyManual": "No manually bound titles yet. Switch to All and click any title to choose a danmaku source.",
    "page.filter.type": "Type",
    "page.filter.typeAll": "All",
    "page.filter.typeMovie": "Movies",
    "page.filter.typeSeries": "TV Shows",
    "page.filter.status": "Status",
    "page.filter.statusAll": "All",
    "page.filter.statusManual": "Manual Only",
    "page.card.movie": "Movie",
    "page.card.series": "Series",
    "page.card.auto": "Auto match",
    "page.card.disabled": "Danmaku disabled",
    "page.card.disabledShort": "Disabled",
    "page.card.seasonsBound": "{{count}} seasons bound",
    "page.card.episodesBound": "{{count}} ep overrides",
    "dialog.title": "Danmaku Source · {{title}}",
    "dialog.loading": "Loading media and danmaku bindings…",
    "dialog.seasonLabel": "Season {{season}}",
    "dialog.tabSeason": "Season Source",
    "dialog.tabEpisode": "Per-Episode",
    "dialog.statusAuto": "Auto Match (Default)",
    "dialog.statusAutoDesc": "Automatically searches and picks the best danmaku source during playback.",
    "dialog.statusManual": "Manually Pinned",
    "dialog.statusDisabled": "Danmaku Disabled",
    "dialog.statusDisabledDesc": "Danmaku is disabled for this item and will not query upstream servers.",
    "dialog.restoreAuto": "Restore Auto",
    "dialog.disableDanmaku": "Disable",
    "dialog.searchPlaceholder": "Search keyword for danmaku sources…",
    "dialog.searchBtn": "Search",
    "dialog.searching": "Searching upstream danmaku sources…",
    "dialog.noCandidates": "No candidates found. Try editing the search keyword.",
    "dialog.upstreamError": "Upstream danmaku server timed out or failed. Please try again.",
    "dialog.nonV2Notice": "The current server uses a direct protocol ({{mode}}), so candidate selection is unavailable. You can still disable danmaku here.",
    "dialog.allPlatforms": "All ({{count}})",
    "dialog.episodeCount": "{{count}} eps",
    "dialog.selected": "Selected",
    "dialog.selectSource": "Use Source",
    "dialog.probe": "Test",
    "dialog.probing": "Testing…",
    "dialog.probeOk": "OK ({{sec}}s): {{count}} comments fetched",
    "dialog.probeOversized": "OK ({{sec}}s): huge danmaku payload (>8MB), streams via cache during playback",
    "dialog.probeEmpty": "Succeeded ({{sec}}s) with 0 comments. Try another platform source.",
    "dialog.probeRateLimit": "Upstream rate limited (HTTP 429). Please try later.",
    "dialog.probeFail": "Test failed: {{error}}",
    "dialog.offsetLabel": "Episode Offset",
    "dialog.offsetReset": "Reset",
    "dialog.offsetSave": "Save Offset",
    "dialog.offsetPreview": "Example: Local Ep {{local}} → Danmaku Ep {{remote}}",
    "dialog.offsetPreviewInvalid": "Example: Local Ep {{local}} → Out of range (≤0)",
    "dialog.offsetTag": "Offset {{offset}}",
    "dialog.epSelectLocal": "Local Episode",
    "dialog.epSelectSource": "Candidate Source",
    "dialog.epNoLocal": "No local episodes in this season",
    "dialog.epNoSource": "Search candidates in Season Source first to pick an episode",
    "dialog.epStatusFollow": "Follows Season / Auto",
    "dialog.epStatusManual": "Episode Pinned",
    "dialog.epStatusDisabled": "Episode Disabled",
    "dialog.epBind": "Pin Episode",
    "dialog.epBound": "Pinned",
    "dialog.epLabel": "Ep {{num}}",
    "dialog.toastBound": "Pinned danmaku source: {{name}}",
    "dialog.toastDisabled": "Disabled danmaku for this scope",
    "dialog.toastRestored": "Restored automatic matching",
    "dialog.toastOffsetSaved": "Updated episode offset ({{offset}})",
    "dialog.toastFailed": "Action failed: {{error}}"
  }
};
function formatOffsetText(offset) {
  const n = Number(offset) || 0;
  return n > 0 ? `+${n}` : String(n);
}
function createDanmakuBindDialog(ctx) {
  const { Button, Input, Select, Tabs, Tag, Loading } = ctx.ui.components;
  const t = (key, params) => ctx.ui.t(key, params);
  const lang = () => ctx.ui.language?.value === "en" ? "en" : "zh";
  const platformName = (id, fallback) => {
    const label = formatPlatformLabel(id, lang());
    if (label && label !== "other") return label;
    return fallback || formatPlatformLabel("other", lang());
  };
  return defineComponent({
    name: "DanmakuBindDialog",
    props: {
      media: { type: Object, required: true },
      onChanged: { type: Function, default: null }
    },
    setup(props) {
      const loadingDetail = ref(true);
      const detail = ref(null);
      const detailError = ref("");
      const activeSeasonNumber = ref(1);
      const activeTab = ref("season");
      const searchKeyword = ref(String(props.media?.title || ""));
      const searching = ref(false);
      const searchError = ref("");
      const candidates = ref([]);
      const platforms = ref([]);
      const selectedPlatform = ref("all");
      const apiMode = ref("dandan_v2");
      const episodeOffset = ref(0);
      const busyKey = ref("");
      const probeResults = reactive({});
      const selectedLocalEpId = ref(null);
      const selectedSourceCandKey = ref("");
      const isSeries = computed(() => String(detail.value?.media?.itemType || props.media?.itemType) === "Series");
      const seasons = computed(() => Array.isArray(detail.value?.seasons) ? detail.value.seasons : []);
      const currentSeason = computed(() => {
        if (!isSeries.value) return null;
        return seasons.value.find((s) => s.seasonNumber === activeSeasonNumber.value) || seasons.value[0] || null;
      });
      const currentScopeBinding = computed(() => {
        if (isSeries.value) return currentSeason.value?.binding || null;
        return detail.value?.movieBinding || null;
      });
      const currentBoundCandidate = computed(() => {
        if (isSeries.value) return currentSeason.value?.boundCandidate || null;
        return detail.value?.boundCandidate || null;
      });
      const localEpisodes = computed(
        () => Array.isArray(currentSeason.value?.episodes) ? currentSeason.value.episodes : []
      );
      const selectedLocalEpisode = computed(() => {
        if (!localEpisodes.value.length) return null;
        return localEpisodes.value.find((e) => e.id === selectedLocalEpId.value) || localEpisodes.value[0];
      });
      const visibleCandidates = computed(() => {
        if (selectedPlatform.value === "all") return candidates.value;
        return candidates.value.filter((c) => c.platform === selectedPlatform.value);
      });
      const sourceCandidatePool = computed(() => {
        const list = [];
        const seen = /* @__PURE__ */ new Set();
        const pushCand = (c) => {
          if (!c || !Array.isArray(c.episodes) || !c.episodes.length) return;
          const k = `${c.platform}|${c.animeId}`;
          if (seen.has(k)) return;
          seen.add(k);
          list.push({ ...c, _key: k });
        };
        if (currentBoundCandidate.value) pushCand(currentBoundCandidate.value);
        for (const c of candidates.value) pushCand(c);
        return list;
      });
      const selectedSourceCandidate = computed(() => {
        if (!sourceCandidatePool.value.length) return null;
        return sourceCandidatePool.value.find((c) => c._key === selectedSourceCandKey.value) || sourceCandidatePool.value[0];
      });
      function syncSeasonControls() {
        const bind = currentScopeBinding.value;
        episodeOffset.value = Number(bind?.episodeOffset) || 0;
        if (localEpisodes.value.length) {
          if (!localEpisodes.value.some((e) => e.id === selectedLocalEpId.value)) {
            selectedLocalEpId.value = localEpisodes.value[0].id;
          }
        } else {
          selectedLocalEpId.value = null;
        }
        if (currentBoundCandidate.value) {
          selectedSourceCandKey.value = `${currentBoundCandidate.value.platform}|${currentBoundCandidate.value.animeId}`;
        } else if (sourceCandidatePool.value.length) {
          selectedSourceCandKey.value = sourceCandidatePool.value[0]._key;
        }
      }
      async function loadDetail(preserveSeason = true) {
        loadingDetail.value = true;
        detailError.value = "";
        try {
          const res = await ctx.plugin.invoke("getMediaBindingDetail", { mediaId: Number(props.media.id) });
          detail.value = res;
          apiMode.value = res?.apiMode || "dandan_v2";
          if (!searchKeyword.value && res?.media?.title) {
            searchKeyword.value = res.media.title;
          }
          if (Array.isArray(res?.seasons) && res.seasons.length) {
            if (!preserveSeason || !res.seasons.some((s) => s.seasonNumber === activeSeasonNumber.value)) {
              activeSeasonNumber.value = res.seasons[0].seasonNumber;
            }
          }
          syncSeasonControls();
        } catch (err) {
          detailError.value = String(err?.message || err);
        } finally {
          loadingDetail.value = false;
        }
      }
      async function runSearch(overrideKeyword) {
        const kw = String(overrideKeyword !== void 0 ? overrideKeyword : searchKeyword.value).trim();
        searching.value = true;
        searchError.value = "";
        selectedPlatform.value = "all";
        try {
          const res = await ctx.plugin.invoke("searchCandidates", {
            mediaId: Number(props.media.id),
            seasonNumber: isSeries.value ? currentSeason.value?.seasonNumber || activeSeasonNumber.value : 0,
            episodeCount: isSeries.value ? currentSeason.value?.episodeCount || 0 : 0,
            keyword: kw
          });
          apiMode.value = res?.apiMode || apiMode.value;
          if (res?.keyword && !searchKeyword.value) searchKeyword.value = res.keyword;
          candidates.value = Array.isArray(res?.candidates) ? res.candidates : [];
          platforms.value = Array.isArray(res?.platforms) ? res.platforms : [];
          if (res?.upstreamFailed && !candidates.value.length) {
            searchError.value = t("dialog.upstreamError");
          }
          if (!selectedSourceCandKey.value && sourceCandidatePool.value.length) {
            selectedSourceCandKey.value = sourceCandidatePool.value[0]._key;
          }
        } catch (err) {
          searchError.value = String(err?.message || err);
          candidates.value = [];
          platforms.value = [];
        } finally {
          searching.value = false;
        }
      }
      function isCandidateBound(cand) {
        const bind = currentScopeBinding.value;
        if (!bind || bind.kind !== "candidate") return false;
        return String(bind.animeId) === String(cand.animeId) && String(bind.platform) === String(cand.platform);
      }
      async function bindCandidate(cand) {
        const key = `bind:${cand.platform}:${cand.animeId}`;
        busyKey.value = key;
        try {
          await ctx.plugin.invoke("bindSource", {
            scopeType: isSeries.value ? "season" : "movie",
            mediaId: Number(props.media.id),
            seriesId: isSeries.value ? Number(props.media.id) : 0,
            seasonNumber: isSeries.value ? currentSeason.value?.seasonNumber || activeSeasonNumber.value : 0,
            episodeOffset: isSeries.value ? episodeOffset.value : 0,
            candidate: cand
          });
          ctx.ui.toast.success(
            t("dialog.toastBound", {
              name: `${platformName(cand.platform, cand.platformLabel)} · ${cand.cleanTitle || cand.rawTitle}`
            })
          );
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function saveOffsetForBound() {
        const cand = currentBoundCandidate.value;
        if (!cand || !isSeries.value) return;
        busyKey.value = "offset";
        try {
          await ctx.plugin.invoke("bindSource", {
            scopeType: "season",
            mediaId: Number(props.media.id),
            seriesId: Number(props.media.id),
            seasonNumber: currentSeason.value?.seasonNumber || activeSeasonNumber.value,
            episodeOffset: episodeOffset.value,
            candidate: cand
          });
          ctx.ui.toast.success(t("dialog.toastOffsetSaved", { offset: formatOffsetText(episodeOffset.value) }));
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function disableCurrentScope() {
        busyKey.value = "disable";
        try {
          await ctx.plugin.invoke("bindSource", {
            scopeType: isSeries.value ? "season" : "movie",
            mediaId: Number(props.media.id),
            seriesId: isSeries.value ? Number(props.media.id) : 0,
            seasonNumber: isSeries.value ? currentSeason.value?.seasonNumber || activeSeasonNumber.value : 0,
            disable: true
          });
          ctx.ui.toast.success(t("dialog.toastDisabled"));
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function restoreAutoCurrentScope() {
        busyKey.value = "clear";
        try {
          await ctx.plugin.invoke("clearBinding", {
            scopeType: isSeries.value ? "season" : "movie",
            mediaId: Number(props.media.id),
            seriesId: isSeries.value ? Number(props.media.id) : 0,
            seasonNumber: isSeries.value ? currentSeason.value?.seasonNumber || activeSeasonNumber.value : 0
          });
          ctx.ui.toast.success(t("dialog.toastRestored"));
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function probeItem(probeKey, payload) {
        probeResults[probeKey] = { loading: true };
        try {
          const res = await ctx.plugin.invoke("probeSource", payload);
          probeResults[probeKey] = { loading: false, ...res };
        } catch (err) {
          probeResults[probeKey] = { loading: false, ok: false, error: String(err?.message || err) };
        }
      }
      async function bindSingleEpisode(cand, ep) {
        const localEp = selectedLocalEpisode.value;
        if (!localEp) return;
        const key = `epbind:${ep.episodeId || ep.url}`;
        busyKey.value = key;
        try {
          await ctx.plugin.invoke("bindSource", {
            scopeType: "episode",
            mediaId: Number(props.media.id),
            seriesId: Number(props.media.id),
            seasonNumber: currentSeason.value?.seasonNumber || activeSeasonNumber.value,
            episodeMediaId: localEp.id,
            candidate: cand,
            episode: ep
          });
          ctx.ui.toast.success(
            t("dialog.toastBound", {
              name: `${platformName(cand.platform, cand.platformLabel)} · ${ep.title || t("dialog.epLabel", { num: ep.episodeNumber })}`
            })
          );
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function disableSingleEpisode() {
        const localEp = selectedLocalEpisode.value;
        if (!localEp) return;
        busyKey.value = "epdisable";
        try {
          await ctx.plugin.invoke("bindSource", {
            scopeType: "episode",
            mediaId: Number(props.media.id),
            seriesId: Number(props.media.id),
            seasonNumber: currentSeason.value?.seasonNumber || activeSeasonNumber.value,
            episodeMediaId: localEp.id,
            disable: true
          });
          ctx.ui.toast.success(t("dialog.toastDisabled"));
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      async function clearSingleEpisode() {
        const localEp = selectedLocalEpisode.value;
        if (!localEp) return;
        busyKey.value = "epclear";
        try {
          await ctx.plugin.invoke("clearBinding", {
            scopeType: "episode",
            mediaId: Number(props.media.id),
            seriesId: Number(props.media.id),
            seasonNumber: currentSeason.value?.seasonNumber || activeSeasonNumber.value,
            episodeMediaId: localEp.id
          });
          ctx.ui.toast.success(t("dialog.toastRestored"));
          await loadDetail(true);
          props.onChanged?.();
        } catch (err) {
          ctx.ui.toast.error(t("dialog.toastFailed", { error: String(err?.message || err) }));
        } finally {
          busyKey.value = "";
        }
      }
      watch(activeSeasonNumber, () => {
        syncSeasonControls();
        if (detail.value && apiMode.value === "dandan_v2") {
          void runSearch(searchKeyword.value);
        }
      });
      onMounted(async () => {
        await loadDetail(false);
        if (!detailError.value && apiMode.value === "dandan_v2") {
          await runSearch(searchKeyword.value);
        }
      });
      function renderProbeResult(probeKey) {
        const p = probeResults[probeKey];
        if (!p || p.loading) return null;
        const sec = ((Number(p.elapsedMs) || 0) / 1e3).toFixed(1);
        if (p.ok && p.oversized) {
          return h("div", { class: "dm-probe-box dm-probe-box-ok" }, t("dialog.probeOversized", { sec }));
        }
        if (p.ok && Number(p.count) > 0) {
          return h("div", { class: "dm-probe-box dm-probe-box-ok" }, [
            h("div", t("dialog.probeOk", { sec, count: p.count })),
            Array.isArray(p.samples) && p.samples.length ? h("div", { class: "dm-probe-samples" }, p.samples.map((s) => `「${s}」`).join(" ")) : null
          ]);
        }
        if (p.ok) {
          return h("div", { class: "dm-probe-box" }, t("dialog.probeEmpty", { sec }));
        }
        const msg = p.rateLimited ? t("dialog.probeRateLimit") : t("dialog.probeFail", { error: p.error || "error" });
        return h("div", { class: "dm-probe-box dm-probe-box-err" }, msg);
      }
      function renderStatusCard() {
        const bind = currentScopeBinding.value;
        const isDisabled = bind?.kind === "disabled";
        const isManual = bind?.kind === "candidate";
        const statusLeft = isDisabled ? [
          h("div", { class: "dm-status-row" }, [
            h(Tag, { type: "warning" }, () => t("dialog.statusDisabled"))
          ]),
          h("div", { class: "dm-status-desc" }, t("dialog.statusDisabledDesc"))
        ] : isManual ? [
          h("div", { class: "dm-status-row" }, [
            h(Tag, { type: "success" }, () => t("dialog.statusManual")),
            h(Tag, { type: "info" }, () => platformName(bind.platform, bind.platformLabel)),
            bind.episodeOffset ? h(
              Tag,
              { type: "default" },
              () => t("dialog.offsetTag", { offset: formatOffsetText(bind.episodeOffset) })
            ) : null
          ]),
          h(
            "div",
            { class: "dm-status-title" },
            `${bind.animeTitle || ""}${bind.year ? ` (${bind.year})` : ""}${bind.episodeCount ? ` · ${t("dialog.episodeCount", { count: bind.episodeCount })}` : ""}`
          )
        ] : [
          h("div", { class: "dm-status-row" }, [
            h(Tag, { type: "default" }, () => t("dialog.statusAuto"))
          ]),
          h("div", { class: "dm-status-desc" }, t("dialog.statusAutoDesc"))
        ];
        const actionButtons = [];
        if (isManual || isDisabled) {
          actionButtons.push(
            h(
              Button,
              {
                size: "small",
                loading: busyKey.value === "clear",
                disabled: Boolean(busyKey.value && busyKey.value !== "clear"),
                onClick: restoreAutoCurrentScope
              },
              () => t("dialog.restoreAuto")
            )
          );
        }
        if (!isDisabled) {
          actionButtons.push(
            h(
              Button,
              {
                size: "small",
                variant: "danger",
                loading: busyKey.value === "disable",
                disabled: Boolean(busyKey.value && busyKey.value !== "disable"),
                onClick: disableCurrentScope
              },
              () => t("dialog.disableDanmaku")
            )
          );
        }
        return h("div", { class: "dm-status-card" }, [
          h("div", { class: "dm-status-main" }, statusLeft),
          h("div", { class: "dm-status-actions" }, actionButtons)
        ]);
      }
      function renderOffsetBar() {
        if (!isSeries.value) return null;
        const sampleLocal = localEpisodes.value[0]?.episodeNumber || 1;
        const sampleRemote = sampleLocal + episodeOffset.value;
        const offsetChanged = currentScopeBinding.value?.kind === "candidate" && (Number(currentScopeBinding.value?.episodeOffset) || 0) !== episodeOffset.value;
        return h("div", { class: "dm-offset-bar" }, [
          h("div", { class: "dm-offset-left" }, [
            h("span", { class: "dm-offset-label" }, t("dialog.offsetLabel")),
            h("div", { class: "dm-offset-stepper" }, [
              h(
                Button,
                { size: "small", onClick: () => {
                  episodeOffset.value = Math.max(-1e3, episodeOffset.value - 1);
                } },
                () => "-"
              ),
              h("span", { class: "dm-offset-val" }, formatOffsetText(episodeOffset.value)),
              h(
                Button,
                { size: "small", onClick: () => {
                  episodeOffset.value = Math.min(1e3, episodeOffset.value + 1);
                } },
                () => "+"
              ),
              episodeOffset.value !== 0 ? h(
                Button,
                { size: "small", variant: "text", onClick: () => {
                  episodeOffset.value = 0;
                } },
                () => t("dialog.offsetReset")
              ) : null
            ]),
            offsetChanged ? h(
              Button,
              {
                size: "small",
                variant: "primary",
                loading: busyKey.value === "offset",
                onClick: saveOffsetForBound
              },
              () => t("dialog.offsetSave")
            ) : null
          ]),
          h(
            "span",
            { class: "dm-offset-hint" },
            sampleRemote > 0 ? t("dialog.offsetPreview", { local: sampleLocal, remote: sampleRemote }) : t("dialog.offsetPreviewInvalid", { local: sampleLocal })
          )
        ]);
      }
      function renderSeasonTab() {
        if (apiMode.value !== "dandan_v2") {
          return h("div", { class: "dm-notice" }, t("dialog.nonV2Notice", { mode: apiMode.value }));
        }
        const children = [
          h("div", { class: "dm-search-bar" }, [
            h("div", { class: "dm-search-input" }, [
              h(Input, {
                modelValue: searchKeyword.value,
                placeholder: t("dialog.searchPlaceholder"),
                clearable: true,
                disabled: searching.value,
                "onUpdate:modelValue": (val) => {
                  searchKeyword.value = val;
                },
                onEnter: () => void runSearch()
              })
            ]),
            h(
              Button,
              {
                variant: "primary",
                loading: searching.value,
                onClick: () => void runSearch()
              },
              () => t("dialog.searchBtn")
            )
          ]),
          renderOffsetBar()
        ];
        if (platforms.value.length > 1) {
          children.push(
            h("div", { class: "dm-platform-pills" }, [
              h(
                "button",
                {
                  type: "button",
                  class: ["dm-pill", selectedPlatform.value === "all" && "dm-pill-active"],
                  onClick: () => {
                    selectedPlatform.value = "all";
                  }
                },
                t("dialog.allPlatforms", { count: candidates.value.length })
              ),
              ...platforms.value.map(
                (p) => h(
                  "button",
                  {
                    key: p.id,
                    type: "button",
                    class: ["dm-pill", selectedPlatform.value === p.id && "dm-pill-active"],
                    onClick: () => {
                      selectedPlatform.value = p.id;
                    }
                  },
                  `${platformName(p.id, p.label)} (${p.count})`
                )
              )
            ])
          );
        }
        if (searching.value) {
          children.push(
            h("div", { class: "dm-center-state" }, [
              h(Loading, { width: 24, height: 24 }),
              h("span", t("dialog.searching"))
            ])
          );
          return h("div", { class: "dm-dialog" }, children);
        }
        if (searchError.value) {
          children.push(h("div", { class: "dm-probe-box dm-probe-box-err" }, searchError.value));
          return h("div", { class: "dm-dialog" }, children);
        }
        if (!visibleCandidates.value.length) {
          children.push(h("div", { class: "dm-center-state" }, t("dialog.noCandidates")));
          return h("div", { class: "dm-dialog" }, children);
        }
        children.push(
          h(
            "div",
            { class: "dm-candidate-list" },
            visibleCandidates.value.map((cand) => {
              const candKey = `${cand.platform}:${cand.animeId}`;
              const bound = isCandidateBound(cand);
              const probeState = probeResults[candKey];
              const metaParts = [];
              if (cand.year) metaParts.push(String(cand.year));
              if (cand.category) metaParts.push(cand.category);
              if (cand.episodeCount) metaParts.push(t("dialog.episodeCount", { count: cand.episodeCount }));
              return h(
                "div",
                {
                  key: candKey,
                  class: ["dm-candidate-card", bound && "dm-candidate-card-active"]
                },
                [
                  h("div", { class: "dm-candidate-top" }, [
                    h("div", { class: "dm-candidate-info" }, [
                      h("div", { class: "dm-candidate-title-row" }, [
                        h("span", { class: "dm-candidate-title" }, cand.cleanTitle || cand.rawTitle),
                        h(Tag, { type: "info" }, () => platformName(cand.platform, cand.platformLabel)),
                        bound ? h(Tag, { type: "success" }, () => t("dialog.selected")) : null
                      ]),
                      metaParts.length ? h("div", { class: "dm-candidate-meta" }, metaParts.join(" · ")) : null
                    ]),
                    h("div", { class: "dm-candidate-actions" }, [
                      h(
                        Button,
                        {
                          size: "small",
                          loading: Boolean(probeState?.loading),
                          onClick: () => void probeItem(candKey, {
                            candidate: cand,
                            targetType: isSeries.value ? "Episode" : "Movie",
                            episodeNumber: isSeries.value ? localEpisodes.value[0]?.episodeNumber || 1 : 0,
                            episodeOffset: isSeries.value ? episodeOffset.value : 0
                          })
                        },
                        () => probeState?.loading ? t("dialog.probing") : t("dialog.probe")
                      ),
                      h(
                        Button,
                        {
                          size: "small",
                          variant: bound ? "default" : "primary",
                          loading: busyKey.value === `bind:${candKey}`,
                          disabled: Boolean(busyKey.value && busyKey.value !== `bind:${candKey}`),
                          onClick: () => void bindCandidate(cand)
                        },
                        () => bound ? t("dialog.selected") : t("dialog.selectSource")
                      )
                    ])
                  ]),
                  renderProbeResult(candKey)
                ]
              );
            })
          )
        );
        return h("div", { class: "dm-dialog" }, children);
      }
      function renderEpisodeTab() {
        if (!localEpisodes.value.length) {
          return h("div", { class: "dm-center-state" }, t("dialog.epNoLocal"));
        }
        const localEp = selectedLocalEpisode.value;
        const localEpBind = localEp?.binding || null;
        const localOptions = localEpisodes.value.map((ep) => {
          const epTag = ep.binding?.kind === "episode" ? ` [${platformName(ep.binding.platform, ep.binding.platformLabel)}]` : ep.binding?.kind === "disabled" ? ` [${t("page.card.disabledShort")}]` : "";
          return {
            value: ep.id,
            label: `${t("dialog.epLabel", { num: ep.episodeNumber })}${ep.title ? ` · ${ep.title}` : ""}${epTag}`
          };
        });
        const sourceOptions = sourceCandidatePool.value.map((c) => ({
          value: c._key,
          label: `[${platformName(c.platform, c.platformLabel)}] ${c.cleanTitle || c.rawTitle} (${t("dialog.episodeCount", { count: c.episodes.length })})`
        }));
        const epStatusBadge = localEpBind?.kind === "disabled" ? h(Tag, { type: "warning" }, () => t("dialog.epStatusDisabled")) : localEpBind?.kind === "episode" ? h("div", { class: "dm-status-row" }, [
          h(Tag, { type: "success" }, () => t("dialog.epStatusManual")),
          h(Tag, { type: "info" }, () => platformName(localEpBind.platform, localEpBind.platformLabel)),
          h(
            "span",
            { class: "dm-status-desc" },
            `${localEpBind.animeTitle || ""} · ${localEpBind.episode?.title || ""}`
          )
        ]) : h(Tag, { type: "default" }, () => t("dialog.epStatusFollow"));
        const epStatusButtons = [];
        if (localEpBind) {
          epStatusButtons.push(
            h(
              Button,
              { size: "small", loading: busyKey.value === "epclear", onClick: clearSingleEpisode },
              () => t("dialog.restoreAuto")
            )
          );
        }
        if (localEpBind?.kind !== "disabled") {
          epStatusButtons.push(
            h(
              Button,
              { size: "small", variant: "danger", loading: busyKey.value === "epdisable", onClick: disableSingleEpisode },
              () => t("dialog.disableDanmaku")
            )
          );
        }
        const cand = selectedSourceCandidate.value;
        const remoteEpisodes = Array.isArray(cand?.episodes) ? cand.episodes : [];
        return h("div", { class: "dm-ep-section" }, [
          h("div", { class: "dm-ep-picker-row" }, [
            h("div", [
              h("span", { class: "dm-field-label" }, t("dialog.epSelectLocal")),
              h(Select, {
                modelValue: localEp?.id ?? null,
                options: localOptions,
                "onUpdate:modelValue": (val) => {
                  selectedLocalEpId.value = Number(val);
                }
              })
            ]),
            sourceOptions.length ? h("div", [
              h("span", { class: "dm-field-label" }, t("dialog.epSelectSource")),
              h(Select, {
                modelValue: cand?._key ?? null,
                options: sourceOptions,
                "onUpdate:modelValue": (val) => {
                  selectedSourceCandKey.value = String(val);
                }
              })
            ]) : null
          ]),
          h("div", { class: "dm-status-card" }, [
            h("div", { class: "dm-status-main" }, [epStatusBadge]),
            h("div", { class: "dm-status-actions" }, epStatusButtons)
          ]),
          !cand ? h("div", { class: "dm-center-state" }, t("dialog.epNoSource")) : h(
            "div",
            { class: "dm-ep-list" },
            remoteEpisodes.map((ep, idx) => {
              const epKey = `ep:${cand._key}:${ep.episodeId || ep.url || idx}`;
              const isBoundEp = localEpBind?.kind === "episode" && (ep.episodeId && localEpBind.episode?.episodeId === ep.episodeId || ep.url && localEpBind.episode?.url === ep.url);
              const probeState = probeResults[epKey];
              return h("div", { key: epKey }, [
                h("div", { class: ["dm-ep-row", isBoundEp && "dm-ep-row-active"] }, [
                  h("div", { class: "dm-ep-row-info" }, [
                    h(
                      "span",
                      { class: "dm-ep-row-title" },
                      ep.title || t("dialog.epLabel", { num: ep.episodeNumber || idx + 1 })
                    ),
                    h(
                      "span",
                      { class: "dm-ep-row-sub" },
                      `${ep.episodeNumber > 0 ? `#${ep.episodeNumber}` : "SP"}${ep.episodeId ? ` · ID ${ep.episodeId}` : ""}`
                    )
                  ]),
                  h("div", { class: "dm-candidate-actions" }, [
                    h(
                      Button,
                      {
                        size: "small",
                        loading: Boolean(probeState?.loading),
                        onClick: () => void probeItem(epKey, { candidate: cand, episode: ep })
                      },
                      () => probeState?.loading ? t("dialog.probing") : t("dialog.probe")
                    ),
                    h(
                      Button,
                      {
                        size: "small",
                        variant: isBoundEp ? "default" : "primary",
                        loading: busyKey.value === `epbind:${ep.episodeId || ep.url}`,
                        onClick: () => void bindSingleEpisode(cand, ep)
                      },
                      () => isBoundEp ? t("dialog.epBound") : t("dialog.epBind")
                    )
                  ])
                ]),
                renderProbeResult(epKey)
              ]);
            })
          )
        ]);
      }
      return () => {
        if (loadingDetail.value) {
          return h("div", { class: "dm-center-state" }, [
            h(Loading, { width: 24, height: 24 }),
            h("span", t("dialog.loading"))
          ]);
        }
        if (detailError.value) {
          return h("div", { class: "dm-probe-box dm-probe-box-err" }, detailError.value);
        }
        const sections = [];
        if (isSeries.value && seasons.value.length > 1) {
          sections.push(
            h(Tabs, {
              modelValue: String(activeSeasonNumber.value),
              items: seasons.value.map((s) => ({
                key: String(s.seasonNumber),
                label: `${t("dialog.seasonLabel", { season: s.seasonNumber })}${s.binding ? " ·" : ""}`
              })),
              "onUpdate:modelValue": (val) => {
                activeSeasonNumber.value = Number(val);
              }
            })
          );
        }
        sections.push(renderStatusCard());
        if (isSeries.value) {
          sections.push(
            h(Tabs, {
              modelValue: activeTab.value,
              items: [
                { key: "season", label: t("dialog.tabSeason") },
                { key: "episode", label: t("dialog.tabEpisode") }
              ],
              "onUpdate:modelValue": (val) => {
                activeTab.value = val;
              }
            })
          );
        }
        sections.push(activeTab.value === "episode" && isSeries.value ? renderEpisodeTab() : renderSeasonTab());
        return h("div", { class: "dm-dialog" }, sections);
      };
    }
  });
}
function register(ctx) {
  ctx?.ui?.registerTranslations?.(TRANSLATIONS);
  if (!ctx?.ui?.components?.PosterCard || !ctx?.media?.listMedia || !ctx?.plugin?.invoke) {
    return {};
  }
  const t = (key, params) => ctx.ui.t(key, params);
  const lang = () => ctx.ui.language?.value === "en" ? "en" : "zh";
  const platformName = (id, fallback) => {
    const label = formatPlatformLabel(id, lang());
    if (label && label !== "other") return label;
    return fallback || formatPlatformLabel("other", lang());
  };
  const { PosterCard, Button, EmptyState, Loading } = ctx.ui.components;
  const BindDialog = createDanmakuBindDialog(ctx);
  const bindingsState = ref({
    byMediaId: {},
    bySeriesId: {},
    items: [],
    loaded: false
  });
  const cursorCache = /* @__PURE__ */ new Map();
  async function refreshBindingsSnapshot() {
    try {
      const res = await ctx.plugin.invoke("listBindings");
      bindingsState.value = {
        byMediaId: res?.byMediaId || {},
        bySeriesId: res?.bySeriesId || {},
        items: Array.isArray(res?.items) ? res.items : [],
        loaded: true
      };
    } catch {
    }
    return bindingsState.value;
  }
  function summarizeMediaCardBinding(item) {
    const idKey = String(item?.id || "");
    const isSeries = String(item?.itemType) === "Series";
    if (isSeries) {
      const seriesEntry = bindingsState.value.bySeriesId[idKey];
      const seasonList = seriesEntry ? Object.values(seriesEntry.seasons || {}) : [];
      const manualSeasons = seasonList.filter((b) => b.kind === "candidate");
      const disabledSeasons = seasonList.filter((b) => b.kind === "disabled");
      const epOverrides = Number(seriesEntry?.episodeOverrides) || 0;
      if (manualSeasons.length === 1 && !disabledSeasons.length) {
        const s = manualSeasons[0];
        const pName2 = platformName(s.platform, s.platformLabel);
        return {
          manual: true,
          disabled: false,
          doneText: pName2,
          detail: `${pName2}${s.animeTitle ? ` · ${s.animeTitle}` : ""}`
        };
      }
      if (manualSeasons.length > 1) {
        return {
          manual: true,
          disabled: false,
          doneText: t("page.card.seasonsBound", { count: manualSeasons.length }),
          detail: t("page.card.seasonsBound", { count: manualSeasons.length })
        };
      }
      if (epOverrides > 0) {
        return {
          manual: true,
          disabled: false,
          doneText: t("page.card.episodesBound", { count: epOverrides }),
          detail: t("page.card.episodesBound", { count: epOverrides })
        };
      }
      if (disabledSeasons.length > 0) {
        return {
          manual: false,
          disabled: true,
          doneText: "",
          detail: t("page.card.disabled")
        };
      }
      return { manual: false, disabled: false, doneText: "", detail: t("page.card.auto") };
    }
    const bind = bindingsState.value.byMediaId[idKey];
    if (!bind) {
      return { manual: false, disabled: false, doneText: "", detail: t("page.card.auto") };
    }
    if (bind.kind === "disabled") {
      return { manual: false, disabled: true, doneText: "", detail: t("page.card.disabled") };
    }
    const pName = platformName(bind.platform, bind.platformLabel);
    return {
      manual: true,
      disabled: false,
      doneText: pName,
      detail: `${pName}${bind.animeTitle ? ` · ${bind.animeTitle}` : ""}`
    };
  }
  async function loadPageData({ keyword, page, pageSize, typeFilter, statusFilter }) {
    if (statusFilter === "manual") {
      const snap = page === 1 || !bindingsState.value.loaded ? await refreshBindingsSnapshot() : bindingsState.value;
      const idOrder = /* @__PURE__ */ new Map();
      for (const entry of snap.items) {
        const targetId = entry.scopeType === "movie" ? entry.mediaId : entry.seriesId || entry.mediaId;
        if (!(targetId > 0)) continue;
        const prev = idOrder.get(targetId) || 0;
        idOrder.set(targetId, Math.max(prev, Number(entry.updatedAt) || 0));
      }
      const sortedIds = [...idOrder.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
      const loadedItems = (await Promise.all(
        sortedIds.map(async (id) => {
          try {
            return await ctx.media.getMedia(id);
          } catch {
            return null;
          }
        })
      )).filter(Boolean);
      const kw = String(keyword || "").trim().toLowerCase();
      const filtered = loadedItems.filter((item) => {
        if (typeFilter === "Movie" && item.itemType !== "Movie") return false;
        if (typeFilter === "Series" && item.itemType !== "Series") return false;
        if (kw) {
          const hay = `${item.title || ""} ${item.originalTitle || ""}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      });
      const start = (page - 1) * pageSize;
      const slice = filtered.slice(start, start + pageSize);
      return {
        items: slice,
        total: filtered.length,
        hasMore: start + slice.length < filtered.length
      };
    }
    const queryKey = JSON.stringify({ keyword: keyword || "", typeFilter });
    if (page <= 1) {
      cursorCache.set(queryKey, { pages: /* @__PURE__ */ new Map() });
      await refreshBindingsSnapshot();
    }
    const state = cursorCache.get(queryKey) || { pages: /* @__PURE__ */ new Map() };
    const prevCursor = page > 1 ? state.pages.get(page - 1) : null;
    if (page > 1 && (!prevCursor || !prevCursor.nextCursor)) {
      return { items: [], hasMore: false };
    }
    const itemTypes = typeFilter === "Movie" ? ["Movie"] : typeFilter === "Series" ? ["Series"] : ["Movie", "Series"];
    const resp = await ctx.media.listMedia({
      itemTypes,
      keyword: String(keyword || "").trim() || void 0,
      afterId: prevCursor?.nextCursor || void 0,
      maxId: prevCursor?.maxId || void 0,
      limit: pageSize
    });
    state.pages.set(page, {
      nextCursor: resp?.nextCursor || null,
      maxId: resp?.maxId || 0
    });
    cursorCache.set(queryKey, state);
    return {
      items: Array.isArray(resp?.items) ? resp.items : [],
      hasMore: Boolean(resp?.hasMore && resp?.nextCursor)
    };
  }
  const DanmakuSourcesPage = defineComponent({
    name: "DanmakuSourcesPage",
    props: {
      isMobile: { type: Boolean, default: false }
    },
    setup(props) {
      const PAGE_SIZE = 30;
      const keyword = ref("");
      const typeFilter = ref("all");
      const statusFilter = ref("all");
      const items = ref([]);
      const loading = ref(false);
      const loadingMore = ref(false);
      const errorText = ref("");
      const hasMore = ref(false);
      const sentinelRef = ref(null);
      let nextPage = 1;
      let reqSeq = 0;
      let searchTimer = null;
      let observer = null;
      const manualCount = computed(() => {
        const ids = /* @__PURE__ */ new Set();
        for (const entry of bindingsState.value.items) {
          const targetId = entry.scopeType === "movie" ? entry.mediaId : entry.seriesId || entry.mediaId;
          if (targetId > 0) ids.add(targetId);
        }
        return ids.size;
      });
      async function fetchList(append = false) {
        const seq = ++reqSeq;
        if (append) {
          if (loading.value || loadingMore.value || !hasMore.value) return;
          loadingMore.value = true;
        } else {
          nextPage = 1;
          loading.value = true;
          errorText.value = "";
        }
        try {
          const res = await loadPageData({
            keyword: keyword.value,
            page: nextPage,
            pageSize: PAGE_SIZE,
            typeFilter: typeFilter.value,
            statusFilter: statusFilter.value
          });
          if (seq !== reqSeq) return;
          const incoming = Array.isArray(res?.items) ? res.items : [];
          items.value = append ? [...items.value, ...incoming] : incoming;
          hasMore.value = Boolean(res?.hasMore);
          nextPage += 1;
        } catch (err) {
          if (seq !== reqSeq) return;
          errorText.value = String(err?.message || err);
          if (!append) items.value = [];
        } finally {
          if (seq === reqSeq) {
            loading.value = false;
            loadingMore.value = false;
          }
        }
      }
      function onKeywordInput(e) {
        keyword.value = e.target.value;
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          searchTimer = null;
          void fetchList(false);
        }, 260);
      }
      function clearKeyword() {
        keyword.value = "";
        if (searchTimer) {
          clearTimeout(searchTimer);
          searchTimer = null;
        }
        void fetchList(false);
      }
      function selectType(val) {
        if (typeFilter.value === val) return;
        typeFilter.value = val;
        void fetchList(false);
      }
      function selectStatus(val) {
        if (statusFilter.value === val) return;
        statusFilter.value = val;
        void fetchList(false);
      }
      function openBindDialog(media) {
        ctx.ui.openDialog({
          title: t("dialog.title", { title: media.title || "" }),
          component: BindDialog,
          props: {
            media,
            onChanged: async () => {
              await refreshBindingsSnapshot();
              if (statusFilter.value === "manual") {
                await fetchList(false);
              }
            }
          }
        });
      }
      function setupObserver() {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (typeof IntersectionObserver === "undefined" || !sentinelRef.value) return;
        observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting) && hasMore.value && !loading.value && !loadingMore.value) {
              void fetchList(true);
            }
          },
          { rootMargin: "240px" }
        );
        observer.observe(sentinelRef.value);
      }
      watch(sentinelRef, () => {
        setupObserver();
      });
      onMounted(() => {
        void fetchList(false);
      });
      onBeforeUnmount(() => {
        if (searchTimer) clearTimeout(searchTimer);
        if (observer) observer.disconnect();
      });
      return () => {
        const typeOptions = [
          { value: "all", label: t("page.filter.typeAll") },
          { value: "Movie", label: t("page.filter.typeMovie") },
          { value: "Series", label: t("page.filter.typeSeries") }
        ];
        const statusOptions = [
          { value: "all", label: t("page.filter.statusAll") },
          { value: "manual", label: t("page.filter.statusManual"), count: manualCount.value }
        ];
        const toolbar = h("div", { class: "dm-toolbar" }, [
          h("div", { class: "dm-toolbar-search" }, [
            h("input", {
              class: "dm-toolbar-input",
              type: "text",
              inputmode: "search",
              value: keyword.value,
              placeholder: t("page.searchPlaceholder"),
              onInput: onKeywordInput
            }),
            keyword.value ? h(
              "button",
              {
                type: "button",
                class: "dm-toolbar-clear",
                "aria-label": "clear",
                onClick: clearKeyword
              },
              "×"
            ) : null
          ]),
          h(
            "div",
            { class: "dm-segmented" },
            typeOptions.map(
              (opt) => h(
                "button",
                {
                  key: opt.value,
                  type: "button",
                  class: ["dm-seg-btn", typeFilter.value === opt.value && "dm-seg-btn-active"],
                  onClick: () => selectType(opt.value)
                },
                opt.label
              )
            )
          ),
          h(
            "div",
            { class: "dm-segmented" },
            statusOptions.map(
              (opt) => h(
                "button",
                {
                  key: opt.value,
                  type: "button",
                  class: ["dm-seg-btn", statusFilter.value === opt.value && "dm-seg-btn-active"],
                  onClick: () => selectStatus(opt.value)
                },
                [
                  h("span", opt.label),
                  opt.count > 0 ? h("span", { class: "dm-seg-count" }, String(opt.count)) : null
                ]
              )
            )
          )
        ]);
        let content = null;
        if (loading.value && !items.value.length) {
          content = h("div", { class: "dm-center-state" }, [h(Loading, { width: 24, height: 24 })]);
        } else if (errorText.value && !items.value.length) {
          content = h("div", { class: "dm-center-state" }, [
            h("span", errorText.value),
            h(Button, { size: "small", onClick: () => void fetchList(false) }, () => t("dialog.searchBtn"))
          ]);
        } else if (!items.value.length) {
          content = EmptyState ? h(EmptyState, {
            title: statusFilter.value === "manual" ? t("page.emptyManual") : t("page.empty")
          }) : h("div", { class: "dm-center-state" }, statusFilter.value === "manual" ? t("page.emptyManual") : t("page.empty"));
        } else {
          content = h("div", { class: "dm-poster-grid" }, items.value.map((media) => {
            const isSeries = String(media.itemType) === "Series";
            const info = summarizeMediaCardBinding(media);
            const year = Number(media.productionYear) || (String(media.releaseDate || "").slice(0, 4) || "");
            const subtitle = [year, info.detail].filter(Boolean).join(" · ");
            const badge = info.disabled ? t("page.card.disabledShort") : isSeries ? t("page.card.series") : t("page.card.movie");
            return h("div", { key: media.id, class: "dm-grid-cell" }, [
              h(PosterCard, {
                title: media.title || "",
                subtitle,
                poster: media.poster || "",
                badge,
                done: info.manual,
                doneText: info.doneText,
                onClick: () => openBindDialog(media)
              })
            ]);
          }));
        }
        const footer = items.value.length && (hasMore.value || loadingMore.value) ? h("div", { class: "dm-footer-loader" }, [
          loadingMore.value ? h(Loading, { width: 20, height: 20 }) : h("div", { ref: sentinelRef, class: "dm-sentinel", "aria-hidden": "true" })
        ]) : null;
        return h("div", { class: ["dm-page", props.isMobile && "dm-page-mobile"] }, [toolbar, content, footer]);
      };
    }
  });
  DanmakuSourcesPage._loadPageData = loadPageData;
  return {
    page: {
      label: t("page.label"),
      title: t("page.title"),
      icon: "movie",
      toolbarActions: [
        {
          label: t("page.openSettings"),
          onClick: () => ctx.navigation?.openPluginSettings?.()
        }
      ],
      component: DanmakuSourcesPage
    }
  };
}
var frontend_default = register;
export {
  TRANSLATIONS,
  frontend_default as default,
  register
};
