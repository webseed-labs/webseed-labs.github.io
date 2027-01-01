### 网站

这台机器上已经运行着三个网站：有漏洞的 Elgg 网站、用来攻击 Elgg 的攻击者网站，以及防御任务用的网站。

- `www.seed-server.com`，在 `10.9.0.5`：Elgg，文件在 `/var/www/elgg`。
- `www.example32.com`，在 `10.9.0.5`：防御网站，文件在 `/var/www/defense`。
- `www.attacker32.com`，在 `10.9.0.105`：攻击者网站，文件在 `/home/seed/lab/attacker`。

Elgg 的 MySQL 数据库在 `10.9.0.6`。按 SEED 对 DNS 设置的要求，`/etc/hosts` 已经映射好这三个名字。

### Elgg 网站

Apache 给 Elgg 的配置就是 SEED 的 `/etc/apache2/sites-available/apache_elgg.conf`。Elgg 的文件就在这台机器上：用 `sudo` 编辑。PHP 会在两秒内用上改过的文件。改了 Apache 的配置之后，用 `sudo apache2ctl graceful` 重启 Apache。

### 攻击者网站

攻击者网站提供文件夹 `~/lab/attacker` 里的文件：你放进去的网页立刻就能访问。里面已经有 SEED 的代码骨架：任务 2 和任务 3 用的 `addfriend.html` 和 `editprofile.html`，链接到这两个文件的 `index.html`，以及任务 5 用的 `testing.html`。

它按原样提供这些文件（不运行 PHP，也不跟随符号链接）。访问 `http://10.9.0.105/` 也能打开它。

### Firefox

Firefox 在“浏览器”标签页里，主页是 Elgg。它是 Firefox ESR 153，设置为接受所有 Cookie：原因见任务 2。要查看 HTTP 请求、调试 JavaScript，就用它的开发者工具：任务 1 会教你怎么用。它的设置里写着“Your browser is being managed by your organization”：那是 WebSeed 的策略，它还锁定了几项设置。

### MySQL 数据库

你停止实验、之后再回来，数据库的数据都还在。在 `seed@VM` 标签页里运行 `mysql`。想从干净的数据库重新开始，就重新载入 SEED 的数据库（这会让所有人退出登录）：

```
$ mysql -u root -pdees elgg_seed < ~/lab/elgg.sql
```

### 用户账户

Elgg 有这些用户账户：

| 用户名 | 密码 |
|---|---|
| admin | seedelgg |
| alice | seedalice |
| boby | seedboby |
| charlie | seedcharlie |
| samy | seedsamy |

你是攻击者 Samy。检查扮演受害者 Alice。要换用户，就打开 Elgg 自己的菜单（蓝色栏里的 ☰），点 **Log out**。菜单里还有你的 **Profile**，再往下是 **Members**：所有用户。

### 检查

任务 2、3 和 4 有检查按钮。检查 2 和检查 3 让 Alice 登录 Elgg，再在你的 Firefox 里开一个隐藏标签页，打开你在 `www.attacker32.com` 上的网页。这个标签页有自己的 Cookie。你自己的标签页和登录状态不受影响。每次要 5 到 15 秒。检查 4 以 Alice 的身份向 Elgg 发送它自己的请求，之后把她的资料恢复原样。

检查 2 和检查 3 会先撤销它们要找的改动：把 Samy 从 Alice 的好友里删掉，或者清空 Alice 的资料。所以之前的攻击不算数，只有检查自己这次访问造成的改动才算。其中一个运行时，不要使用 Elgg。如果在此期间有任何人用了它（比如加了好友），检查就无法判断自己的访问做了什么，结果是不通过。实验还会把发往三个网站的每个请求连同它带的 Cookie，一到达就记进日志。这些日志只有 root 能读。

每个任务末尾的检查框写明了它的检查看什么。

> **Differs from SEED:** SEED 在三个 Docker 容器里运行 Elgg、攻击者网站和数据库。这里它们运行在这台机器上，用的是那些容器的地址：不用构建或启动什么，也没有容器可进。一个 Apache 按名字提供全部三个网站。攻击者网站提供的是 `~/lab/attacker`；在 SEED 里，这个位置挂载的是它的 `Labsetup/attacker` 文件夹。数据库是 MariaDB 11.8，不是 MySQL 8.0。Elgg 是 SEED 改过的 Elgg 3.3.3，运行在 PHP 8.4 上，而不是 7.4。Elgg 及其数据库库的代码有三处 PHP 8.4 需要的小修复；你看到的是同一个网站。Firefox 是 Firefox ESR 153，设置为接受所有 Cookie（原因见任务 2）。SEED 的讲义在任务 2 和任务 3 中提到“HTTP Header Live”插件；这里的机器没有互联网，装不了任何插件。SEED 不记录请求；WebSeed 为了检查会记录。检查按钮是额外加的：SEED 没有。
