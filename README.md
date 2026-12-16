# DBDCOMP 赛事简报档案

整理 B 站创作者「奥奥猫与拖把狗」发布的 DBDCOMP 赛事简报。本站保留作者署名、原文和动态链接；内容版权归原作者所有。

## 本地运行

```bash
npm install
npm run dev
```

## 导入新一期

从 B 站文章 URL `https://www.bilibili.com/read/cv53577928/` 取出数字 ID：

```bash
npm run import:bilibili -- 53577928
```

脚本会读取公开文章接口、下载文章内图片并更新 `src/data/issues.json`。请仅导入已获授权的内容，避免短时间批量请求。

## 发布

推送到 `main` 后，GitHub Actions 会构建并发布 GitHub Pages。

### Private translation drafts

The Worker checks for reports from Vol. 19 onward at minute 17 every two hours UTC.
Only reports without an English draft in the repository enter the queue. Workers AI
receives the source fragments and matching glossary entries. The translation
Durable Object stores progress, limits generation to 12 model calls per UTC day
(including retries), and keeps finished drafts off the public site. This is a
call limit, not a guaranteed Neuron or spending limit.

On the inbox computer, use `node scripts/translation-draft.mjs read vol-20`
to save a completed draft under the private inbox's translations directory.
Use `run` instead of `read` to advance a pending report manually. Both actions
require the inbox signing key. To publish after review, match the source blocks
to the draft, add the draft and edition metadata to the English catalog data
files and build the site. Never commit the inbox or signing key.
