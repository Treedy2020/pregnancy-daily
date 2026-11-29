# 一起等你 · 孕期日历

一个无需后端的中文孕期日历：手机端通过今日、日历、计划和记录四个入口查看内容。默认显示上海时间当天的孕周及重要节点；日历直接标注复查参考日、筛查窗口起止及自定义提醒，不把跨多天的检查窗口重复显示为每天的提醒。也可记录自定义提醒，并下载可导入手机的 `.ics` 日历。09:00 是日历提醒时间，不代表医院预约。

页面默认将 2026 年 11 月 28 日的“早孕 40 天”视作孕 5 周 + 5 天，以 40 周推算暂估预产期为 2027 年 7 月 26 日。临床核定的孕周及预产期可能不同，页面可调整预产期。涉及早孕复查、肌瘤及卵巢包块的具体安排应由产科医生制定。

调整、完成状态、新增事项和素材摘要保存在当前浏览器的 `localStorage`；可选图片附件保存在本机 `IndexedDB`；清理浏览器数据可能丢失，不会自动跨设备同步。仓库及页面为公开内容，不放姓名、就诊号等身份信息。页面中的检查摘要和默认日期也可被公开访问。

## 今日重要素材与手绘视觉

在“记录 → 插入检查材料 / 今日素材”填写日期、时间、类型和摘要，可选一张 JPG / PNG / WebP 图片（最多 8 MB）。图片仅存本机，默认收起，主动点击才展示；不上传，不保存或展示所选文件名，不随 `.ics` 导出。建议选择前遮挡原图中的姓名、门诊号等个人信息。无图片也能保存摘要。素材会出现在“今日”、全部记录及日历选中日期的详情中；日历以“重要素材”标注日期，不新增医疗提醒。

默认检查材料包含 2026-11-17 的早期 HCG 检查记录（174.00 mIU/mL）、2026-11-20 17:08 的早期 HCG 复查记录（944.00 mIU/mL），均保留原报告的“上升”标记，不据此计算翻倍或作医疗判断。另有 2026-11-28 14:11 的超声检查摘要：早孕40天；子宫浆膜下肌瘤；左卵巢内单房囊性包块（O-RADS 2类）；右侧卵巢未见明显异常（O-RADS 1类）。只呈现摘要及“按医生建议复查/咨询”的提示，未放入原始报告照片或身份信息。三条摘要可在“今日”的折叠时间线、“记录”的日期排序列表及日历对应日期详情查看。可以移除示例；移除后不会在刷新时恢复。升级通过本环境 localStorage 中的 `seededRecordIds` 一次性补入新增 HCG，保留旧记录、已移除的超声示例、预产期、提醒和完成状态。私有原图位于被 `.gitignore` 排除的 `.private/`，不提交、不随 Pages 发布；公开代码只有去除身份与医院门户信息后的文字摘要，附件仍必须由用户本地选择。

日历下方提供可展开的“阶段调养 / 缓解建议”，今日有直达入口。按所选日期和预产期计算孕早期（0–13 周 + 6 天）、孕中期（14–27 周 + 6 天）、孕晚期（28–39 周 + 6 天）的日期范围；默认预产期下孕早期为 2026-10-19 至 2027-01-24。预产期调整会移动范围；孕期开始前与预产期及之后不显示阶段卡片。同阶段保留展开状态，切换阶段恢复折叠。

建议覆盖乳房胀痛、牙痛 / 口腔不适、恶心、疲劳、腹部轻微牵拉感、情绪 / 睡眠，以简短日常照顾内容呈现，提醒牙痛时咨询牙医 / 产科确认用药治疗，严重或持续腹痛、出血、发热等及时就医。建议不构成诊断，不新增每日重复提醒，也不导出到 `.ics`。两版分别缓存 `care.js`，继续保留原有 PWA 与本机附件隔离。

首页打开默认以“今天”为主：日期、孕周、孕期第几天、居中的成长手绘与一条关注提示。关注优先显示这一天未完成的提醒；完成后显示休息提示，无节点时显示阶段照顾提示。提醒内容排在素材前；饭点设置折叠，展开仍可使用原有网页提醒与日历导出。四个入口、素材及图片存储、预产期设置均保留。

所有应用图标和装饰使用自制 SVG 或 CSS 线条，无 emoji 图标。首页核心是一个自制 inline SVG：抽象妈妈腹部、托腹的手、成长圈、小芽 / 宝宝线稿与手写圈注。`growth.js` 根据所选日期和预产期计算状态，腹部、圈层与线稿大小按孕期天数渐变，预产期后停止放大。7 个状态采用孕期开始前、0–3 周 + 6 天、4–13 周 + 6 天、14–27 周 + 6 天、28–36 周 + 6 天、37–39 周 + 6 天及预产期与之后；14 周前用抽象小芽，之后用宝宝线稿，纸色和短句也随阶段变化。孕 0 周 + 0 天显示“孕期第 1 天”，仅按孕周计数，不代表受孕或胚胎实际年龄；更改预产期同步重新计算。插画不代表实际腹围、发育情况或出生状态，不构成医疗判断。

SVG `pathLength` 配合 CSS 进行一次轻量描线，分组仅有 8 秒呼吸（缩放 1.012）和 9 秒漂浮（2 px），没有逐帧 JavaScript 或新增依赖。`prefers-reduced-motion: reduce` 下完整静止显示；首次加载及运行中切换均生效。无 Lottie / Rive。

## 狮子座宝宝小心愿与暖色启动画面

预产期旁显示“狮子座宝宝小心愿 · 足月优先”，日历下方有手绘小狮子目标卡片。卡片明确“希望健康、尽量足孕足月，按医生建议随访，以母婴安全为准”。常见狮子座日期采用预产期当年的 7 月 23 日–8 月 22 日，仅作心愿参考；调整预产期会同步更新年份与区间说明。预产期在区间内也只是估算，不预测出生日期；区间外显示“也没关系，每一天到来的你都值得期待”。明确不为星座推迟或改变检查、治疗和分娩安排，不新增医疗提醒或导出星座日历事件。

两版统一 HTML `theme-color`、manifest `theme_color` / `background_color`、根元素及 body 背景为暖奶油色 `#fffaf3`，声明 `color-scheme: light`，保留 iOS `apple-mobile-web-app-status-bar-style: default`，配合 `viewport-fit=cover` 和安全区留白。HTML 内联首帧背景使外部 CSS / JS 尚未加载时也保持浅色；夜间系统偏好下页面仍为浅色。原深紫背景的 SVG 图标改成暖纸色，重新导出四种 PNG 图标。

为 11 组常见 iPhone 逻辑屏幕尺寸与像素比例提供横竖屏共 22 张 `apple-touch-startup-image`，每版使用自己的手绘图标，Beta 保留图标 BETA 标识；所有启动图为不透明暖纸色 PNG，纳入各自离线缓存。`scripts/generate-launch.cjs` 用已有 Playwright / Chromium 将仓库 SVG 导出为图标和启动图，可重复执行，不增加应用依赖。两版 HTML、模块引用、worker 资源与缓存均升级为 `20261128-prod8` / `20261128-beta8`，保留记录、附件、提醒与环境隔离。

小狮子使用自制 inline SVG，鬃毛轻量描线；目标标题、今日手绘旁文案采用系统楷体 / 手写字体候选，纸片边框与圈注保持不规则线条。首页成长手绘采用克制的漂浮与呼吸；所有描线在 `prefers-reduced-motion: reduce` 下完整静止显示，无 emoji 或新增动画运行时。

自动检查不能代替 iPhone 真机的主屏幕启动与锁屏恢复验证。iOS 可能保留安装时的图标 / 启动画面；若更新后仍显示旧画面，先联网打开，再移除桌面入口并重新添加，保留浏览器站点数据以保护本机记录。未覆盖屏幕尺寸由系统自行处理。

## 手写动效与交互

两版使用同一 `motion.js` 和 CSS 交互样式。主要按钮、顶部预产期设置、四个入口、日期与月份选择、计划分页、展开/收起、插入素材、保存记录、饭点设置及正式/Beta 链接均有轻量反馈。选中入口与日期有不规则手绘圈注；SVG 图标重新描线；按钮柔和按压、回弹；页面、表单与状态文字像纸片滑入。展开保留原生 `details` 与键盘操作，收起用 140 ms 淡出，快速再次点击可反向展开。

妈妈/宝宝仍是首页中心。日期或预产期变化时，旧 SVG 作为无 ID、`aria-hidden` 的装饰副本与新状态交叠淡入 300 ms，随后移除；保留七阶段、孕期日数、呼吸与成长圈。交互主要为 140–300 ms，统一 cubic-bezier 与小幅回弹；只移动 transform / opacity / SVG stroke，不逐帧计算布局，无 Lottie、Rive 或新增依赖。再次操作会取消旧动画并接续当前视觉状态。

`prefers-reduced-motion` 的 CSS 首帧兜底与运行时 `.reduced-motion` 同时生效：关闭动态描线、漂浮、按压和过渡，显示完整线条，并取消正在执行的原生动画；恢复系统偏好后可重新交互。正式与 Beta 的本机数据、缓存、安装图标和启动背景继续独立，动效模块纳入各自离线缓存（prod8 / beta8）。

`tests/motion.test.js` 检查动效资源、减少动态效果、主要入口及离线资源；`scripts/verify-motion.cjs` 用隔离浏览器验证真实动画、快速切换/反向收起、键盘展开、素材保存、饭点设置与下载、孕期图形过渡、运行中减少动态效果、恢复偏好、页面宽度与离线记录，并收集浏览器异常、控制台错误和 HTTP 错误。可分别对本地与线上运行：

```sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-motion.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-motion.cjs https://treedy2020.github.io/pregnancy-daily/
```

浏览器脚本验证不代替 iPhone 真机的帧率与触感体验。

## 饭点提醒与 iPhone 日历

“今日 → 饭点提醒”增加“发送测试通知”：独立于每日开关和勾选的三餐，点击后先申请权限，授权后立即优先使用本环境 service worker 的 `showNotification`，不可用时回退到 `new Notification`。测试不会改写每日发送日期或检查记录；正式 / Beta 的测试通知 tag 分开，worker 点击仍打开或聚焦对应首页。页面显示“未询问 / 已允许 / 已拒绝 / 当前环境不支持”，拒绝、取消、申请失败或发送失败均提供系统设置、主屏幕安装及日历替代方案。成功提示只确认通知已提交给浏览器，实际横幅还受系统通知与专注模式影响。按钮沿用手绘按压和状态纸片反馈，减少动态效果时静止。

“今日”提供饭点提醒卡片，早餐 09:00、午餐 12:00、晚餐 18:00 按手机当地时间分别勾选。网页提醒默认关闭，用户启用或点击授权按钮时才申请 Notification 权限；未支持、拒绝、关闭授权弹窗或通知发送失败时，页面提示使用系统日历。页面打开且可运行时每 15 秒检查当前分钟，优先通过本环境 service worker 的 `showNotification` 发通知，桌面浏览器可回退到 Notification 构造器。每餐每天发送后记录日期，避免正常重复检查再次通知，不补发错过的饭点。通知点击只聚焦或打开对应正式 / Beta 首页。

**网页提醒需要打开应用并保持可运行。** iOS 16.4 及以上的主屏幕 PWA 支持 Web Push，但通常需要服务端推送、推送订阅和用户授权。本站是静态 GitHub Pages，无后端、未接入 Web Push；Notification 和 service worker 本身不能像原生 App 一样保证应用关闭、后台挂起或系统休眠后每天定时本地通知。授权也不能改变这一限制。

更稳定的方案是“下载系统日历提醒”：选择从明天起 90、180（默认）或 280 天，导出勾选的三餐。每餐一个事件，以浮动当地时间 `DTSTART`、`RRULE:FREQ=DAILY;COUNT=…` 和到点 `VALARM` 重复。可直接导入支持的日历；iPhone Safari 没有导入入口时，可把“文件”中的 `.ics` 分享给自己的邮件，在 iPhone 邮件打开附件并添加到日历；也可用 Mac 日历导入后通过 iCloud 同步。检查系统日历通知权限及事件提醒后，由系统日历负责通知，关闭 PWA 也更可靠；实际通知仍受系统设置影响。

建议使用单独的“饭点提醒”日历，停用时删除该日历。网页开关不会取消已经导入的事件；重复导入或同时开启网页和日历可能造成重复提醒。日历不含检查记录或附件。

设置及每日发送日期使用独立 localStorage 键：正式版 `pregnancy-daily-prod-meals-v1`，Beta `pregnancy-daily-beta-meals-v1`；不改写记录存储。两版通知 tag、日历 UID、日历名称及文件名分别区分环境，新增模块各自在自己的离线缓存内。通知权限仍由浏览器 / 系统管理，不保证两版权限分别授予。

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
| IndexedDB 图片库 | `pregnancy-daily-prod-materials-v1` | `pregnancy-daily-beta-materials-v1` |

正式 worker 的 scope 覆盖子目录，因此 fetch 处理明确跳过 `/beta` 和 `/beta/` 下的请求；Beta worker 只处理自身 scope 内的请求。更新时只删除本环境的旧缓存。两版记录逻辑上分开保存，但仍属同源页面，不是安全隔离边界。

根目录维护正式版，`beta/` 是可独立修改的静态副本。实验只修改 `beta/`；将验证过的功能发布到正式版时，明确同步相关文件，保留各自的页面标识、manifest、图标、资源版本和 worker 缓存前缀。修改任一版离线资源时，同时更新该版 HTML、app 模块引用与 worker 的资源版本和缓存版本，防止旧离线资源残留。

为本地验证真实 Pages 路径，在父目录运行：

```sh
python3 -m http.server 4174 --bind 127.0.0.1 --directory /home/simonlong/Project
```

打开 `http://127.0.0.1:4174/pregnancy-daily/` 和其 `beta/` 子路径。安装后首次联网加载完成即可离线使用；日历系统提醒需自行导入 `.ics`。

`npm test` 检查日期规则、两版安装路径、图标尺寸、worker 跨环境请求排除及旧缓存清理。另有可选的真实浏览器检查，使用环境中已有的 Playwright / Chromium，无需增加应用依赖：

```sh
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-home.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-launch.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-pwa.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-materials.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-care.cjs
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-meals.cjs
# 重新导出手绘图标与启动图（更新素材时执行）：
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/generate-launch.cjs
# 已发布后，可使用同一检查验证线上：
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-home.cjs https://treedy2020.github.io/pregnancy-daily/
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-launch.cjs https://treedy2020.github.io/pregnancy-daily/
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-pwa.cjs https://treedy2020.github.io/pregnancy-daily/
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-materials.cjs https://treedy2020.github.io/pregnancy-daily/
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-care.cjs https://treedy2020.github.io/pregnancy-daily/
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-meals.cjs https://treedy2020.github.io/pregnancy-daily/
```

`verify-home.cjs` 检查两版首页文字密度、320 px 首屏关注提示、7 个阶段边界、日期与预产期改变后的图形差异、完成提醒后的提示、运行中及重载后的 reduced motion、5 种宽度、离线成长状态及四个入口。其他脚本在新的临时浏览器空间内验证两版页面、manifest、实际 worker 控制范围、缓存、四个入口、重要日期、自定义记录隔离、日历导出与离线刷新，不改变现有浏览器中的记录。阶段建议脚本验证 HCG 的四个查看入口、六类建议、阶段边界、旧版记录迁移与移除状态、离线查看及两版默认记录隔离。素材脚本额外验证旧数据迁移、摘要文本安全、图片大小/格式及存储失败、附件隔离、离线读取与删除、减少动态效果和 320 / 360 / 720 / 1280 px 页面宽度。

饭点脚本验证两版测试按钮、用户手势内授权、四种权限文案、拒绝/取消/申请失败、worker 优先与构造器回退、发送失败说明、reduced-motion，以及三餐真实前台计时逻辑（模拟时钟与通知 API）、当天去重、不支持通知时的回退、两版独立开关与周期、ICS 内容及离线下载、原检查记录保留和四种屏幕宽度。单元测试补充拒绝 / 取消 / 失败的权限处理、iOS 通知构造器失败回退、日历跨年日期、当地时间及有限重复、UTF-8 折行和通知点击环境隔离。这些自动检查不替代 iPhone 真机的通知授权、系统日历导入及到点展示验证。

iPhone 使用 Safari 分享菜单中的“添加到主屏幕”，Android 使用 Chrome 的安装菜单。Beta 需从 Beta URL 单独安装。已有正式桌面入口可继续使用；若系统保留旧名称或旧图标，删除桌面入口后重新添加，不要清理浏览器站点数据，以免丢失本机记录。

## 产检时间表参考

按用户提供的时间表整理文字节点：5–8 周早孕检查、12 周建档 / NT（保留 NT 常见 11–13+6 周窗口）、16 周唐筛（15–20+6 周窗口）、20–24 周四维 / 大排畸、24 周糖耐、28–32 周小排畸、30 / 32 / 34 / 36 / 37 周产检，以及 38–41 周每周参考节点。糖耐以 24 周为提醒节点，并说明常见检查安排在 24–28 周；每周节点有限列至 41 周，不代表可等待到该日，超过预产期的检查频率及分娩安排由产科决定。

今日、计划、日历只在关键参考日期标记，窗口内的普通日期可展开“窗口内产检参考”，不会每天重复提醒。详情展示检查项目、目的、空腹参考及注意事项；ICS 每项仅导出一个参考提醒，带完整说明与“仅供参考，具体以产科医生/医院安排为准”。空腹、饮水、憋尿、运动、进食和内诊均需结合实际项目与医院安排确认。更改预产期会移动孕周节点，已有早孕复查、完成状态、自定义事项及素材保持原逻辑。

公开应用仅含通用时间表文字，不引用或复制私有原图、图片路径、图片哈希或身份信息。`.private/` 持续被 Git 忽略。两版离线资源更新为 prod9 / beta9，并保留独立数据和缓存。`tests/prenatal.test.js` 与 `scripts/verify-prenatal.cjs` 检查节点、参考准备、免责声明、日期范围详情、计划、ICS、原图排除及两版离线查看。

## PWA 版本发现与更新

正式版 `/version.json` 与 Beta `/beta/version.json` 分别包含 `version`、`build`、`commit`、`updatedAt`、`environment`。页面联网打开、恢复到前台（检查间隔至少 30 秒）、恢复网络及前台每 5 分钟会检查自己的版本，底部始终提供“检查更新”。发现新版本或等待中的 worker 后，显示“有新版本啦，更新后本机记录会保留”；Beta 使用自己的版本和 Beta 提示。

“立即更新”会检查 SW、等待安装完成、确认 worker 的环境及 build，再发送 `SKIP_WAITING`。接管后，仅主动点击的页面刷新；其他已打开页面提示新版就绪，不强制刷新。预产期、提醒、素材表单有未保存输入，或图片仍在保存时，暂缓更新并提示先保存；失败的素材保存仍保护草稿。未点击时，新 worker 可在旧页面都关闭后自然激活；下次联网打开通过 network-first 尽量获取新版 HTML。

SW 使用各环境独立的版本缓存；导航和 HTML 网络优先，网络失败或非成功状态回退离线首页；`version.json` 不写入 CacheStorage，并以 `cache: no-store` 请求。激活只删除本环境过期的应用缓存并 `clients.claim()`，不清理 localStorage、IndexedDB、记录、附件、预产期或饭点设置。

**iOS PWA 可能延迟后台更新，不能保证后台静默即时更新。** 自动检查依赖应用仍可运行、前台恢复及网络；系统挂起时没有可靠的定时执行保证。图标或启动图可能保留安装时版本，可通过 Safari 重新添加到主屏幕，**不要清理站点数据**。浏览器验证不替代 iPhone 真机后台恢复和桌面图标更新验证。

Pages 改用 `.github/workflows/pages.yml`：每次 main 提交先跑 `npm test`，由 `scripts/prepare-pages.cjs` 导出仅受 Git 跟踪的公开应用资产，再发布。产物里的 `commit` 是实际发布 SHA，`updatedAt` 是提交时间，`build` 追加 SHA 前 12 位；HTML、模块查询参数和 SW cache/build 同步替换，因此后续提交也会触发不同的缓存版本，不需要手动重复改版本号。仓库中的 version 文件是可直接运行的源版本快照（commit 记录基线）；线上产物以发布阶段元数据为准。`.private/`、测试及生成脚本不上传。GitHub Pages 的发布来源配置为 GitHub Actions。

```sh
npm test
# 本地真实旧版 → 新版：自动发现、草稿/失败保存保护、点击更新、离线恢复，
# 并比较更新前后 localStorage 和 IndexedDB 附件的完整内容。
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-updates.cjs
# 线上两版：版本元数据、更新入口、当前版本、独立 scope/cache 和 iOS 文案。
PLAYWRIGHT_MODULE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome node scripts/verify-updates.cjs https://treedy2020.github.io/pregnancy-daily/
```
