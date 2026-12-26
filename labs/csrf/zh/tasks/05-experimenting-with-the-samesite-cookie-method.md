现在大多数浏览器都支持 SameSite Cookie。SameSite 是 Cookie 的一个属性，浏览器根据它决定是否给跨站请求带上这个 Cookie。Web 应用如果不想让某个 Cookie 随跨站请求发出，就把它标为 SameSite。如果会话 ID 的 Cookie 这样标记了，跨站请求就都不带会话 ID，也就都发动不了 CSRF 攻击。在这个任务里，你会看到浏览器怎样对待三种 Cookie。

1. 在“浏览器”标签页里打开防御网站 `www.example32.com`（`/etc/hosts` 把它映射到 `10.9.0.5`）：

   ```
   URL: http://www.example32.com/
   ```

   这次访问会设置三个 Cookie：普通的 `cookie-normal`，以及 `cookie-lax` 和 `cookie-strict`，它们是 `Lax` 和 `Strict` 两种类型的 SameSite Cookie。发往服务器的请求通常带着它的所有 Cookie，但 SameSite Cookie 可能被排除在外。

2. 点 Link A，它打开 `example32.com` 上的一个网页。这个网页有三种方式向 `www.example32.com/showcookies.php` 发请求：一个链接、一个发 GET 请求的表单和一个发 POST 请求的表单。逐一试试：`showcookies.php` 会显示浏览器随请求发出的 Cookie。
3. 返回，点 Link B，它打开 `attacker32.com` 上的一个网页，再试同样的三种请求。这个网页和 Link A 的网页一样，只是背景颜色不同。

> **Note:** 防御网站的文件在 `/var/www/defense`（用 `sudo` 编辑），Link B 的网页是 `~/lab/attacker` 里的 `testing.html`，由攻击者网站提供。这里的 Firefox 接受所有 Cookie（见任务 2）；SameSite 属性仍然像这个任务描述的那样起作用。

> **Questions:**
>
> - 每个请求带了哪些 Cookie？为什么有些没带？
> - SameSite Cookie 怎样帮助服务器判断一个请求是跨站的还是同站的？参见[跨站请求](#concepts-cross-site-requests)。
> - 你会怎样用 SameSite Cookie 帮助 Elgg 防御 CSRF？给出大致思路就行，不需要实现。

如果你想更进一步，就修改 Elgg，让它用 SameSite Cookie 防御 CSRF 攻击。
