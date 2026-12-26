# DBDCOMP 项目进展、待办与风险

[线上中文站](https://anyareese.me/dbdcomp-archive/) · [英文站](https://anyareese.me/dbdcomp-archive/en/) · [最近部署](https://github.com/AnyaReese/dbdcomp-archive/actions/workflows/deploy.yml) · [访问数据与邮件监控](ops/README.md)

## 进展记录

按日期倒序记录。每次发布附提交或部署链接、线上验证结果和未完成事项。仅本地完成的工作标明“待部署”，设想单列。

| 日期 | 进展 | 验证与边界 |
| --- | --- | --- |
| 2026-12-25 | [补录 DBD Comp 战队目录](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51899379599) | 新增 10 队 89 条，目录共 31 队 242 条。构建、Worker、Pages 成功，线上中英文核对全部新增选手和来源链接。Inure 目录 8 人、详情 10 人，按详情保存，未认定为现役。 |
| 2026-12-25 | [三队 Discord 名单](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51897054495) | 手动核对 Elysium、Praxis、Invictus 共 23 人。构建、Worker、Pages 成功，线上中英文三队查询、V1 连续追问和专栏回归通过。名单独立于赛事记录，超过 30 天标待复核，未自动同步 Discord。 |
| 2026-12-25 | [社区专栏调整](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51896288041) | 四条杂谈和封面已撤下并排除自动收录。中英文均 24 条，两场 DBDR 录像保留，旧封面均返回 404。 |
| 2026-12-25 | [多队阵容和现役归属查询](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51890394913) | 已补 Vol.20 的 8 条参赛记录。正式中文页先问两次 V1 再问三队，英文手机页使用缩写，均按队显示最近记录、日期与出处。现役及完整注册名单仍未核实。 |
| 2026-12-24 | [停用高频轮询和修复联网查询](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51531067894) · [补查指令处理](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51532405034) | 已移除本机 30 秒与 Actions 10 分钟轮询，保留每日两次同步。正式站补丁问答 11.2 秒返回 Steam 实时公告、时间和链接。增加流式分段及正文后附检索指令测试。正式站 Praxis 队史查询约 3.1 秒返回两条社区来源，未显示检索指令。 |
| 2026-12-24 | [中英文专栏更新](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51529742968) · [审稿服务](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51530927007) · [正式版本部署](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51530216741) · [云端测试稿触发构建](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51531016863) | 作者筛选可见 8 条（含合作），撤下的私人杂谈已加入排除名单，原封面返回 404。应用限定单仓库，测试稿仅触发构建，未发布。Mac 改为每天 10:15 和登录时检查备份，首次执行成功。Google 监控已改每日，旧触发器最后运行正常，新周期待观察。私有脚本安装函数和一次性欢迎邮件未同步模板。 |
| 2026-12-24 | [审稿服务](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51527082043) · [队列触发部署](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51527265260) · [专栏更新](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51527533560) | Vol.20 英文正式上线，版本标识 live-125，独立副本读回与公开稿一致。隔离云端测试通过，失败和重试为模拟验证。首页三档宽度中英文封面一致，导读保留链接，正文三处回放。专栏增加三场比赛和一条大师课。B 站动态可能为空或返回 -352，仍会漏稿。 |
| 2026-12-22 | [独立审稿后台上线](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51146892969) · [发布接口构建验收](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/51147520506) | 主编 Google 登录成功，Vol. 20 共 46 项未确认。独立测试稿通过云端保存、编辑发布、主编撤回和回滚。正式接口仍为空，网站构建通过，跳过部署。编辑本人尚未登录验收。 |
| 2026-12-16 | [Steam 公告备用接口与快照](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49800732535) | 正式站实时请求仍失败。实测已按部署时抓取的 Steam 公告生成中文摘要并标明快照时间，超过 24 小时停用。仍需排查 Worker 直连，未开放全网搜索。 |
| 2026-12-16 | [访问去重、跨期检索、三轮追问和杀手排序](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49799895455) | 线上双语页脚只读检查保留 33 次历史浏览。移动端和桌面端默认按杀手分级排序。实测中文回忆上轮、英文 Momo 跨期回答、Xeno 第二局追问。指代多场比赛时可能要求澄清。 |
| 2026-12-16 | [选手意图识别、双语检索与流式回答](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49793491726) | 已核对双语首页。线上口语提问 V1 返回英文 Vol. 17 选手介绍，Momo 背景问题包含美国队参赛记录，对局高光分段返回。部分来源标题保留中文，未收录的别名仍可能漏识别。 |
| 2026-12-16 | [网站和 Worker 发布](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49789585456) | 中英文 V1 问答正确引用 Vol. 17，双语分享图片已核对。翻译分篇重试、旧稿拦截已上线，邮件脚本仅更新仓库模板。43 个公开构建页面通过检查，另有 8 篇私有试译。加密备份已在本机演练恢复。 |
| 2026-12-16 | [缓存和备用模型](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49782935695) | 线上连续三次命中缓存。Gemini 免费项目通过签名翻译测试。付费上限为 0，未启用。 |
| 2026-12-16 | [累计浏览量与监控修复](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49782491498) | 中英文页脚已核对。GitHub 状态优先由 Worker 获取，Google 脚本直连备用。首次 403 后已确认恢复邮件送达。 |
| 2026-12-16 | [来源说明、知识库时效和监控](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49780226573) | Pages 和 Worker 部署成功。超期阵容降低权重，保留历史查询。日统计从启用后开始。 |
| 2026-12-16 | [翻译术语调整](https://github.com/AnyaReese/dbdcomp-archive/actions/runs/49777128934) | 新草稿按首选杀手名翻译。下一期全自动抓取到生成草稿仍待验证。 |
| 2026-12-16 | [Vol. 19 和社区清理](https://github.com/AnyaReese/dbdcomp-archive/commit/34777f3) | [英文全文](https://anyareese.me/dbdcomp-archive/en/issues/vol-19/)可访问，[英文专栏](https://anyareese.me/dbdcomp-archive/en/guides/)显示 17 条。 |

## 当前状态

- 中文 22 篇，英文 14 篇。两篇 Vol. 15 分开计数，另有一篇特别报道。Vol. 19 已双语上线。Vol. 20 [英文版](https://anyareese.me/dbdcomp-archive/en/issues/vol-20/)已上线。[审稿后台](https://dbdcomp-review.anyalin.workers.dev/)提交发布、撤回或回滚后由审稿服务直接触发构建，重试不会新增稿件版本，详见[运维说明](scripts/review/README.md)。
- GitHub Actions 每天 02:23、14:23 UTC 计划检查 B 站合集。普通代码推送触发部署，不触发抓取。
- Cloudflare 每两小时的第 17 分钟检查已部署的翻译队列。2026-12-04 起缺英文稿的简报进入队列。译稿保存在私有存储，**不会自动公开**。Vol. 19 已手动触发线上模型验证，下一期的无人值守流程仍待验证。
- 社区专栏现有 24 条，已排除 9 条。线上问答保留最近三轮，支持查阅限定的公开来源，结合选手档案、双语简报检索和模型回答。单名选手的模糊提问会尝试识别意图。翻译按段匹配术语。公开简报已接入 Gemini 免费备用，尚未接入向量检索。

## P0 · 下次同步或推广前

- [x] **避免一篇失败拖住整队。** 按篇退避和轮流处理已通过测试并部署。
  - 验收：按文章记录重试次数和下次重试时间，连续失败后跳过并提示。用两篇测试，第一篇持续失败时第二篇能完成，恢复后复用已成功批次。
- [ ] **区分同步成功、译稿就绪和已发布。** 部署成功不能证明原站没有漏抓，也不能证明定时翻译已经完成。已按原文版本核对签名读稿，监控可分别查看 Pages 版本、定时检查和队列。待上线核对真实新稿和首封周报。
  - 验收：记录最近成功检查时间、最新来源 ID、线上版本、待译数、失败原因和草稿版本。连续两次同步失败或入队超过 24 小时未完成时提示。下一期逐步验证抓取、入队、生成、签名读取和审核发布。版本不匹配时禁止误发。

## P1 · 稳定性和信息准确性

- [ ] **控制共享额度。** 翻译每天最多调用 12 次（含重试），不等于固定的 Neurons 占比。问答、提取与翻译共用 Workers AI，流量上升可能影响其他功能。
  - 验收：按功能记录用量、延迟、错误率和限流次数，不记录私密原文或凭据。已按功能记录 Workers AI 调用，估算达到 8,000 Neurons 时暂停后续翻译批次。仍需核对实际账单和未计量请求。无模型时仍能返回有出处的资料。
- [ ] **持续检查备用模型。** 已有主备切换、免费请求上限和付费预算保护。后续对比不同模型的翻译质量及响应延迟。服务端保管密钥，外部服务只接收允许传出的材料。
  - 验收：模拟超时、429、5xx 和全池不可用。遵守 Retry-After，限制重试，异常服务暂停后探测恢复。设置各服务费用上限，避免重复计费、重复写入和无限切换。
- [ ] **加强译稿校验并补旧稿。** Vol. 1–8 已生成私有初稿并独立构建，尚未逐段审核。现有检查能发现部分缺行、比分和术语问题，无法保证日期、主客体、否定语气或归因准确。
  - 验收：先试译一期再分批补齐。按 slug 和原文版本核对标题、段落、比分、日期与时区、选手名、链接、图片和署名。保留已审译文，避免覆盖。为多译名及分段加粗补回归样例。
- [ ] **完善资料来源与纠错。** B 站同步会跳过已知 ID，可能漏掉修订和撤稿。Instagram、Discord 等来源仍依赖人工收录，目录快照不能证明现役阵容。
  - 验收：定期比对原文变化，记录发布日期、比赛日期、来源、审核状态和撤回状态。区分替补、外援和正式队员。私人消息不直接入公开索引，修订后重建问答索引并标出受影响译稿。
- [ ] **保障部署和本地资料可恢复。** Pages 和 Worker 可分别成功或失败。本机收件箱、签名密钥和未提交的收件箱工具不能靠重新拉取仓库全部恢复。
  - 验收：发布后分别检查双语首页、最新一期、问答、定时触发器和签名接口。记录回滚版本。单独备份收件箱、工具和密钥，演练恢复与换钥，禁止提交私钥和原始截图。

## P2 · 功能与日常维护

- [ ] **多轮问答回归。** 已上线，正式模型通过 Xeno 第二局追问。继续检查多场比赛中的指代消歧。仅在当前标签页内存保留有限上下文，支持“新对话”清空。先问“Xeno 对阵 Ascent 时前两局成绩如何？”，再问“他第二局用的什么杀手？”。每轮重新检索，区分原文事实和根据 BP 的推断。覆盖中英文、话题切换、日期变化和指代不明，不把模型上轮回答当证据。
- [ ] **赛事平衡。** 给规则、地图、技能效果和社区评级分别显示来源与版本。规则变更时比较差异，验证跨区延迟条件、禁用组合及赛事例外。把现有平衡检查加入发布流程，避免旧数据被当成最新赛规。
- [ ] **社区专栏。** 定期检查失效链接、封面、分 P 和站内播放，保留原站入口。新增内容先筛选，再进入首页预览。
- [ ] **访问统计。** 同一浏览器同页 30 分钟内计一次浏览，今日访客按 UTC 日去重，私有报表可查看每日汇总。后续评估按页面统计热门内容，只保留规范化页面路径，不存查询参数或用户标识。
- [ ] **维护发布依赖。** 处理 GitHub Actions 已出现的 Node 运行时弃用警告，升级后分别验证定时同步、Pages 和 Worker 部署。

## 候选方向（未排期）

- 知识库先补选手别名、转会时间线、来源冲突和七份英文稿的双语对照，再评估混合检索、选手与战队百科、比赛数据库及赛历。
- 问答补多问题拆分和段落引用。继续观察缓存命中率和备用通道的成功率。
- 社区专栏已按作者与内容筛选录像和大师课，后续考虑补漏、字幕定位与简报互链。赛事平衡考虑规则版本对比、配装分享、收藏与导出。

## 每次发布的检查

- [ ] 运行 `npm run build`、`node scripts/check-share.mjs`、`node scripts/check-vol-18-retrieval.mjs`、`node scripts/check-translations.mjs`、`node scripts/check-balance.mjs`。检索检查会先生成 Worker 数据。
- [ ] 对照 [GitHub Actions](https://github.com/AnyaReese/dbdcomp-archive/actions) 检查两端部署，抽查[中文首页](https://anyareese.me/dbdcomp-archive/)、[英文首页](https://anyareese.me/dbdcomp-archive/en/)和[社区专栏](https://anyareese.me/dbdcomp-archive/guides/)。
- [ ] 下一次定时同步后，核对来源与队列状态。新稿读取方式见 [README](README.md)，资料审核与备份范围见[资料库说明](src/data/knowledge/README.md)。
