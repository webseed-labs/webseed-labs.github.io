// The home and licences pages' words (site/render.ts), in each of the site's languages. Values that
// hold HTML say so; the rest are text, which render.ts escapes.
import type { Lang } from "../src/lab/locale.ts";
import type { Category } from "../src/lab/manifest.ts";

const REPO = "https://github.com/webseed-labs/webseed-labs.github.io";

export const PAGE_WORDS = {
  links: { labs: "Labs", how: "How a lab works", need: "What you need", licences: "Licences" },
  /** The site bar's links' name. */
  siteNav: "Site",
  homeTitle: "WebSeed: SEED labs in your browser",
  heroTitle: "SEED Security Labs in your browser",
  lede: "Hands-on security exercises from SEED Labs, by Wenliang Du, to work through at your own pace. Each lab starts a small Linux machine in the page, with its tools beside the instructions. You install nothing, and nothing you do is sent anywhere.",
  choose: "Choose a lab",
  req: "For a laptop or desktop with 8 GB of memory and a recent Chrome, Edge, Firefox or Safari.",
  how: {
    read: ["Read", "The instructions sit beside the machine, one step at a time: a short film and the concepts first, then each task."],
    work: ["Work", "Terminals open on the lab's machines, with the tools and services the tasks use. Web labs add a Firefox window inside the machine."],
    check: ["Check", "Check runs a test inside the machine and says the task passed, or gives a hint. A task without a Check, you mark done yourself. It is feedback for you, not a grade."],
    unstuck: "Get unstuck",
    /** `withHelp`: how many labs have hints and answers. */
    unstuckText: (withHelp: number) =>
      withHelp > 0
        ? `In ${withHelp === 1 ? "one lab" : `${withHelp} labs`} so far, a stuck task offers hints, then a full worked answer, one at a time. You can hide them again and try the task fresh.`
        : "Each task links to the part of the concepts it uses.",
  },
  need: {
    memory: "A laptop or desktop with 8 GB of memory or more. The labs are not made for a phone or tablet.",
    browsers: "Chrome or Edge 137 or later, Firefox 153 or later, or Safari 27 or later: earlier versions cannot run the lab machine.",
    /** The measured first visits: `lo` and `hi` in MB, `labs` how many were measured, `date` when (HTML-escaped by the caller). */
    firstVisit: (lo: number, hi: number, labs: number, date: string) =>
      `The first visit to a lab downloads its machine: ${lo === hi ? `about ${hi} MB` : `${lo} to ${hi} MB`}, as measured on ${labs === 1 ? "one lab" : `${labs} labs`} on ${date}, and more once a web lab starts Firefox. Later visits use the browser's cache.`,
    window: "A normal window, not a private one: the browser deletes a lab's files once its private windows close. If you use one, Export before you close it.",
  },
  catalogue: {
    intro: (n: number) => `${n} of SEED's labs in four areas. Each says how many tasks it has, how many a Check can test, and whether it keeps SEED's tasks or adapts them.`,
    /** HTML: `link` is the first lab, linked. */
    start: (link: string, help: boolean) => `New here? Start with ${link}: it opens with the ideas you need${help ? ", and has hints and answers" : ""}.`,
    /** The first lab's name in the "New here?" line. */
    startTitle: (title: string) => title.replace(/ Lab$/, ""),
    areas: "Lab areas",
    absent: "SEED labs that are not here, and why",
  },
  status: { faithful: "Same tasks as SEED.", adapted: "Adapted." },
  facts: (tasks: number, checks: number, help: boolean) =>
    [`${tasks} ${tasks === 1 ? "task" : "tasks"}`, checks === 0 ? "no Checks" : `${checks} ${checks === 1 ? "Check" : "Checks"}`, ...(help ? ["hints and answers"] : [])].join(" · "),
  categories: { crypto: "Cryptography", software: "Software security", network: "Network security", web: "Web security" } as Record<Category, string>,
  /** SEED's labs that WebSeed does not have, and why (spec 9, "Dropped"). */
  notHere: [
    ["Buffer Overflow (Set-UID) and Return-to-libc", "they are 32-bit x86 labs, which SEED does not port to arm64."],
    ["Dirty COW", "it needs a vulnerable kernel, and the lab machine runs Linux 7.3."],
    ["Heartbleed", "it runs only on Ubuntu 12.04."],
    ["Meltdown and Spectre", "the emulated CPU has no speculative-execution side channel."],
    ["BGP, Morris Worm, DNS Infrastructure and DNSSEC", "they are built on SEED's Internet Emulator, with dozens of hosts."],
    ["DNS Remote (Kaminsky)", "the lab machine's BIND, a current one, no longer caches the spoofed records the attack needs, and no setting brings SEED's behaviour back."],
    ["Firewall VPN", "SEED has not published it; Firewall Evasion, which is here, replaced it."],
    ["Clickjacking (Elgg)", "SEED's is a README with no handout or files. The Clickjacking lab here is SEED's Cupcakes version."],
    ["Mobile and Blockchain", "they are outside WebSeed's scope."],
  ] as ReadonlyArray<readonly [string, string]>,
  /** How a "not here" lab and its reason join: "<strong>Dirty COW</strong>: it needs…". */
  notHereJoin: ": ",
  yours: {
    title: "Your work stays with you",
    /** HTML. */
    text: `The lab machine runs on your own computer and has no Internet connection. Each lab keeps your files, Check results and the help you opened in this browser, so you can close the tab and carry on later; Reset lab starts again. Export downloads a copy of your files, shell history, terminal transcripts and Check results. WebSeed's <a href="${REPO}">source code is public</a>.`,
  },
  teach: {
    title: "Teaching with it",
    /** HTML: `link` is the example lab's address, linked. */
    items: (link: string) => [
      `Show a lab in a lecture or a demo from its link, such as ${link}: there is no VM image, no server and no account.`,
      `A lab marked "Same tasks as SEED" keeps SEED's tasks, so SEED's handout and your notes for it still fit. An adapted lab's notes say what differs.`,
      "Labs with hints and answers show a full worked answer to anyone who asks for it.",
    ],
    text: "WebSeed is for learning: Checks and answers help students judge their own work, and prove nothing, as SEED's labs and their answers are public. It does not connect to a learning management system.",
  },
  /** HTML; `licences` is the licences page's address. */
  foot: (licences: string) =>
    `The labs are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du, under CC BY-NC-SA 4.0. The lab machine is <a href="https://github.com/pithings/unkernel">unkernel</a>'s Linux, running in WebAssembly. See the <a href="${licences}">licences</a>.`,
  licences: {
    title: "Licences",
    pageTitle: "Licences · WebSeed",
    /** HTML. */
    own: `WebSeed's own code is under the <a href="${REPO}/blob/main/LICENSE">MIT licence</a>; its source is at <a href="${REPO}">github.com/webseed-labs</a>.`,
    /** HTML. */
    glass: `Where text passes beneath the controls' glass, it bends at the rim through code adapted from <a href="https://github.com/xenitv1/liquid-glass-skill">liquid-glass-skill</a> by Xenit (Mehmet), under the MIT licence: <a href="/licenses/liquid-glass-skill.txt">liquid-glass-skill's LICENSE</a>.`,
    labs: "Labs",
    /** HTML. */
    labsText: `The lab instructions and files are adapted from <a href="https://seedsecuritylabs.org/">SEED Labs</a> by Wenliang Du and keep their licence, <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>. Each lab page links to the lab it adapts. The Chinese pages translate them, under the same licence. This site is non-commercial.`,
    films: "Lab films",
    /** HTML. */
    filmsText: `Each lab opens with a short film, drawn and narrated from its instructions and under their licence, CC BY-NC-SA 4.0. The films' source is in the repository's <a href="${REPO}/tree/main/videos">videos directory</a>.`,
    /** HTML. */
    filmItems: [
      `Music: "Easy Lemon" Kevin MacLeod (<a href="https://incompetech.com/">incompetech.com</a>), licensed under Creative Commons: By Attribution 4.0 License, <a href="https://creativecommons.org/licenses/by/4.0/">creativecommons.org/licenses/by/4.0</a>.`,
      `Sound effects: Kenney's <a href="https://kenney.nl/assets/interface-sounds">Interface Sounds</a> and <a href="https://kenney.nl/assets/rpg-audio">RPG Audio</a>, under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>.`,
      "The narration is a synthetic voice, Microsoft's Andrew (Multilingual) neural voice; the Chinese films', Microsoft's Yunxi neural voice.",
      `The Chinese films' handwriting follows the stroke data of <a href="https://github.com/skishore/makemeahanzi">Make Me a Hanzi</a>, derived from the Arphic PL KaitiM GB and Arphic PL UKai fonts, under the <a href="${REPO}/blob/main/videos/source/engine/hanzi/ARPHICPL.TXT">Arphic Public License</a>.`,
    ],
    machine: "The lab machine",
    /** HTML: the SDK's version, and its directory on the site. */
    sdk: (v: string, dir: string) =>
      `unkernel ${v}, under MIT and GPL-2.0: <a href="${dir}LICENSE">unkernel's LICENSE</a>, <a href="${dir}LICENSE-MIT">unkernel's LICENSE-MIT</a> and <a href="${dir}THIRD-PARTY.md">unkernel's third-party notices</a>.`,
    disk: "The disk holds Debian 13 packages, each under its own licence. Inside the lab machine, <code>/usr/share/doc/PACKAGE/copyright</code> gives each package's terms.",
    wterm: (v: string, dir: string) => `The terminal is <a href="https://wterm.dev/">wterm</a> ${v}, under the Apache License 2.0: <a href="${dir}LICENSE">wterm's LICENSE</a>.`,
    wland: (v: string, dir: string) =>
      `Web labs show the lab machine's Firefox through <a href="https://github.com/pithings/wland">wland</a> ${v}. Its compositor, <code>wland.wasm</code>, is under the Mozilla Public License 2.0, and its source is at <a href="https://github.com/pithings/wland">github.com/pithings/wland</a>. Its JavaScript is under the MIT licence. Both texts: <a href="${dir}LICENSE">wland's LICENSE</a>.`,
    fonts: "Fonts",
    fontsText: "The Classic style uses your computer's own fonts. The other styles use these fonts, served from this site and downloaded only when you pick the style, under the SIL Open Font License 1.1:",
    /** HTML: a font, the style that uses it, and its licence's address. */
    font: (name: string, style: string, href: string) => `${name} (${style}): <a href="${href}">${name}'s OFL.txt</a>.`,
    /** HTML. */
    foot: (home: string) => `<a href="${home}">Back to the labs</a> · <a href="${REPO}">Source on GitHub</a>`,
  },
  /** The styles' names in the picker and on the licences page (site/client/styles.ts's ids). */
  styles: { classic: "Classic", cyberpunk: "Cyberpunk", steampunk: "Steampunk", atompunk: "Atompunk" } as Record<string, string>,
};

export type PageWords = typeof PAGE_WORDS;

export const PAGE_WORDS_ZH: PageWords = {
  links: { labs: "实验", how: "实验怎么做", need: "运行要求", licences: "许可" },
  siteNav: "站点",
  homeTitle: "WebSeed：在浏览器里做 SEED 实验",
  heroTitle: "在浏览器里做 SEED 安全实验",
  lede: "杜文亮（Wenliang Du）SEED Labs 里的动手安全练习，按自己的节奏来做。每个实验都在页面里启动一台小型 Linux 机器，工具就在说明旁边。什么都不用安装，你的操作也不会发送到任何地方。",
  choose: "选择实验",
  req: "需要一台有 8 GB 内存的笔记本或台式机，以及较新的 Chrome、Edge、Firefox 或 Safari。",
  how: {
    read: ["读", "说明就在机器旁边，一步一步来：先看短片、读概念，再逐个做任务。"],
    work: ["做", "终端连着实验的各台机器，任务要用的工具和服务都已备好。Web 实验还会在机器里打开一个 Firefox 窗口。"],
    check: ["检查", "检查会在机器里运行一项测试，告诉你任务是否通过；没通过时给出提示。没有检查的任务，由你自己标记完成。这是给你的反馈，不是评分。"],
    unstuck: "卡住时",
    unstuckText: (withHelp) =>
      withHelp > 0
        ? `目前有 ${withHelp} 个实验提供帮助：任务卡住时，你可以一条条查看提示，最后查看完整的解答。看过的内容可以再隐藏起来，从头再做一遍。`
        : "每个任务都链接到它用到的概念。",
  },
  need: {
    memory: "一台内存 8 GB 或以上的笔记本或台式机。这些实验不是为手机或平板设计的。",
    browsers: "Chrome 或 Edge 137 及以上、Firefox 153 及以上，或 Safari 27 及以上。更早的版本运行不了实验机器。",
    firstVisit: (lo, hi, labs, date) =>
      `第一次打开一个实验时，会下载它的机器：${lo === hi ? `约 ${hi} MB` : `${lo} 到 ${hi} MB`}（${date} 在 ${labs} 个实验上测得）；Web 实验启动 Firefox 后还会再下载一些。之后的访问使用浏览器的缓存。`,
    window: "用普通窗口，不要用隐私窗口：隐私窗口全部关闭后，浏览器会删掉实验的文件。如果用了隐私窗口，关闭前先导出。",
  },
  catalogue: {
    intro: (n) => `SEED 的 ${n} 个实验，分四个方向。每个实验都标明有几个任务、其中几个能用检查测试，以及是保留了 SEED 的任务还是做了改编。`,
    start: (link, help) => `第一次来？从${link}开始：它先讲你需要的概念${help ? "，还提供提示和答案" : ""}。`,
    startTitle: (title) => title,
    areas: "实验方向",
    absent: "这里没有的 SEED 实验，以及原因",
  },
  status: { faithful: "与 SEED 的任务相同。", adapted: "有改编。" },
  facts: (tasks, checks, help) => [`${tasks} 个任务`, checks === 0 ? "没有检查" : `${checks} 个检查`, ...(help ? ["提示和答案"] : [])].join(" · "),
  categories: { crypto: "密码学", software: "软件安全", network: "网络安全", web: "Web 安全" },
  notHere: [
    ["缓冲区溢出（Set-UID 版）和 Return-to-libc", "它们是 32 位 x86 实验，SEED 没有把它们移植到 arm64。"],
    ["Dirty COW", "它需要有漏洞的内核，而实验机器运行的是 Linux 7.3。"],
    ["Heartbleed", "它只能在 Ubuntu 12.04 上运行。"],
    ["Meltdown 和 Spectre", "模拟的 CPU 没有推测执行侧信道。"],
    ["BGP、Morris 蠕虫、DNS 基础设施和 DNSSEC", "它们建立在 SEED 的互联网模拟器上，有几十台主机。"],
    ["远程 DNS 攻击（Kaminsky）", "实验机器上的 BIND 是当前版本，不再缓存攻击需要的伪造记录，也没有哪项设置能恢复 SEED 环境里的行为。"],
    ["防火墙 VPN", "SEED 没有发布它；这里的防火墙绕过实验取代了它。"],
    ["点击劫持（Elgg 版）", "SEED 的这个版本只有一份 README，没有讲义和文件。这里的点击劫持实验是 SEED 的 Cupcakes 版本。"],
    ["移动安全和区块链", "它们不在 WebSeed 的范围内。"],
  ],
  notHereJoin: "：",
  yours: {
    title: "你的工作只留在你这里",
    text: `实验机器运行在你自己的电脑上，不连接互联网。每个实验都把你的文件、检查结果和你打开过的帮助保存在这个浏览器里，所以你可以关掉标签页，以后接着做；重置实验会从头开始。导出会下载一份你的文件、shell 历史、终端记录和检查结果。WebSeed 的<a href="${REPO}">源代码是公开的</a>。`,
  },
  teach: {
    title: "用于教学",
    items: (link) => [
      `在课堂或演示中直接用链接打开实验，例如 ${link}：不需要虚拟机镜像、服务器或账号。`,
      "标为“与 SEED 的任务相同”的实验保留了 SEED 的任务，所以 SEED 的讲义和你为它写的笔记仍然适用。改编过的实验会在说明里写明不同之处。",
      "提供提示和答案的实验，会把完整的解答展示给任何点开它的人。",
    ],
    text: "WebSeed 用于学习：检查和答案帮学生判断自己的工作，但证明不了什么，因为 SEED 的实验和答案都是公开的。它不接入任何学习管理系统。",
  },
  foot: (licences) =>
    `这些实验改编自杜文亮（Wenliang Du）的 <a href="https://seedsecuritylabs.org/">SEED Labs</a>，采用 CC BY-NC-SA 4.0 许可。实验机器是 <a href="https://github.com/pithings/unkernel">unkernel</a> 的 Linux，运行在 WebAssembly 中。详见<a href="${licences}">许可</a>。`,
  licences: {
    title: "许可",
    pageTitle: "许可 · WebSeed",
    own: `WebSeed 自身的代码采用 <a href="${REPO}/blob/main/LICENSE">MIT 许可</a>，源代码在 <a href="${REPO}">github.com/webseed-labs</a>。`,
    glass: `文字从控件的玻璃下经过时，会在玻璃边缘弯折。这段代码改编自 Xenit (Mehmet) 的 <a href="https://github.com/xenitv1/liquid-glass-skill">liquid-glass-skill</a>，采用 MIT 许可：<a href="/licenses/liquid-glass-skill.txt">liquid-glass-skill 的 LICENSE</a>。`,
    labs: "实验",
    labsText: `实验的说明和文件改编自杜文亮（Wenliang Du）的 <a href="https://seedsecuritylabs.org/">SEED Labs</a>，沿用其许可 <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>。每个实验页面都链接到它改编的原实验。中文页面是这些内容的翻译，采用同样的许可。本站为非商业用途。`,
    films: "实验短片",
    filmsText: `每个实验都以一段短片开头，根据实验说明绘制和配音，采用同样的 CC BY-NC-SA 4.0 许可。短片的源文件在仓库的 <a href="${REPO}/tree/main/videos">videos 目录</a>里。`,
    filmItems: [
      `音乐："Easy Lemon" Kevin MacLeod (<a href="https://incompetech.com/">incompetech.com</a>), licensed under Creative Commons: By Attribution 4.0 License, <a href="https://creativecommons.org/licenses/by/4.0/">creativecommons.org/licenses/by/4.0</a>.`,
      `音效：Kenney 的 <a href="https://kenney.nl/assets/interface-sounds">Interface Sounds</a> 和 <a href="https://kenney.nl/assets/rpg-audio">RPG Audio</a>，采用 <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0 1.0</a>。`,
      "旁白是合成语音：英文短片用微软的 Andrew（Multilingual）神经语音，中文短片用微软的云希（Yunxi）神经语音。",
      `中文短片里的手写汉字依照 <a href="https://github.com/skishore/makemeahanzi">Make Me a Hanzi</a> 的笔画数据书写。这些数据源自文鼎的 AR PL KaitiM GB 和 AR PL UKai 字体，采用 <a href="${REPO}/blob/main/videos/source/engine/hanzi/ARPHICPL.TXT">Arphic Public License</a>。`,
    ],
    machine: "实验机器",
    sdk: (v, dir) =>
      `unkernel ${v}，采用 MIT 和 GPL-2.0 许可：<a href="${dir}LICENSE">unkernel 的 LICENSE</a>、<a href="${dir}LICENSE-MIT">unkernel 的 LICENSE-MIT</a> 和 <a href="${dir}THIRD-PARTY.md">unkernel 的第三方声明</a>。`,
    disk: "磁盘里是 Debian 13 的软件包，各有各的许可。在实验机器里，<code>/usr/share/doc/PACKAGE/copyright</code> 写明了每个软件包的条款。",
    wterm: (v, dir) => `终端是 <a href="https://wterm.dev/">wterm</a> ${v}，采用 Apache License 2.0：<a href="${dir}LICENSE">wterm 的 LICENSE</a>。`,
    wland: (v, dir) =>
      `Web 实验通过 <a href="https://github.com/pithings/wland">wland</a> ${v} 显示实验机器里的 Firefox。它的合成器 <code>wland.wasm</code> 采用 Mozilla Public License 2.0，源代码在 <a href="https://github.com/pithings/wland">github.com/pithings/wland</a>；它的 JavaScript 采用 MIT 许可。两份许可文本：<a href="${dir}LICENSE">wland 的 LICENSE</a>。`,
    fonts: "字体",
    fontsText: "中文文字和经典样式使用你电脑自带的字体。其他样式的西文使用下面这些字体，由本站提供，只在你选择该样式时下载，采用 SIL Open Font License 1.1：",
    font: (name, style, href) => `${name}（${style}）：<a href="${href}">${name} 的 OFL.txt</a>。`,
    foot: (home) => `<a href="${home}">回到实验列表</a> · <a href="${REPO}">GitHub 上的源代码</a>`,
  },
  styles: { classic: "经典", cyberpunk: "赛博朋克", steampunk: "蒸汽朋克", atompunk: "原子朋克" },
};

/** The home and licences pages' words in `lang`. */
export const pageWordsFor = (lang: Lang): PageWords => (lang === "zh" ? PAGE_WORDS_ZH : PAGE_WORDS);
