# Vol. 20 审稿试点

运行 `node scripts/review/server.mjs` 后，从本机私有审稿目录的 open.html 登录。重启会更换登录入口。程序仅监听回环地址。审稿状态以 state 文件为准，preview 仅用于试发布。不能把该目录、登录文件、邮箱、批注或初稿放进公开仓库。只在独立试验副本中模拟确认全文。

本地检查使用 Node 24。在仓库根目录运行 `node scripts/review/check.mjs` 和 `node scripts/review/trial.mjs`。后者依赖本机 Vol. 20 原稿和机翻文件，不写实际稿件。

## 云端运行

- 在 scripts/review 中运行 `npm ci`、`node assets.mjs`，再分别用 wrangler deploy --dry-run -c wrangler.jsonc 和 feed.jsonc 检查。ui 目录只生成静态界面。
- 使用 DBDCOMP Archive 项目下的 Google 网页客户端，授权来源仅填写审稿站完整 HTTPS 来源和必要的本地测试来源。配置 GOOGLE_CLIENT_ID、OWNER_EMAIL 和 SOURCE_VERSION（含期号）。不需要客户端密钥。仅请求 Google 登录身份，不读取邮件。登录页和静态资源公开，稿件接口每次验证 Google 身份及当期分配。令牌仅留在页面内存，刷新后重新登录。运行 node scripts/review/check-google.mjs 测试模拟登录。
- 主编首次导入 seed.mjs 在本机私有目录生成的 vol-20-seed.json。只含原文、初译和当前编辑，不会迁移后续本机修改。导入后不能重复覆盖。服务端按整篇修订号检测冲突。分段历史及发布版本存放在同一个 SQLite Durable Object，本机另存独立副本。
- 独立 feed Worker 只绑定 PublishedOnly，公开当前已选中的英文稿。不要在正式启用前连接试验数据。GitHub Actions 变量 REVIEW_VOL20_ENABLED 仅在两个服务和真实账号验收后开启。现有 Pages 构建读取 feed，不向审稿后台发放仓库写权限。发布、撤回和回滚需等下次成功构建才反映在静态页面上。关闭开关后新构建将不含试点稿。
- 中文源变化时构建会拒绝过期的发布稿。此试点没有自动迁移到新原文的流程。同步结果在后台显示，暂未发送失败通知。

## 部署和验收

- 在 main 手动运行 review.yml 更新独立审稿服务和公开接口。使用仓库密钥 REVIEW_OWNER 和变量 REVIEW_CLIENT_ID，原文版本从当前仓库读取。不要上传本机审稿目录或 .dev.vars 文件。
- 使用本机已有签名密钥运行 `node scripts/review/verify-cloud.mjs`。每次创建独立的测试对象，验证编辑保存、提交、发布、撤销权限以及主编撤回和恢复。该对象与正式发布接口隔离。仅首次初始化空稿件时使用 `--initialize`，它读取本机私有的 Vol. 20 初稿包。
- 运行 `gh workflow run deploy.yml --ref main -f verify_only=true -f sync=false` 验证网站读取发布接口，跳过抓取、上传和两项部署。正常构建的计划时间为每天 UTC 02:23 和 14:23。

## 发布队列与恢复

发布、回滚、撤回或重试会生成新的同步标识。公开接口仅导出已选稿件和同步标识。release-watch.yml 计划每十分钟检查一次，实际启动时间受 GitHub 排队影响。只在标识不一致且没有同次部署记录或在途构建时触发 deploy.yml，关闭 B 站抓取。后台检查网站 review-version.json 和英文页 HTTP 状态，显示失败步骤或超时。重试不增加稿件版本。主编能看到操作记录，新记录含操作者，旧记录只显示已有角色。

本机用户任务 me.anyareese.dbdcomp-release 每天本机时间 10:15 及登录时检查备份，睡眠错过的任务在唤醒后补做，仅保存有变化的修订。任务使用 ~/Library/Application Support/DBDCOMP/release 下的 backup.mjs、engine.mjs 独立副本，升级时同步这两个文件。检查 launchctl print gui/$(id -u)/me.anyareese.dbdcomp-release 和同目录 errors.log。停用本机任务可运行 `launchctl bootout gui/$(id -u)/me.anyareese.dbdcomp-release` 并移走对应的用户 LaunchAgents 配置。

只读备份接口独立校验 backup-public.json 对应的签名。私钥 backup.pem 和 snapshots 目录仅限本机用户，禁止提交。运行 `node scripts/review/backup.mjs --backup-only` 只拉取变更并读回校验。副本含人员、批注和历史记录，未单独加密。恢复时在隔离目录读取副本，以 review({...seed,owner},state) 重新载入并核实发布版本、段落和权限。没有自动覆盖线上数据的恢复入口。

### 发布触发器

设置仓库机密 RELEASE_APP 后重新运行 review.yml 才会启用主动触发。值为包含 GitHub App 数字 id 和 PKCS#8 PEM 格式 key 的 JSON。应用只安装到本站仓库，权限为 Actions 读写和只读元数据。Worker 只在正式发布标识改变并写入成功后请求短期安装令牌，指定仓库 ID 和 Actions 权限，仅调用 main 的 deploy.yml。默认测试稿不会触发。使用签名测试命令 node scripts/review/verify-cloud.mjs --verify-dispatch 可从隔离稿件触发仅构建检查，始终强制 verify_only，不上传测试内容。每日两次的正常站点同步也会读取已发布版本。编辑停止输入两秒后保存，发布中每 15 秒核对，完成或失败即停止。
