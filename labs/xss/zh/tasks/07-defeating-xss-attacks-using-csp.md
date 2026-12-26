XSS 能成功，是因为 HTML 让 JavaScript 代码和数据混在一起。解决办法是把代码和数据分开。网页包含 JavaScript 有两种方式：内联，代码写在网页里；链接，代码在外部文件里。

问题出在内联代码。浏览器分不清它来自可信的 Web 服务器还是不可信的用户，也就分不清代码安全还是危险。链接告诉浏览器代码来自哪里，网站于是可以告诉浏览器它信任哪些来源。攻击者也能链接代码，但没法把自己的代码放到那些可信的地方。

内容安全策略（CSP）就是网站告诉浏览器它信任哪些来源的方式。它为防御 XSS 和点击劫持而设计，现在大多数浏览器都支持这个标准。除了脚本，它还能限制图片、音频和视频的来源，以及网页能否放进 iframe（这能防御点击劫持）。这个任务只用 CSP 防御 XSS。

### 实验网站的设置

`/etc/apache2/sites-available` 里的 `apache_csp.conf` 定义了五个网站。它们共用文件夹 `/var/www/csp`，但用其中不同的文件。`example60` 和 `example70` 网站托管 JavaScript 代码。`example32a`、`example32b` 和 `example32c` 是三个 CSP 配置不同的网站，下面会说明。

**修改配置文件**：你要修改 `apache_csp.conf`。用 `sudo` 编辑它，比如 `sudo nano /etc/apache2/sites-available/apache_csp.conf`。然后重启 Apache，让改动生效：

```
$ sudo apache2ctl graceful
```

> **Note:** 如果 Apache 没有用上你的改动，`sudo apache2ctl configtest` 会告诉你文件哪里有错。如果实验启动时 Apache 读不了你改过的 `apache_csp.conf`，实验会把它另存为旁边的 `apache_csp.conf.broken`，并换回 SEED 的文件，让网站照常运行；文件顶部的说明和检查 7 会告诉你。SEED 的原始文件在 `~/lab` 里（`~/lab/apache_csp.conf` 和 `~/lab/csp`）。

**DNS 设置**：`/etc/hosts` 已经把这五个名字映射到 Web 服务器的地址 `10.9.0.5`。

### 实验用的网页

`example32(a|b|c)` 服务器托管同一个网页 `index.html`，它展示 CSP 策略怎样起作用。它有六个区域 `area1` 到 `area6`，一开始都显示“Failed”；还有六段 JavaScript 代码，每段在自己的区域里写上“OK”。所以区域显示 OK，就说明它的代码运行了。网页上还有一个按钮，它的 JavaScript 代码运行时会弹出一条消息。

```html
<html>
<h2 >CSP Experiment</h2>
<p>1. Inline: Nonce (111-111-111): <span id='area1'>Failed</span></p>
<p>2. Inline: Nonce (222-222-222): <span id='area2'>Failed</span></p>
<p>3. Inline: No Nonce: <span id='area3'>Failed</span></p>
<p>4. From self: <span id='area4'>Failed</span></p>
<p>5. From www.example60.com: <span id='area5'>Failed</span></p>
<p>6. From www.example70.com: <span id='area6'>Failed</span></p>
<p>7. From button click:
      <button onclick="alert('JS Code executed!')">Click me</button></p>

<script type="text/javascript" nonce="111-111-111">
document.getElementById('area1').innerHTML = "OK";
</script>

<script type="text/javascript" nonce="222-222-222">
document.getElementById('area2').innerHTML = "OK";
</script>

<script type="text/javascript">
document.getElementById('area3').innerHTML = "OK";
</script>

<script src="script_area4.js"> </script>
<script src="http://www.example60.com/script_area5.js"> </script>
<script src="http://www.example70.com/script_area6.js"> </script>
</html>
```

### 设置 CSP 策略

CSP 是服务器发送的 HTTP 头部。Web 服务器（比如 Apache）和 Web 应用都能设置它，这个实验两种都用。

**由 Apache 配置 CSP**：Apache 能为所有响应设置 HTTP 头部，所以能设置 CSP 策略。下面三个网站中，只有第二个设置了策略（标着 ■ 的几行）：Apache 给 `example32b` 的每个响应加上这个 CSP 头部。

```
# Purpose: Do not set CSP policies
<VirtualHost *:80>
    DocumentRoot /var/www/csp
    ServerName www.example32a.com
    DirectoryIndex index.html
</VirtualHost>

# Purpose: Setting CSP policies in Apache configuration
<VirtualHost *:80>
    DocumentRoot /var/www/csp
    ServerName www.example32b.com
    DirectoryIndex index.html
    Header set Content-Security-Policy " \          ■
             default-src 'self'; \                  ■
             script-src 'self' *.example70.com \    ■
           "
</VirtualHost>

# Purpose: Setting CSP policies in web applications
<VirtualHost *:80>                                  ●
    DocumentRoot /var/www/csp
    ServerName www.example32c.com
    DirectoryIndex phpindex.php
</VirtualHost>
```

**由 Web 应用配置 CSP**：第三个 `VirtualHost` 条目（标着 ●）没有设置策略。但这个网站的入口不是 `index.html`，而是 PHP 程序 `phpindex.php`。下面这个程序给它生成的响应加上 CSP 头部。

```php
<?php
  $cspheader = "Content-Security-Policy:".
               "default-src 'self';".
               "script-src 'self' 'nonce-111-111-111' *.example70.com".
               "";
  header($cspheader);
?>

<?php include 'index.html';?>
```

> **Note:** 这个 PHP 程序是 `/var/www/csp/phpindex.php`：用 `sudo` 编辑它。`phpindex.php` 改动后，PHP 两秒内就会用上。

### 实验任务

1. 在 Firefox 里访问这三个网站：

   ```
   http://www.example32a.com
   http://www.example32b.com
   http://www.example32c.com
   ```

   你在每个网站上看到了什么？为什么？

2. 在三个网站上分别点一下按钮。会发生什么？为什么？
3. 修改 `example32b` 的服务器配置（它的 Apache 配置），让区域 5 和 6 显示 OK。
4. 修改 `example32c` 的服务器配置（它的 PHP 代码），让区域 1、2、4、5 和 6 都显示 OK。
5. CSP 为什么能帮助防止跨站脚本攻击？参见[防御](#concepts-defences)。

> **Differs from SEED:** SEED 把这些网站构建进 Web 服务器的容器镜像。这里它们已经在运行：SEED 的 `apache_csp.conf` 在 `/etc/apache2/sites-available`，SEED 的 `csp` 文件夹就是 `/var/www/csp`。没有镜像要重新构建，也没有容器要往里复制文件。

> **Check:** 检查在你 Firefox 的隐藏标签页里打开 `http://www.example32b.com` 和 `http://www.example32c.com`。通过的条件：`example32b` 上区域 5 和 6 显示 OK（第 3 项），`example32c` 上区域 1、2、4、5 和 6 显示 OK（第 4 项）；两个网站上区域 3 都仍显示 Failed；两个网站发送的仍是 SEED 原样的网页和脚本。
