# 问答资料

- `vol-18.json` 保存 Vol. 18 的章节、双语术语、队伍别名和当期选手记录。原文正文来自上一级的 `issues.json`。
- `player-records.json` 用来补录其他出处的队伍记录。文件是 JSON 数组，每场比赛或每段有出处的阵容各录一条。

队伍记录填写 `handle`、`team`、`event`、`date`、`sourceTitle` 和 `sourceUrl`。日期用 `YYYY-MM-DD`，对应阵容或来源的日期。可加 `aliases`（字符串数组）、`match` 和 `role`。外援填 `guest`，国家队填 `national`。同一选手的历史记录按出处分别录入。

发布时 GitHub Actions 会打包这些文件并运行 `node scripts/check-vol-18-retrieval.mjs`。问答会按别名检索 Vol. 18 原文，命中后交给 Workers AI 作答。队伍查询直接返回结构化的有出处记录。外部队伍资料需要先录入，才能进入问答。
