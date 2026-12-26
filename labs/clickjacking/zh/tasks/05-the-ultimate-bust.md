任务 4 说明，攻击者页面上的设置能绕过框架破坏这样的前端防御，所以前端防御不足以阻止点击劫持。现代网站和常见浏览器一起提供的后端（服务器端）防御作用更大。

前面几个任务的攻击都依赖一种能力：运行在受害者浏览器里的攻击者页面，抢在正常页面的代码运行任何前端防御之前，取到了正常网站的内容。特殊的 HTTP 响应头部能拿走这种能力。网站在响应里告诉浏览器什么时候可以显示它的内容，这些规则把点击劫持排除在外。这些头部不属于官方的 HTTP 规范，但许多常见的浏览器都会处理它们（[防御](#concepts-defences)）：

- “X-Frame-Options”（XFO），较早的那个。
- “Content-Security-Policy”（CSP），较新、也更流行的那个。它的键值指令组成网站的内容安全策略。这套策略要挡住许多常见的攻击，又保留网站想要的内容共享。它防点击劫持的指令是“frame-ancestors”，列出可以用框架嵌入这个页面的合法父页面。

MDN 上有更多关于 [XFO 头部](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/X-Frame-Options)和 [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP) 的内容。

1. 打开防御者的 Apache 配置文件 `/etc/apache2/sites-available/apache_defender.conf`。
2. 取消随页面发送的 HTTP 响应头部那几行的注释，填好它们来阻止攻击。把 X-Frame-Options 头部设成值 `"DENY"`，让 Content-Security-Policy 头部包含指令 `"frame-ancestors 'none' "`。一次加一个，看看每个头部起什么作用。
3. 每次修改之后，重启 Apache 让它生效：`sudo apache2ctl graceful`。然后打开攻击者的网站，点它的按钮。

> **Note:** 用 `sudo` 编辑这个文件，比如 `sudo nano /etc/apache2/sites-available/apache_defender.conf`。如果 Apache 没有接受你的修改，`sudo apache2ctl configtest` 会说出文件哪里有问题。Firefox 的 Network 面板（开发者工具）会显示页面带来的头部，在 `seed@VM` 标签页里运行 `curl -I http://www.cjlab.com/` 也可以。导出保存的是 `~/lab`，不包括这个文件：要导出它，就把它复制到那里。如果实验启动时 Apache 读不了你编辑过的文件，实验会把它保存为旁边的 `apache_defender.conf.broken`，再放回 SEED 的文件，让网站继续运行；文件顶部的一条说明和检查 5 都会指出这一点。

> **Questions:**
>
> 10. X-Frame-Options HTTP 头部是什么？为什么把它设成“DENY”能阻止攻击？
> 11. Content-Security-Policy 头部是什么？为什么把它设成“frame-ancestors 'none'”能阻止攻击？
> 12. 每加上一个响应头部（一次一个）后，打开攻击者的网站会发生什么？点击按钮时你看到了什么？

**延伸阅读**。点击劫持还可以用本实验以外的方式实现，造成许多别的危害。开放 Web 应用安全项目（OWASP）有一个关于[点击劫持](https://owasp.org/www-community/attacks/Clickjacking)的页面。

> **Differs from SEED:** SEED 在防御者的镜像文件夹里编辑这个文件，然后重新构建并重启容器。这里你编辑 `/etc/apache2/sites-available` 里的那一份，然后运行 `sudo apache2ctl graceful`。

> **Check:** 检查用 `curl` 向防御者的网站请求 `http://www.cjlab.com/`，要求得到 SEED 的页面，带着 X-Frame-Options `DENY`，以及一个 `frame-ancestors` 指令为 `'none'` 的 Content-Security-Policy。然后它在你的 Firefox 的一个隐藏标签页里打开检查自己的页面 `http://www.cjlab-attacker.com/webseed-check/frame.html`。如果 Firefox 拒绝在它的框架里显示防御者的页面，检查就通过。头部生效后，检查 2 到 4 不会通过：这正是本任务要说明的。
