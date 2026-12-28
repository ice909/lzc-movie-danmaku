// src/frontend.mjs
var TRANSLATIONS = {
  zh: {
    "manifest.name": "弹幕",
    "manifest.description": "播放时实时匹配并拉取弹幕，支持 danmu_api、misaka_danmu_server、弹弹play v2、DPlayer、DMKU 及自定义 URL 模板，免入库开箱即用。",
    "uninstall.dataDescription": "弹幕服务配置、缓存数据",
    "settings.serviceUrl.label": "弹幕服务地址",
    "settings.serviceUrl.placeholder": "https://danmu.example.com/token",
    "settings.serviceUrl.description": "默认使用公共弹幕服务，建议在懒猫应用商店安装「LogVar API」后，替换为自己的服务地址以获得更稳定体验。"
  },
  en: {
    "manifest.name": "Danmaku",
    "manifest.description": "Match and fetch danmaku in real time during playback. Supports danmu_api, misaka_danmu_server, Dandanplay v2, DPlayer, DMKU, and custom URL templates—ready to use without library import.",
    "uninstall.dataDescription": "danmaku service settings, cached data",
    "settings.serviceUrl.label": "Danmaku Server URL",
    "settings.serviceUrl.placeholder": "https://danmu.example.com/token",
    "settings.serviceUrl.description": 'Uses the default public danmaku service. For better stability, install "LogVar API" from the LazyCat App Store and switch to your own server URL.'
  }
};
function register(ctx) {
  ctx?.ui?.registerTranslations?.(TRANSLATIONS);
  return {};
}
var frontend_default = register;
export {
  TRANSLATIONS,
  frontend_default as default,
  register
};
