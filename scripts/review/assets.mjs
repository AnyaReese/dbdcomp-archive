import {mkdirSync,copyFileSync,writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
mkdirSync('ui',{recursive:true});
for(const name of ['app.js','style.css','../../src/scripts/replays.js','../../src/scripts/replays.css'])
  copyFileSync(name,'ui/'+name.split('/').at(-1));
const html=readFileSync('index.html','utf8')
  .replace(/<section id="login"[\s\S]*?<\/section>/,'<section id="login" hidden><h1>登录英文审稿台</h1><p>请使用获邀的 Gmail 账号。登录仅用于核对身份。</p><div id="google"></div></section>')
  .replace('</header>', '<button id="logout" hidden>退出登录</button></header>')
  .replace('本机试用 · 邮件和正式发布已关闭','云端审稿 · Vol. 20')
  .replace('试发布只生成本机文件。','发布后等待网站同步。')
  .replace('<main hidden>', '<section id="importer" hidden><h2>初始化 Vol. 20</h2><p>请选择本机导出的审稿包。仅主编可操作。</p><input id="seed" type="file" accept=".json"></section><main hidden>');
writeFileSync('ui/index.html',html);
