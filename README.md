# 一起等你 · 孕期日历

一个无需后端的中文孕期日历：手机端通过今日、日历、计划和记录四个入口查看内容。默认显示上海时间当天的孕周及重要节点；日历直接标注复查参考日、筛查窗口起止及自定义提醒，不把跨多天的检查窗口重复显示为每天的提醒。也可记录自定义提醒，并下载可导入手机的 `.ics` 日历。09:00 是日历提醒时间，不代表医院预约。

页面默认将 2026 年 11 月 28 日的“早孕 40 天”视作孕 5 周 + 5 天，以 40 周推算暂估预产期为 2027 年 7 月 26 日。临床核定的孕周及预产期可能不同，页面可调整预产期。涉及早孕复查、肌瘤及卵巢包块的具体安排应由产科医生制定。

调整、完成状态和新增事项保存在当前浏览器的 `localStorage`；清理浏览器数据可能丢失，不会自动跨设备同步。仓库及页面为公开内容，不放姓名、就诊号等身份信息。页面中的检查摘要和默认日期也可被公开访问。

## 本地运行和检查

```sh
npm test
npm start
```

在浏览器打开 `http://localhost:4173`。项目是静态页面，可直接通过 GitHub Pages 从 `main` 分支发布。

## 正式版与 Beta

正式入口：https://treedy2020.github.io/pregnancy-daily/

Beta 入口：https://treedy2020.github.io/pregnancy-daily/beta/

两版都有今日、日历、计划和记录，以及轻量 SVG 手绘装饰。正式版没有 Beta 标识；Beta 的页面、安装名称、图标和导出日历带有 Beta 标识。

| 配置 | 正式版 | Beta |
| --- | --- | --- |
| manifest id / start_url / scope | `/pregnancy-daily/` | `/pregnancy-daily/beta/` |
| service worker | `/pregnancy-daily/sw.js` | `/pregnancy-daily/beta/sw.js` |
| worker scope | `/pregnancy-daily/` | `/pregnancy-daily/beta/` |
| 缓存前缀 | `pregnancy-daily-prod-` | `pregnancy-daily-beta-` |
| localStorage 键 | `together-pregnancy-v1` | `together-pregnancy-beta-v1` |

正式 worker 的 scope 覆盖子目录，因此 fetch 处理明确跳过 `/beta` 和 `/beta/` 下的请求；Beta worker 只处理自身 scope 内的请求。更新时只删除本环境的旧缓存。两版记录逻辑上分开保存，但仍属同源页面，不是安全隔离边界。

根目录维护正式版，`beta/` 是可独立修改的静态副本。实验只修改 `beta/`；将验证过的功能发布到正式版时，明确同步相关文件，保留各自的页面标识、manifest、图标、资源版本和 worker 缓存前缀。修改任一版离线资源时，同时更新该版 HTML、app 模块引用与 worker 的资源版本和缓存版本，防止旧离线资源残留。

为本地验证真实 Pages 路径，在父目录运行：

```sh
python3 -m http.server 4174 --bind 127.0.0.1 --directory /home/simonlong/Project
```

打开 `http://127.0.0.1:4174/pregnancy-daily/` 和其 `beta/` 子路径。安装后首次联网加载完成即可离线使用；日历系统提醒需自行导入 `.ics`。

`npm test` 检查日期规则、两版安装路径、图标尺寸、worker 跨环境请求排除及旧缓存清理。另有可选的真实浏览器检查，使用环境中已有的 Playwright / Chromium，无需增加应用依赖：

```sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-pwa.cjs
# 已发布后，可使用同一检查验证线上：
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-pwa.cjs https://treedy2020.github.io/pregnancy-daily/
```

该脚本在新的临时浏览器空间内验证两版页面、manifest、实际 worker 控制范围、缓存、四个入口、重要日期、自定义记录隔离、日历导出与离线刷新，不改变现有浏览器中的记录。

iPhone 使用 Safari 分享菜单中的“添加到主屏幕”，Android 使用 Chrome 的安装菜单。Beta 需从 Beta URL 单独安装。已有正式桌面入口可继续使用；若系统保留旧名称或旧图标，删除桌面入口后重新添加，不要清理浏览器站点数据，以免丢失本机记录。
