# WebSeed in Chinese

Date: 2026-12-26. The site in Simplified Chinese beside the English one: every page, every lab's
instructions, hints and answers, figures, terminal welcomes and Check messages, and the Chinese lab
films (`videos/zh/`). A language switch, like the style picker, moves between them.

## Design

- **Pages.** The Chinese site is a copy of the English one under `/zh/`: `/zh/`, `/zh/labs/<id>/`,
  `/zh/licenses.html`. Each page is static HTML, written at build time, as the English pages are; the
  disk, the SDK, the terminal, the labs' bundles and the stylesheet are shared. `<html lang="zh-CN">`.
  A lab not translated yet has a Chinese page too, with its English text, so the switch never leads nowhere.
- **Lab text.** `labs/<id>/zh/` translates the lab's text file for file (`src/lab/locale.ts`). The
  build holds each file to its English one (same code blocks, links, headings, callouts, figures) and
  renders the Chinese page from the translation. A heading's id is its English heading's, by position,
  so the links between steps, and links into a page, work in both languages.
- **The page's own words.** `site/words.ts` (the build's) and `site/client/messages.ts` (the page
  code's) have Chinese twins (`words.ts`'s `WORDS_ZH`, `messages.zh.ts`, `messages-later.zh.ts`), as does
  `site/client/lang.ts` (`lang.zh.ts`: what the page's code does differently in Chinese). The client is
  built once per language, `site/build.ts` swapping each module for its twin, so a page downloads only its
  own language's words and code. The home and licences pages' words are `site/pages-words.ts`.
- **Check messages.** The Checks run in the lab machine and print English. `zh/checks.json` pairs each
  message, as the script prints it, with its translation; a Chinese page's code shows the translation
  of each line it knows and the line itself otherwise (a log, a command's output). The pairs are a file
  of their own (`checks-zh-<hash>.json`, the page configuration's `checkText`), fetched with the code
  that matches them (`check-text.zh.ts`, `src/lab/hint.ts`) when the page first shows a hint.
- **Terminals.** The welcome box counts a Chinese character as two columns, as the terminal draws it,
  and breaks a line between characters (not before closing punctuation, nor after opening). That code
  sits behind `lang.ts`'s `CJK` constant, so the English build drops it; the home page's sketch is drawn
  with the Chinese build of `welcome.ts` (`build.ts`'s `bannerIn`). What the lab machine prints stays English.
- **The switch.** A button beside the style picker opens a menu: English, 中文. Picking one goes to
  the same page in that language, scrolled to the same step, and is kept (`localStorage`
  `webseed:lang`): a page in the other language, opened later, goes to the kept one before it is drawn
  (`site/client/langs.ts`'s `LANG_HEAD`, after `STYLE_HEAD`). With nothing kept, the address decides.
  Without JavaScript the menu is plain links.
- **Lab state.** A lab's files, Check results and help are the lab's, not the page's: switching
  language mid-lab keeps them.
- **Films.** A Chinese lab page shows `videos/zh/<id>.mp4` with its poster.

## Translating a lab

Each lab has a directory `labs/<id>/zh/`:

| File | What it holds |
|---|---|
| `zh/lab.json` | `{"title", "tasks": [{"id", "title", "goal"}], "terminals": [{"label", "welcome"}]}`: the English lab.json's words, translated, in the same order, with the same ids and labels. A goal is plain text, at most 160 characters, with no `` ` `` `*` `[` `]` `<` `>`. A welcome has as many lines as the English, each at most 200 characters; `` `code` `` stays. |
| `zh/intro.md`, `zh/learn.md`, `zh/tasks/<same name>.md`, `zh/help/<NN>.md` | The Markdown, translated. |
| `zh/figures/<same name>.svg` | The figure with its labels translated. |
| `zh/checks.json` | `[["English", "中文"], ...]`: every message the lab's Checks print. |

`node scripts/zh-check.ts <id>` checks a lab's translation against its English files and renders its
Chinese page; it prints errors (must fix) and warnings (read each; fix the style ones).

### What stays exactly as it is

- **Every fenced code block**, character for character: programs, skeletons, sample output, commands,
  files in answers. Comments in code stay English. Two exceptions: a ```` ```question ```` block's
  question and answer are translated (keep its `---` line), and a command's author note after two
  spaces (`  // A's cache`, `  <- as seed`) may be.
- **Inline code**: file names, paths, commands, addresses, ports, field names, options, numbers. Keep
  every `` `code` `` span of the English sentence.
- **Markdown syntax that means something to the page**: the callout labels stay English,
  `> **Questions:**`, `> **Note:**`, `> **Check:**`, `> **Differs from SEED:**` (the page shows them
  in Chinese); a help file's headings stay `### Hint 1`, `### Hint 2`, `### Answer`; the heading levels,
  in order; every link's target (`(#concepts-why-arp-trusts-anyone)`, URLs): translate its text only;
  every figure line, `![alt](figures/x.svg "caption")`, with its alt text and caption translated.
- **Term cards**: `- **术语**：释义` (a full-width colon).
- **Names**: host and tab names (`hostm`, `seed@VM`), programs (Firefox, Scapy, Wireshark, Elgg, BIND),
  protocols and acronyms (ARP, TCP, MAC, CSRF, XSS), SEED Labs, WebSeed.
- **Facts**: every requirement, number, address, order of steps. Add nothing the English does not say;
  drop nothing.

### The page's words (use these names in the text)

| English | 中文 |
|---|---|
| Concepts / Lab environment / Introduction / Task 3 / Prep | 概念 / 实验环境 / 简介 / 任务 3 / 准备 |
| Goal / Questions / Note / Differs from SEED | 目标 / 思考题 / 注意 / 与 SEED 的不同 |
| Check (the feature) / Check task 3 (the button) / Passed / Not yet | 检查 / 检查任务 3 / 通过 / 尚未通过 |
| Mark task 3 done | 标记任务 3 已完成 |
| Export / Reset lab | 导出 / 重置实验 |
| Copy / Paste in terminal / Save to the lab / Copy for Firefox | 复制 / 粘贴到终端 / 保存到实验 / 复制到 Firefox |
| Stuck? Show a hint / Show another hint / Show the answer / Hint 1 / Answer | 卡住了？显示提示 / 再显示一条提示 / 显示答案 / 提示 1 / 答案 |
| Show answer / Hide answer (a self-check) | 显示答案 / 隐藏答案 |
| the Browser tab / the `hosta` tab / a terminal | “浏览器”标签页 / `hosta` 标签页 / 终端 |
| the lab machine | 实验机器 |
| Key terms / Check yourself (learn.md's headings) | 关键术语 / 自测 |

So "press **Save to the lab**" is "点 **保存到实验**", and "run Check" is "运行检查" or "点 **检查任务 2**".

### Voice

The English spec (`2026-12-26-webseed-instruction-style.md`) holds in Chinese:

- Simplified Chinese, Mainland usage, as a good teacher writes for a student working alone: 你 (not
  您), the imperative (“运行”“打开”“看一看”), plain words, one idea a sentence. Split a sentence of more
  than about 50 characters, or one that stacks three clauses.
- Translate the meaning, not the words: natural Chinese word order, not English order in Chinese
  characters. No translationese: not 进行 + verb (修改, not 进行修改); not 通过……来……; 被 only where
  Chinese needs the passive; not a 一个 before every noun; no chain of three 的.
- No filler and no hype: no 值得注意的是, 需要指出的是, 众所周知, 旨在, 至关重要, 深入, 无缝, 赋能; no
  此外/另外/同时 at the head of sentence after sentence; no exclamation marks; no dashes (——), so use
  a colon, a comma, parentheses or two sentences.
- Typography: full-width punctuation in Chinese text (，。：；？（）“ ”), a half-width space between
  Chinese and Latin letters, digits or inline code (“运行 `arp -n`”, “5 秒”, “ARP 缓存”), and none next
  to full-width punctuation.
- Terms: the glossary below. Where the English gives a term in full, give the Chinese and the English
  once (“地址解析协议（ARP）”); afterwards use one name for one thing.
- Labels that other files name stay consistent: Task 1.A is 任务 1.A, Step 3 步骤 3, Scenario 2 场景 2,
  Level 2 第 2 级; Part, Phase and the like likewise. A Check message, a hint and a Check callout that
  name one use the same Chinese.

### The humanizer pass

After translating, run the `academic-humanizer` skill (the Skill tool, skill "academic-humanizer") on
your Chinese text and follow its process: audit, then rewrite, then a short change log. Read its layers
for Chinese teaching text:

- Layer 1 and 2's tells have Chinese forms: 至关重要, 深入, 旨在, 赋能 (AI vocabulary); 值得注意的是,
  需要指出的是 (boilerplate emphasis); 此外/而且/同时 opening sentence after sentence (connectives);
  “不仅……而且……” (negative parallelism); long sentences stacked with 的, 并且, 从而, 以便 (split them);
  dashes (remove).
- Layer 3: keep calibrated hedging that the English has (“通常”“可能”), every technical term, number,
  command and code span. Never add or drop a fact, a step or a requirement.
- Layer 4: a claim says no more than the English says.
- Layer 5: the voice is this spec's, a teacher's, not a paper's; there is no "we" (the English says
  "you").
- Layers 2.7, 2.8 and 6 (contributions, citations, proposals) do not apply.

### Figures

Translate a figure's words (`<text>` and `<tspan>` contents) and keep names, addresses, numbers and
code. A Chinese character is about as wide as the font size; a Latin letter about half that. Keep each
label inside the space its English one had: shorten the Chinese, or move `x`/`y` a little; do not
change anything else (ids, shapes, classes).

### Check messages

`zh/checks.json` pairs each message with its translation. Copy the English exactly as the script has
it, between its quotes, with `$name`, `${name}`, `$(...)` or `{name}` where a value is filled in; the
translation uses the same placeholders, copied exactly, `$(...)` included. What a nested command prints
(`$(... echo ' in time')`) is a message of its own: give it a pair, English as the script has it. `scripts/zh-check.ts` lists the messages it finds that have no
translation; messages it cannot find (built from pieces, printed by Python with `+`) are worth adding
by hand. A Check message tells the student what to do: use the page's words above (“再运行一次检查”).

### Glossary

| English | 中文 |
|---|---|
| attacker / victim / target | 攻击者 / 受害者 / 目标 |
| server / client / host / container | 服务器 / 客户端 / 主机 / 容器 |
| router / switch / gateway | 路由器 / 交换机 / 网关 |
| packet / frame / header / payload / field | 数据包 / 帧 / 头部 / 载荷 / 字段 |
| request / reply (ARP, DNS, ICMP) / response (HTTP) | 请求 / 应答 / 响应 |
| cache / cache poisoning / entry | 缓存 / 缓存投毒 / 条目 |
| spoof / spoofed / spoofing | 伪造 / 伪造的 / 欺骗（IP 欺骗） |
| sniff / sniffer | 嗅探 / 嗅探器 |
| forge | 伪造 |
| man in the middle (MITM) | 中间人（MITM） |
| encrypt / decrypt / encryption / cipher | 加密 / 解密 / 加密 / 密码算法 |
| plaintext / ciphertext | 明文 / 密文 |
| key / secret key / public key / private key | 密钥 / 对称密钥 / 公钥 / 私钥 |
| block cipher / mode / IV / padding | 分组密码 / 工作模式 / 初始向量（IV） / 填充 |
| hash / collision / MAC (message authentication code) | 哈希 / 碰撞 / 消息认证码（MAC） |
| signature / certificate / CA | 签名 / 证书 / 证书颁发机构（CA） |
| handshake / session | 握手 / 会话 |
| stack / heap / buffer / overflow | 栈 / 堆 / 缓冲区 / 溢出 |
| return address / frame pointer / stack frame | 返回地址 / 帧指针 / 栈帧 |
| shellcode / root shell / reverse shell | shellcode / root shell / 反向 shell |
| privilege / Set-UID program | 权限 / Set-UID 程序 |
| environment variable | 环境变量 |
| race condition / vulnerability / exploit / countermeasure | 竞态条件 / 漏洞 / 利用 / 防御措施 |
| injection / script / cookie | 注入 / 脚本 / Cookie |
| same-origin policy / origin | 同源策略 / 源 |
| browser / web page / form | 浏览器 / 网页 / 表单 |
| firewall / rule / chain / policy | 防火墙 / 规则 / 链 / 策略 |
| tunnel / interface / kernel / module | 隧道 / 接口 / 内核 / 模块 |
| process / program / user / password / account | 进程 / 程序 / 用户 / 密码 / 账户 |
| resolver / name server / domain / zone / record / referral | 解析器 / 域名服务器 / 域名 / 区域 / 记录 / 转介 |
| self-check question | 自测题 |
| step (in a list) | 第 N 步 |

### Titles

| Lab | 中文标题 |
|---|---|
| arp-cache-poisoning | ARP 缓存投毒攻击实验 |
| buffer-overflow-arm64 | 缓冲区溢出攻击实验（服务器版，ARM64） |
| clickjacking | 点击劫持攻击实验 |
| csrf | 跨站请求伪造（CSRF）攻击实验 |
| dns-in-a-box | 动手搭建 DNS |
| dns-local | 本地 DNS 攻击实验 |
| dns-rebinding | DNS 重绑定攻击实验 |
| environment-variable-setuid | 环境变量与 Set-UID 程序实验 |
| firewall | 防火墙探索实验 |
| firewall-evasion | 防火墙绕过实验 |
| format-string | 格式化字符串攻击实验 |
| hash-length-extension | 哈希长度扩展攻击实验 |
| icmp-redirect | ICMP 重定向攻击实验 |
| md5-collision | MD5 碰撞攻击实验 |
| mitnick | Mitnick 攻击实验 |
| padding-oracle | Padding Oracle 攻击实验 |
| pki | 公钥基础设施（PKI）实验 |
| race-condition | 竞态条件漏洞实验 |
| random-number | 伪随机数生成实验 |
| rsa | RSA 公钥加密与签名实验 |
| secret-key-encryption | 对称密钥加密实验 |
| shellcode | Shellcode 开发实验 |
| shellshock | Shellshock 攻击实验 |
| sniffing-spoofing | 数据包嗅探与伪造实验 |
| sql-injection | SQL 注入攻击实验 |
| tcp-attacks | TCP/IP 攻击实验 |
| tls | 传输层安全（TLS）实验 |
| vpn | 虚拟专用网络（VPN）实验 |
| vpn-tunnel | VPN 隧道实验 |
| xss | 跨站脚本（XSS）攻击实验 |

### Size

A web lab's page code, HTML included, is close to its budget (155 KB gzip). The Chinese pages of the web
labs (`xss`, `csrf`, `sql-injection`, `clickjacking`, `dns-rebinding`) should fit it too: say things once,
plainly, and the Chinese is usually shorter than the English. Chinese takes 3 bytes a character in UTF-8
and gzip packs it less tightly than English, so a translated page may add `BUDGET.translationExtraBytes`
(3 KB) to its budget (`src/budgets.ts`, `test/web/build.test.ts`). The English pages carry only the
language picker and `LANG_HEAD` of all this (about 0.4 KB gzip).
