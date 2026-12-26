### 网站

Elgg 运行在这台机器的 `10.9.0.5` 上，它的 MySQL 数据库在 `10.9.0.6`。两者都已在运行。Elgg 的 URL 是：

```
http://www.seed-server.com
```

任务 7 的 CSP 网站也在 `10.9.0.5`：`www.example32a.com`、`www.example32b.com`、`www.example32c.com`、`www.example60.com` 和 `www.example70.com`。按 SEED 的 DNS 设置要求，`/etc/hosts` 已把这六个名字都映射到 `10.9.0.5`：

```
10.9.0.5        www.seed-server.com
10.9.0.5        www.example32a.com
10.9.0.5        www.example32b.com
10.9.0.5        www.example32c.com
10.9.0.5        www.example60.com
10.9.0.5        www.example70.com
```

### 你的机器

这台机器也是攻击者的机器 `10.9.0.1`：你在 `seed@VM` 标签页里输入的命令就在这里运行。用 **+** 可以再开一个终端，比如在一个里让监听程序一直运行，在另一个里输入命令。`curl` 也已装好。

网站的文件都在这台机器上：Elgg 在 `/var/www/elgg`，CSP 网站在 `/var/www/csp`。用 `sudo` 编辑它们。PHP 两秒内就会用上改过的文件。修改 Apache 的配置后，用 `sudo apache2ctl graceful` 重启 Apache。

`~/lab` 里有 SEED 文件的副本：数据库 `elgg.sql`，CSP 网站的配置 `apache_csp.conf` 和网页 `csp/`。

### Firefox

Firefox 在“浏览器”标签页里，主页是 Elgg。按 SEED 的建议，用 Firefox 自带的开发者工具查看 HTTP 请求、调试 JavaScript：准备任务会讲怎么用。Firefox 的设置里写着“Your browser is being managed by your organization”：这是 WebSeed 的策略，它还锁定了几项设置。

### MySQL 数据库

停下实验、以后再回来，数据库的数据仍在。在 `seed@VM` 标签页里运行 `mysql`。要从干净的数据库重来，就再导入一次 SEED 的数据库（这会让所有人退出登录）：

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

你是攻击者 Samy：把代码放进 Samy 的个人资料。检查扮演受害者 Alice 和 Boby。

### 检查

任务 1 到 7 有检查按钮。任务 1 到 6 的检查让一个受害者登录，在你 Firefox 的隐藏标签页里打开一份个人资料。这个标签页有自己的 Cookie，不影响你的标签页和登录。每次需要 10 到 20 秒。检查 6 的两次访问更久，要运行两次，相隔约一分钟（第一次会说明）。检查 7 在隐藏标签页里打开 CSP 网站，不登录。

检查 4 到 6 先撤销它们要找的改动（好友关系；或个人资料，它们会清空它）。所以之前的攻击不算，只有检查自己那次访问带来的改动才算。它们运行时（或检查 6 访问期间）不要使用 Elgg：如果这期间有别人用了 Elgg（比如保存了个人资料），检查就无法判断自己的访问做了什么，会失败。为了能判断，发往实验网站的每个请求一到达，实验就把它和它带的 Cookie 记进日志，只有 root 能读这些日志。

每个任务末尾的“检查”框写明了这项检查看什么。

> **Differs from SEED:** SEED 在两个 Docker 容器里运行 Elgg 和数据库。这里它们在这台机器上运行，用容器的地址：不用构建或启动什么，也没有容器要进入 shell。数据库是 MariaDB 11.8，不是 MySQL 8.0。Elgg 是 SEED 改过的 Elgg 3.3.3，运行在 PHP 8.4 上，不是 7.4；为适应 PHP 8.4，Elgg 及其数据库程序库的代码有三处小修补，你看到的网站不变。SEED 的虚拟机装有“HTTP Header Live”插件；这里的机器不能上网，装不了插件。SEED 不记录请求；WebSeed 为检查而记录。检查按钮是额外加的：SEED 没有。
