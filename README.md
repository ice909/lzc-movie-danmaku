# 懒猫影视实时弹幕插件 (`danmaku`)

基于 `lzc-movie` v2 实时弹幕架构（`contributes.serve` + `playback: "danmaku"`）：

- **免入库、零后台任务、零界面冗余**：安装并配置弹幕服务地址即可生效，播放视频时由宿主签发 `/s/plugins/danmaku/comments?mediaId=...` 链接，播放器按需实时拉取。
- **自动缓存**：剧集检索结果在插件缓存中保留 6 小时（连续追剧免重复搜索，上游临时 ID 失效自动自愈）；弹幕响应由宿主自动缓存 6 小时，修改插件设置后自动失效。
- **多协议兼容**：支持 `danmu_api`、`misaka_danmu_server`、弹弹play OpenAPI v2、DPlayer v3、DMKU (`?ac=dm`) 以及自定义 URL 模板，统一归一化为标准弹弹play JSON 格式返回给播放器。

## 开发与构建

```bash
npm run build   # 校验 plugin.json 并构建 dist/backend.js 与 dist/frontend.mjs
npm test        # 构建并运行单元测试
npm run pack    # 打包 danmaku-2.0.5.zip
```
