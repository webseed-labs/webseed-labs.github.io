### Web 应用

Web 应用运行在这台机器的 `10.9.0.5` 上，它的 MySQL 数据库在 `10.9.0.6`。两者都已经在运行。Web 应用的 URL 是：

```
http://www.seed-server.com
```

`/etc/hosts` 已经把这个名字映射到 `10.9.0.5`。Firefox 在“浏览器”标签页里，它的主页就是应用的登录页面。`curl` 也已经装好。

Firefox 的设置里写着“Your browser is being managed by your organization”：这是 WebSeed 的策略，它禁用了附加组件（一个也装不了），并锁定了几项设置。

### 应用的代码

应用的代码在 `/var/www/SQL_Injection`，和 SEED 的容器里一样。`~/lab/Code`（`/home/seed/lab/Code`）里有一份副本，供你阅读。

用 `sudo` 编辑应用的文件。PHP 在 2 秒内就会用上改过的文件；只有改了 Apache 的配置，才需要用 `sudo apache2ctl graceful` 重启它。

### MySQL 数据库

在 `seed@VM` 标签页里运行 `mysql`。停止实验再回来时，数据库会保留它的数据。想从干净的数据库重新开始，就重新载入 SEED 的表：

```
$ mysql -u root -pdees sqllab_users < ~/lab/sqllab_users.sql
```

### 关于这个 Web 应用

这是一个简单的员工管理应用。员工可以通过它查看和更新自己在数据库里的个人信息。它有两种主要角色。`Administrator` 是特权角色，可以管理每个员工的个人资料。`Employee` 是普通角色，可以查看或更新自己的个人资料。员工如下：

| 姓名 | 员工 ID | 密码 | 工资 | 生日 | SSN |
|---|---|---|---|---|---|
| Admin | 99999 | seedadmin | 400000 | 3/5 | 43254314 |
| Alice | 10000 | seedalice | 20000 | 9/20 | 10211002 |
| Boby | 20000 | seedboby | 50000 | 4/20 | 10213352 |
| Ryan | 30000 | seedryan | 90000 | 4/10 | 32193525 |
| Samy | 40000 | seedsamy | 40000 | 1/11 | 32111111 |
| Ted | 50000 | seedted | 110000 | 11/3 | 24343244 |

他们的昵称、电子邮件、地址和电话号码一开始都是空的。这张表是 SEED 的。SEED 数据库里有些工资和 SSN 与它不同：应用显示的是数据库里的数据。

### 检查

任务 2、3、4 有检查按钮。任务 2 和任务 3 的检查读取一份日志，里面记录了登录页面和 Edit Profile 页面做了什么。WebSeed 用一个小文件记录这份日志，它在应用的每个页面之前运行。只有 Web 服务器和 root 能读这份日志。为了这份日志，这两个页面一次只处理一个请求。如果一个请求运行了 3 秒还没结束，下一个请求就不会运行，它的页面会说明这一点。任务 4 的检查会向它测试的页面发送自己的请求。

每个任务末尾的检查框写明了这个检查要看什么。

> **Differs from SEED:** SEED 在两个 Docker 容器里运行 Web 服务器和数据库。这里它们运行在这台机器上，用的是容器的地址：没有东西要构建或启动，也没有容器要进入 shell。数据库是 MariaDB 11.8，不是 MySQL 8.0，所以错误消息的措辞略有不同（会提到 MariaDB）。PHP 是 8.4，不是 7.4。WebSeed 在每个页面之前运行的那个小文件，还让 PHP 8.4 像 PHP 7.4 那样报告数据库错误。所以你看到的是 SEED 的错误消息。SEED 不记录页面日志；WebSeed 为了检查而记录。检查按钮是额外加的：SEED 没有。
