# DBDCOMP · 赛事简报档案

[项目进展与待办](TODO.md) · [访问统计与告警](ops/README.md) · [中文站](https://anyareese.me/dbdcomp-archive/) · [English](https://anyareese.me/dbdcomp-archive/en/) · [全部简报](https://anyareese.me/dbdcomp-archive/#issues) · [部署记录](https://github.com/AnyaReese/dbdcomp-archive/actions/workflows/deploy.yml)

《黎明杀机》非官方双语赛事档案。按期阅读简报、查找选手在某场比赛中的表现，或在赛前核对一套配装是否符合赛事规则。

*An independent Chinese and English archive of competitive Dead by Daylight reports, with source-linked Q&A, tournament rules and community videos.*

| 想做什么 | 从这里开始 |
| --- | --- |
| 读简报、核对原文 | [简报档案](https://anyareese.me/dbdcomp-archive/#issues)保留作者署名、配图和 B 站原文入口。可对照阅读 [Vol. 19 中文版](https://anyareese.me/dbdcomp-archive/issues/vol-19/)与[英文版](https://anyareese.me/dbdcomp-archive/en/issues/vol-19/)。 |
| 查比赛、选手和术语 | 在 [AI 问答](https://anyareese.me/dbdcomp-archive/#ask)中试试「ASC 对 ELY 时 Xeno 打了什么？」。队名简称和杀手别称见[术语对照](https://anyareese.me/dbdcomp-archive/glossary/)。 |
| 检查比赛配装 | 在[赛事平衡](https://anyareese.me/dbdcomp-archive/balance/)选择赛事和杀手，查看地图、技能、配件、祭品和禁用组合。 |
| 找教学和比赛录像 | 在[社区专栏](https://anyareese.me/dbdcomp-archive/guides/)按作者、主题和日期筛选。视频支持站内播放和切换分 P，图文链接到原帖。 |

[数据来源与署名](#数据来源与署名) · [维护与部署](#检查与部署)

## 系统架构

[![DBDCOMP 系统架构。简报经 GitHub Actions 和 Astro 发布到 GitHub Pages，问答由 Cloudflare Worker 检索资料，定时翻译生成私有草稿。](docs/architecture.png)](docs/architecture.png)

[查看大图](docs/architecture.png) · [下载可编辑的 Excalidraw 源文件](https://raw.githubusercontent.com/AnyaReese/dbdcomp-archive/main/docs/architecture.excalidraw) · [打开 Excalidraw](https://excalidraw.com/)

1. **发布**　GitHub Actions 每天在 UTC 02:23 和 14:23 检查 B 站合集，按文章 ID 导入新稿。Astro 将简报、社区精选和赛事规则构建为静态页面。GitHub Pages 和 Cloudflare Worker 从同一版归档数据分别部署。
2. **问答**　Worker 优先查询已收录的阵容、赛程和术语。成功生成的短问题回答可缓存 30 分钟。需要生成回答时优先调用 Workers AI，失败时可由 Gemini 摘要公开简报，模型均不可用时返回匹配原文。赛事问题缺少依据时会提示资料不足。当前页面保留最近三轮对话，点「新对话」或刷新即可清空。追问先由 Workers AI 补全指代，再重新检索，不使用共享回答缓存。浏览量由单独的 Durable Object 累计，同一浏览器同一页面每 30 分钟最多一次。今日访客按 UTC 日对浏览器去重。
3. **翻译**　Worker 每两小时的第 17 分钟检查待译简报，匹配术语后分批调用 Gemma 4。译稿与进度保存在私有 Durable Object 中。**生成草稿不会自动发布英文版。**

## 本地运行

使用与部署环境一致的 Node.js 24 和 npm。

```sh
git clone https://github.com/AnyaReese/dbdcomp-archive.git
cd dbdcomp-archive
npm ci
npm run dev
```

打开 [localhost:4321/dbdcomp-archive/](http://localhost:4321/dbdcomp-archive/)。端口被占用时，以终端显示的地址为准，并保留 `/dbdcomp-archive/` 路径。

本地浏览静态页面无需 Cloudflare 凭据。预览中，历史问题回顾、Steam 公告和部分追问在本地处理。**其他问答仍会代理到线上 Worker**，请勿输入未公开的资料。预览不会将整段对话转给旧版接口，因此无法代替新版 Worker 的多轮模型测试。修改本地知识库后，可用下方的检索检查验证结果。

## 维护简报

### 检查与导入

```sh
# 仅检查合集是否有新文章
node scripts/sync-bilibili.mjs --check

# 导入已获授权的文章。示例取自 B 站链接中的 cv53577928
npm run import:bilibili -- 53577928
```

导入会更新 [issues.json](src/data/issues.json) 和 [文章图片](public/images/issues/)，相同 ID 的本地记录会被替换。定时同步会跳过已有 ID，原文更正后需重新导入并对照译稿。两篇简报可能共用期号，请用文章 ID 或 `slug` 区分。

### 读取与发布英文稿

自动队列处理 2026 年 12 月 4 日起发布、尚无英文稿的简报。每天最多调用模型 12 次，重试也占次数。这个限制按调用次数计算，实际 Neurons 消耗取决于输入和输出长度。

以下命令仅在配置过收件箱签名密钥的维护设备上运行。将 `vol-20` 换成目标文章的 `slug`。

```sh
# 查看状态，已完成时将草稿保存到本机
node scripts/translation-draft.mjs read vol-20

# 可选，手动推进待译任务，会占用当日额度
node scripts/translation-draft.mjs run vol-20
```

1. 从本机收件箱的 `translations/` 目录读取草稿，核对原文版本、选手名、比分、时间、链接和署名。
2. 将审核后的正文按 `slug` 写入 [english-drafts.json](src/data/english-drafts.json)，在 [english-editions.json](src/data/english-editions.json) 补齐标题、摘要和翻译状态。段落与原文节点一一对应，保留链接和强调格式。
3. 构建后检查英文首页和文章页。签名私钥、未审核草稿和收件箱原始材料均留在本机或私有存储。

## 社区与审稿

定时同步时检查四个作者的公开视频动态和最近两期简报链接。自动收录近 30 天内符合赛名、队伍和赛制格式的完整录像，以及简报发布账号的大师课系列。保留原作者、来源、时长和封面。图文与其他视频继续人工筛选。B 站返回空列表或限流时保留已收录内容，查看 Actions 警告。补录可运行 `node scripts/sync-community.mjs BV号`，仍需通过同样的检查。撤下自动收录的稿件时也须在脚本 excluded 中登记。

Vol.20 英文发布、撤回、回滚与备份见[审稿运维说明](scripts/review/README.md)。

## 检查与部署

```sh
npm run build
node scripts/check-vol-18-retrieval.mjs
node scripts/check-translations.mjs
node scripts/check-monitor.mjs
node scripts/check-balance.mjs
npm run preview
```

检索检查会先生成 Worker 所需的索引，需在翻译检查之前运行。监控、资料时效与赛事平衡检查也会在部署前运行。

推送到 `main` 会触发[部署工作流](.github/workflows/deploy.yml)。普通推送只构建和部署。如需同时检查 B 站，在 GitHub Actions 手动运行时勾选 `sync`。部署后分别查看 `deploy` 和 `deploy-worker` 的结果。

<details>
<summary>维护入口与部署配置</summary>

| 位置 | 用途 |
| --- | --- |
| [src/pages](src/pages/) · [src/components](src/components/) | 中英文页面、阅读器、问答框和社区播放器 |
| [src/data/knowledge](src/data/knowledge/) | 选手记录、历史阵容、比赛出处和别名 |
| [creator-picks.ts](src/data/creator-picks.ts) · [guide-videos.ts](src/data/guide-videos.ts) | 社区选材、双语简介和分 P 信息 |
| [public/balance-data](public/balance-data/) · [balance.mjs](src/data/balance.mjs) | 赛事规则快照与配装检查逻辑 |
| [worker](worker/) · [scripts](scripts/) | 问答、签名接口、定时翻译、同步和回归检查 |

自托管时需配置 GitHub Pages 和仓库 Secrets `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`。核对 [Astro 基础路径与代理](astro.config.mjs)、[Worker 绑定与定时任务](worker/wrangler.jsonc)，并将前端 API 地址、允许的来源域名及签名公钥替换为自己的配置。

</details>

## 数据来源与署名

本站经授权整理简报，保留原文、动态链接和每期署名。社区作品的版权归各自创作者所有。下表按用途区分自动同步、人工整理和核对线索。

| 内容 | 主要来源 | 收录方式与限制 |
| --- | --- | --- |
| 问答联网补查 | [Steam 官方公告](https://store.steampowered.com/news/app/381210/) · [Comp DBD Wiki](https://compdbd.fyi/) · [Dead by Daylight Wiki](https://deadbydaylight.wiki.gg/) | 游戏更新读取近期公告。资料不足时可补查一次社区 Wiki。赛事目录在 Worker 内检索，游戏 Wiki 只接收站内词表中的公开名称。查询时间不代表资料更新时间。 |
| 中文简报、图片与署名 | [奥奥猫与拖把狗](https://space.bilibili.com/3546631626558260/dynamic) · [B 站文章合集](https://www.bilibili.com/read/readlist/rl1059902) | 定时检查新文章。已收录内容如有更正，需要重新导入。 |
| 英文简报与译名 | 作者团队提供的 7 份英文 Match Brief、[站内术语表](src/data/knowledge/reference.json)及各期中文原文 | 英文稿用于核对术语和写法。新机器译稿单独存放，发布时注明翻译状态。 |
| 社区专栏 | [深海藻球](https://space.bilibili.com/18794056) · [kakanon-o](https://space.bilibili.com/3493119649647095) · [冬不拉和狗](https://space.bilibili.com/8746295) · [奥奥猫与拖把狗](https://space.bilibili.com/3546631626558260) | [人工选材](src/data/creator-picks.ts)和[定时发现](scripts/sync-community.mjs)，视频使用 B 站播放器，图文链接到原帖。 |
| 队伍、选手与赛程 | [DBD Comp 队伍目录](https://dbdcomp.com/teams) · [赛事目录快照](src/data/knowledge/directory.json) · [Comp DBD Wiki](https://compdbd.fyi/Organizations/DBDLeague) | 目录采集日期与比赛日期分开记录。历史阵容、外援、国家队出场不等同于现役归属。 |
| 比赛结果与禁选 | [简报赛果索引](src/data/knowledge/matches.json) · [Challonge 赛表](https://challonge.com/zh_CN/Season11_IridescentPlayoffs) · [比赛录像示例](https://www.bilibili.com/video/BV1RPsc6dEmi/) | 对照简报原段落、赛表和录像说明。由禁选顺序推断的结果会注明依据。 |
| 赛事规则与图标 | [Balanced by Daylight](https://balancedbydaylight.com/) · [本地规则版本与来源](public/balance-data/catalog.json) · [社区杯规则](https://cdn.battlefy.com/dead-by-daylight-community-cups/official-rules.pdf) | 配装检查按选中的本地规则版本运行。社区杯规则仅用于相关说明，具体比赛以主办方公告为准。 |
| 角色、技能、地图、道具与效果 | [官方角色](https://deadbydaylight.com/game/characters/) · [章节](https://deadbydaylight.com/game/chapters/) · [迷雾笔记](https://dbdwiki.com/) · [DBD API](https://dbd.tricky.lol/) · [Dead by Daylight Wiki](https://deadbydaylight.wiki.gg/) · [Steam 社区别称参考](https://steamcommunity.com/sharedfiles/filedetails/?id=2818694241) | 中英文名称和效果按快照整理，角色别称另行映射。游戏更新可能早于本站更新。 |
| 社区评级 | [DBD Toolbox](https://dbdtoolbox.wiki/perk-ranking/) 整理的 NightLight 数据 · [评级快照](src/data/perk-ratings.json) | 反映社区对局样本，不能据此判断赛事是否允许携带某项技能。 |

**赛事跟踪线索**包括 DBDLeague 的 [YouTube](https://www.youtube.com/channel/UCK-Pz9EPp0IQe2HpKoXJS1w)、[Twitch](https://www.twitch.tv/DBDLeague)、[X 公告](https://x.com/DBDLeague/status/1936463004595360238)及 [COMPDBD 频道](https://www.youtube.com/channel/UCeXz2zqDLHIWA0hEgP0qCtw)。这些频道没有全量自动抓取。Instagram、Discord 等平台的材料需另行核对公开出处，参见[资料收录说明](src/data/knowledge/README.md)。

Cloudflare Workers AI 用于辅助问答和翻译。Gemini 仅备用处理公开简报和术语，不接收访客的完整提问或私有收件箱内容。见[模型和费用](ops/README.md#模型和费用)。核对事实时请优先查看回答附带的出处和日期。发现错误可[提交更正](https://github.com/AnyaReese/dbdcomp-archive/issues/new)，请附公开链接，勿上传私人聊天记录或未公开资料。
