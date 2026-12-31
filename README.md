# 懒猫影视实时弹幕插件 (`danmaku`)

基于 `lzc-movie` v2 实时弹幕架构（`contributes.serve` + `playbackTracks`），默认开箱即用，同时提供可选的手动换源工作台：

- **默认全自动、零打扰**：未手动指定弹幕源的影片，播放时仍由宿主签发 `/s/plugins/danmaku/comments?mediaId=...` 按需实时自动匹配；剧集搜索缓存 6 小时，上游临时 ID 失效自动自愈。
- **可选手动指定弹幕源**：在侧栏「弹幕」页面可提前为任意电影或剧集（按季 / 单集）改关键词重搜、按平台筛选（哔哩哔哩 / 腾讯视频 / 爱奇艺 / 优酷 / 芒果TV 等）、试拉检测弹幕条数与样例、调整集数偏移或禁用本片弹幕，并随时一键恢复自动匹配。
- **多协议兼容**：支持 `danmu_api`、`misaka_danmu_server`、弹弹play OpenAPI v2、DPlayer v3、DMKU (`?ac=dm`) 以及自定义 URL 模板，统一归一化为标准弹弹play JSON 格式返回给播放器。

## 开发与构建

```bash
npm run build   # 校验 plugin.json 并构建 dist/backend.js、dist/frontend.mjs 与 dist/style.css
npm test        # 构建并运行单元测试
npm run pack    # 打包 danmaku-2.1.1.zip
```
