# DBDCOMP 资料库

在仓库根目录运行 `node scripts/inbox/server.mjs`，打开 http://127.0.0.1:4391/ 。使用 Node 24 或更高版本。首次启动会从仓库建立 SQLite 来源索引。更新公开来源文件后重新启动即可刷新。

- `~/Library/Application Support/DBDCOMP/inbox.sqlite` 保存原始材料、截图、审核状态与本地来源索引。服务仅监听本机。链接作为出处保存，正文需粘贴或上传截图。macOS 使用系统 Vision 识别截图，识别结果需要人工核对。
- 审核时手工填写可公开的来源 URL。只有确认过的选手记录会写入 `player-records.json`。同一选手同日同赛事出现不同队伍时需核对场次。发布前查看 Git 差异。
- 本机收件箱使用 `~/Library/Application Support/DBDCOMP/extract.pem` 签名，Worker 使用 `worker/extract-public.json` 验签，通过已有 AI 绑定提取。私钥留在本机，严禁上传。更换设备时需安全迁移私钥或生成新密钥对并重新部署公钥。签名有效期 60 秒，提取每分钟限 6 次。点击提取才会发送该条文字（包括 OCR，最多 5000 字符），一次只生成一条候选，审核后才写入公开记录。
- `directory.json` 保存 DBD Comp 目录快照，单队补录以 verifiedOn 为准。网页索引的抓取时间有差异。collectedOn 为采集日期。channels 仅列来源线索。fixtures 使用 UTC，赛程以主办方最新公告为准。
- `player-records.json` 的 date 是来源日期。announcedOn 是公告日期。block 从 0 开始。role 可为 guest 或 national。出席、报名、替补、曾效力的记录要结合 event、match 和出处阅读。社区 Wiki 记录仅限标注的历史赛事。
- `matches.json` 记录核对过的赛果和原文位置。两篇 Vol. 15 使用不同 slug。原文见上一级 issues.json，术语和别名见 vol-18.json、reference.json。
- 运行 `node scripts/check-vol-18-retrieval.mjs` 重建全站问答索引并验证跨期查询。工作流在发布时执行同一命令。
- `team-rosters.json` 只收队伍自行公开的选手 ID、队内身份和频道出处。editedOn 是队伍名单编辑日，verifiedOn 是人工复核日。复核时一并检查后续公告和跨队重名，超过 30 天按历史快照显示。赛季报名、单场阵容与临时参赛记录单独保存。
