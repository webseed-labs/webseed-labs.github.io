# Authoring a lab film's Chinese version

Every lab has its English film: `labs/LAB.py`, rendered to `build/LAB/`. Its Chinese version is
`labs/zh/LAB.py`, rendered to `build/zh/LAB/`: the same ideas, pictures and pacing standard, with Chinese
narration, captions and board text. The Chinese films are published as `../zh/LAB.mp4` with
their posters `../zh/LAB.webp`; they are not on the site yet (`../README.md`).

`AUTHORING.md` still applies in full (picture rules, pacing, review steps, the shapes API). This file adds
what changes for Chinese.

The pilot was `labs/zh/arp-cache-poisoning.py`. Compare it line by line with `labs/arp-cache-poisoning.py`,
and look at `build/zh/arp-cache-poisoning/sheet-beats.png` and full-size frames from its `film.mp4`.

## Running

From `videos/source/engine`:

    python3 run.py LAB --lang zh --plan
    python3 run.py LAB --lang zh

The voice is Edge's zh-CN-YunxiNeural at -4%, as in every Chinese film. To publish, copy
`build/zh/LAB/film.mp4` to `videos/zh/LAB.mp4` and `build/zh/LAB/poster.webp` to `videos/zh/LAB.webp`.

## Start from the English storyboard

Copy `labs/LAB.py` to `labs/zh/LAB.py` and translate it. Keep the scenes, shapes, drags and POSTER unless the
Chinese wording or text widths need a change. Positions computed with `f.tw()` follow the Chinese text; hard-coded
positions that fitted an English word may not: check every label in full-size frames.

## Narration (LINES)

* Simplified Chinese, Mainland usage, spoken Mandarin for self-learners. Short, natural sentences, the way a
  teacher would say them out loud. Translate the meaning, not the words. Keep the English film's facts and order;
  add nothing that `labs/LAB/learn.md` does not support.
* Each LINES entry is one caption line. About 22 characters at most reads comfortably; the check refuses a
  line wider than 1152 px (about 32 characters).
* Full-width punctuation: ，。：？！、；（）. A sentence ends with 。？！ or ：, and each sentence is one recording,
  as in English. A caption drops a line's closing ，or 。 by itself, as Chinese subtitles do: keep them in LINES.
* A half-width space between Chinese and Latin letters or digits: "ARP 缓存", "10.9.0.6 是 B 的 MAC",
  "用 Scapy 伪造". None next to Chinese punctuation.
* Terms: use the glossary below. Keep acronyms and protocol, tool, command, function and field names in Latin
  (ARP, MAC, SYN, TTL, iptables, Scapy, strcpy, printf, %n, /bin/sh). Where the English film names a term in
  full, give its Chinese name once ("ARP，也就是地址解析协议").
* Length: about the English film's (within 10 s). Most land at 330 to 420 units: the report's `words` counts
  each Chinese character, and each Latin word, as one.
* Spoken forms: ("caption", "spoken") where Yunxi needs help, as English does. arpwatch → "ARP watch"; symbols
  the voice would skip or misread spelt out: %n → "百分号 n", /bin/sh → "bin sh", 0x41 → "零 x 四一",
  ' OR 1=1 → "单引号 OR 1 等于 1". Edge reads IP addresses and digits (10.9.0.6), English words and
  letter-by-letter acronyms by itself.

## Anchors

`f.at(line, word)`: `word` must match one of the spoken words of that line. The voice splits Chinese into words
(实验, 缓存, 投毒, 10.9.0.6). It matches the word itself, then a word it starts, then a word holding it, so a one-
or two-character anchor works ("网卡", "广播"). Avoid particles that repeat (的, 了, 是, 在): the first word of the
line holding the string wins. When an anchor fails, the plan prints the line's words; they are also in
`build/zh/LAB/tts/*.json`.

Chinese word order differs from English: the word a drawing illustrates may come earlier or later in the
sentence. Move the anchor to where the Chinese says it, and reorder drawings within the beat if needed (the object,
then its label).

## Board text

* Write in Chinese what the English film wrote in English words. Keep values, code, addresses, commands, URLs,
  HTML, SQL and names (A, B, M, alice, X-Terminal) as they are. Translate the words of a drawn page or form only
  where the English was explanatory.
* Chinese characters (`engine/hanzi.py`) stand about 1.4 caps tall and advance 1.33 caps. Main labels 28 to 34,
  notes at least 24 (gray notes at 24 to 26 read at full size), titles 34. A label that was long in English is
  often short in Chinese, and the reverse: place with `f.tw()` and check for overlaps.
* TITLE: from the table below.
* Every character needs handwriting: `engine/hanzi/medians.json` has 9,574, and the check refuses any it lacks.
  (It is made from Make Me a Hanzi's data by `engine/hanzi/make_medians.py`, under the Arphic Public License.)
  Full-width punctuation drawn: ，、。：；？！（）《》·. Curly quotes “ ” become straight ones.

## Pacing and checks

As AUTHORING.md: no PROBLEMS, LAG or IDLE; no long run of x2.2 beats (the Chinese pilot has 13 of its 37 beats at
x2.2, its English film 12); scale 9k or more; at least one drag; read the sheet, full-size frames at each scene end,
and the poster. A Chinese character takes about 0.35 s to write at 28 to 34 px, so a 6-character label is about 2 s.
If a beat is fast because of a long label, shorten it (Chinese can be terse: "一遍遍地伪造") or move it to a quieter
beat.

## Before publishing

For each film, compare with its English film: duration (within 10 s), words (units), scenes, drags, POSTER and
fast beats. Read the narration against the English one: the Chinese should say nothing the English film does not.

## Glossary

| English | 中文 |
|---|---|
| attacker / victim | 攻击者 / 受害者 |
| server / client / host | 服务器 / 客户端 / 主机 |
| router / switch | 路由器 / 交换机 |
| packet / frame / header / payload | 数据包 / 帧 / 头部 / 载荷 |
| request / reply (ARP, DNS) / response (HTTP) | 请求 / 回复 / 响应 |
| cache / cache poisoning | 缓存 / 缓存投毒 |
| spoof (a packet) / spoofing | 伪造 / 欺骗（IP 欺骗） |
| sniff / sniffing | 嗅探 |
| forge / forged | 伪造 / 伪造的 |
| man in the middle | 中间人（中间人攻击） |
| encrypt / decrypt / encryption | 加密 / 解密 / 加密 |
| plaintext / ciphertext | 明文 / 密文 |
| key / secret key / public key / private key | 密钥 / 对称密钥（密钥） / 公钥 / 私钥 |
| block cipher / mode / IV / padding | 分组密码 / 模式 / 初始向量（IV） / 填充 |
| hash / collision / MAC (message authentication code) | 哈希 / 碰撞 / 消息认证码（MAC） |
| signature / certificate / CA | 签名 / 证书 / 证书颁发机构（CA） |
| handshake / session | 握手 / 会话 |
| stack / heap / buffer / overflow | 栈 / 堆 / 缓冲区 / 溢出 |
| return address / frame pointer / stack frame | 返回地址 / 帧指针 / 栈帧 |
| shellcode / root shell | shellcode / root shell |
| privilege / Set-UID program | 权限 / Set-UID 程序 |
| environment variable | 环境变量 |
| race condition / vulnerability / exploit | 竞态条件 / 漏洞 / 利用 |
| injection / script / cookie | 注入 / 脚本 / Cookie |
| same-origin policy / origin | 同源策略 / 源 |
| browser / web page / form | 浏览器 / 网页 / 表单 |
| firewall / rule / chain / policy | 防火墙 / 规则 / 链 / 策略 |
| tunnel / interface / kernel | 隧道 / 接口 / 内核 |
| process / program / user / password | 进程 / 程序 / 用户 / 密码 |
| resolver / name server / domain / zone / record | 解析器 / 域名服务器 / 域名 / 区域 / 记录 |
| defences / this lab | 防御 / 本实验 |

## Titles

| Lab | TITLE |
|---|---|
| arp-cache-poisoning | ARP 缓存投毒 |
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
