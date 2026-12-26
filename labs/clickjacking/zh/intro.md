### 两个网站

本实验用到两个网站。一个是虚构商家“Alice's Cupcakes”有漏洞的主页，地址是 `http://www.cjlab.com`。另一个是攻击者的恶意网站 `http://www.cjlab-attacker.com`，它劫持本该落在 Alice's Cupcakes 上的点击。两个网站都已经在这台机器上运行，用的是 SEED 两个容器的地址：

| 网站 | 地址 | 提供的内容 |
|---|---|---|
| `www.cjlab.com`（防御者） | `10.9.0.5` | `/home/seed/lab/defender` |
| `www.cjlab-attacker.com`（攻击者） | `10.9.0.105` | `/home/seed/lab/attacker` |

`/etc/hosts` 已经按 SEED 的 DNS 设置要求映射了这两个名字：

```
10.9.0.5        www.cjlab.com
10.9.0.105      www.cjlab-attacker.com
```

### 防御者的网站

Alice's Cupcakes 的网站由 Apache 提供。它的配置在 `/etc/apache2/sites-available/apache_defender.conf` 里，写明了网站的 URL 和存放代码的文件夹。里面还有几行注释掉的 HTTP 响应头部占位行，你之后会把它们填好，作为防御措施。

```
<VirtualHost *:80>
    # WebSeed: the student's copy of SEED's defender folder (SEED mounts
    # Labsetup/defender at /var/www/defender in the defender's container).
    DocumentRoot /home/seed/lab/defender
    ServerName www.cjlab.com
    # WebSeed: the site also answers to its address, http://10.9.0.5/.
    ServerAlias 10.9.0.5
#    Header set <Header-name> "<value>";
#    Header set Content-Security-Policy " \
#             <directive> '<value>'; \
#           "
</VirtualHost>
```

网站提供的是 `~/lab/defender` 文件夹（也就是 `/home/seed/lab/defender`），所以你改了那里的文件，防御者的 Web 服务器马上就能看到。

### 攻击者的网站

攻击者的网站也由 Apache 提供。它的配置在 `/etc/apache2/sites-available/apache_attacker.conf` 里，在 SEED 的基础上加了两处：它也响应 `http://10.9.0.105/`（`ServerAlias`），还提供检查自己的页面，见下文（`Alias`）：

```
<VirtualHost *:80>
    ServerName www.cjlab-attacker.com
    # WebSeed: the site also answers to its address, http://10.9.0.105/.
    ServerAlias 10.9.0.105
    # WebSeed: the student's copy of SEED's attacker folder (SEED mounts
    # Labsetup/attacker at /var/www/attacker in the attacker's container).
    DocumentRoot "/home/seed/lab/attacker"
    DirectoryIndex attacker.html
    # WebSeed: the Checks' own page, which frames the defender's site, from a
    # folder only root can change (lib/webseed-clickjacking.conf).
    Alias /webseed-check/ /var/www/clickjacking-check/
</VirtualHost>
```

网站提供的是 `~/lab/attacker` 文件夹，所以你改了那里的文件，攻击者的 Web 服务器马上就能看到。

### 修改网站

**重要提示**。修改网站之后，你可能需要清除浏览器的缓存才能看到改动（Ctrl+Shift+R 会不用缓存重新载入页面）。修改 Apache 的配置后，需要运行 `sudo apache2ctl graceful`。

用 `sudo` 编辑防御者的 Apache 配置，比如 `sudo nano /etc/apache2/sites-available/apache_defender.conf`（`nano` 和 `vi` 都已安装）。停止实验后，你的修改会保留。

### 测试网站

**测试：防御者**。在 Firefox 里打开 `http://www.cjlab.com`（“浏览器”标签页会打开它）。它显示 Alice's Cupcakes 的页面，这是一家虚构的本地面包店。如果窗口装不下整个网站，用 Ctrl 和 - 缩小（用 Ctrl 和 + 放大），直到装下为止。网站页眉和页脚上的按钮只是占位的，没有真正的链接。

**测试：攻击者**。接着打开 `http://www.cjlab-attacker.com`。它只显示一个按钮，点了会转到一个告诉你“你被黑了”的页面。在真实的攻击中，这个按钮可以执行许多种恶意操作。

攻击者的目标是把这个按钮叠在防御者网页的画面上，这个画面显示在攻击者的网站里。受害者以为自己点的是防御者网页上的按钮，其实点的是恶意按钮。

### Firefox

Firefox 在“浏览器”标签页里，会打开 Alice's Cupcakes。它是 Firefox ESR 153；任务 3 会说明 WebSeed 为那个任务对它做了什么改动。用 Ctrl+- 或 Ctrl++ 缩放只影响当前标签页。Firefox 的设置里写着“Your browser is being managed by your organization”：这是 WebSeed 的策略，它禁用了附加组件（一个也装不了），并锁定了几项设置。

这台机器不能上网，所以页面里指向 Bootstrap 和 Google Fonts 的链接会立即失败。页面用的是 Firefox 自带的字体和样式，看起来和 SEED 的略有不同，元素的位置也稍有偏差。比如，没有 Bootstrap 的样式，页面的 body 周围会保留 Firefox 默认的外边距。

### 检查

任务 2 到任务 5 有检查按钮。检查 2 到 5 在你的 Firefox 的隐藏标签页里扮演受害者，每个标签页有自己的 Cookie 和缓存，大小是 1280×720 像素，缩放 100%。你自己的标签页不受影响，你在自己标签页里设置的缩放也没有关系。检查 2 打开你的攻击者页面，点击受害者在那里看到的 Explore Menu 按钮。检查 3 到 5 用检查自己的页面 `http://www.cjlab-attacker.com/webseed-check/frame.html` 测试防御者的防御措施。这个页面只用一个普通框架显示 `http://www.cjlab.com/`，别的什么也没有（只有 root 能修改它）。检查 4 两样都做。检查 2 需要 7 到 13 秒，检查 3 需要 3 到 9 秒，检查 4 需要 10 到 18 秒；检查 5 需要 4 到 6 秒，缺少头部时不到 1 秒。

每个任务末尾的检查框写明了这个检查要看什么。

> **Differs from SEED:** SEED 在两个 Docker 容器里运行这两个网站。这里它们运行在这台机器上，用的是容器的地址，不用构建、启动或重启任何东西。一个 Apache 按名字提供两个网站，也响应 `http://10.9.0.5/` 和 `http://10.9.0.105/`。网站提供的是 `~/lab/defender` 和 `~/lab/attacker`，在 SEED 里，这两处挂载的是它的 `Labsetup` 文件夹。网站原样提供那里的文件（不支持 PHP、符号链接或 `.htaccess` 文件），这些任务也只需要这些。SEED 重新构建并重启容器的地方，你运行 `sudo apache2ctl graceful`。Firefox 是 Firefox ESR 153，不是 SEED 虚拟机里的 Firefox。在 SEED 的虚拟机上，缩放对网站的每个标签页都生效。SEED 的虚拟机能上网，所以它的页面能载入 Bootstrap 和 Google Fonts；这里不能（WebSeed 测过，失败的链接让页面变慢不到 1 秒，所以保留了它们）。检查按钮是额外加的：SEED 没有。
