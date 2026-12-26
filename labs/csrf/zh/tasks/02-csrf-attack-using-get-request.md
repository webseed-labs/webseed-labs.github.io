Alice 不肯把 Samy 加为 Elgg 好友。于是 Samy（由你扮演）通过电子邮件或 Elgg 帖子，给她发一个指向他网站 `www.attacker32.com` 的链接。Alice 登录着 Elgg 时一打开链接，他的网页就让她的浏览器向 Elgg 发出请求，把 Samy 加为她的好友。

1. 弄清真正的加好友请求长什么样：打开网络工具（任务 1），以 Samy 身份登录 Elgg，加某人为好友。这是一个 GET 请求。它带着两个看起来古怪的参数 `__elgg_ts` 和 `__elgg_token`，供 Elgg 的 CSRF 防御措施使用：不带正确值的请求会被拒绝。SEED 关掉了这个防御措施，所以你伪造的请求可以不带它们。
2. 在 `~/lab/attacker` 的 `addfriend.html` 里做这个网页。它必须在 Alice 一打开时就生效，不需要点击，而且不能用 JavaScript。提示：`img` 标签会让浏览器自动发出 GET 请求。
3. 以 Alice 的身份试一试：以 `alice` 登录 Elgg，然后打开这个网页。攻击者网站提供它的地址是：

   ```
   http://www.attacker32.com/addfriend.html
   ```

> **Questions:** Alice 从没请求把 Samy 加为好友。伪造的请求里是什么让 Elgg 把它当成她发的？参见[跨站请求伪造](#concepts-cross-site-request-forgery)。

> **Note:** 较新的 Firefox 会扣下某些跨站请求的 Cookie，所以用图片标签伪造的 GET 请求会失败。SEED 建议换一种方式伪造请求（比如像任务 3 那样用 JavaScript），或者找到并解除这个限制。限制在 `Privacy & Security` 页面（`about:preferences#privacy`）里。在 SEED 的 SEEDUbuntu 20.04 虚拟机上，图片标签有效。这里的 Firefox 是较新的版本（Firefox ESR 153），但 WebSeed 已经解除了这个限制。Firefox 接受所有 Cookie，所以图片标签和在 SEED 的虚拟机上一样有效。WebSeed 在 Firefox 每次启动时都会重新这样设置，所以你在 `about:preferences#privacy` 里的改动只保留到 Firefox 重启为止。

> **Differs from SEED:** SEED 的讲义用“HTTP Header Live”插件查看请求；这里改用 Firefox 的网络工具。

> **Check:** 检查先删除 Alice 和 Samy 之间的好友关系（无论哪个方向）。然后它在你的 Firefox 里开一个隐藏标签页，以 Alice 身份登录，打开 `http://www.attacker32.com/addfriend.html`。之后如果 Samy 是 Alice 的好友，并且是这次访问加上的，就通过。检查运行时不要使用 Elgg：如果在此期间有任何人用了它，检查就无法判断自己的访问做了什么，结果是不通过。
