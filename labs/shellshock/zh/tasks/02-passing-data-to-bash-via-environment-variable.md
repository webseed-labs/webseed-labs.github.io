要在基于 bash 的 CGI 程序里利用 Shellshock，攻击者必须把数据传给有漏洞的 bash。这些数据还必须放在环境变量里送到（[CGI 程序](#concepts-cgi-programs)）。在这个任务里，你要弄清怎样做到。服务器上还有一个 CGI 程序 `getenv.cgi`，它会打印出自己的所有环境变量。用它可以看到哪些用户数据会进入 CGI 程序的环境变量。

```
#!/bin/bash_shellshock

echo "Content-type: text/plain"
echo
echo "****** Environment Variables ******"
strings /proc/$$/environ            (1)
```

### 任务 2.A：使用浏览器

标着（1）的那一行打印出当前进程中所有环境变量的内容。SEED 要你在这里使用浏览器。浏览器发出请求后，会得到类似下面的结果，你要找出哪些环境变量的值是浏览器设置的：

```
****** Environment Variables ******
HTTP_HOST=www.seed-server.com
HTTP_USER_AGENT=Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:83.0) ...
HTTP_ACCEPT=text/html,application/xhtml+xml,application/xml;q=0.9, ...
HTTP_ACCEPT_LANGUAGE=en-US,en;q=0.5
HTTP_ACCEPT_ENCODING=gzip, deflate
...
```

> **Note:** 这台机器没有浏览器，所以这部分没法用浏览器做。改用下面的 `curl` 部分，并用 `curl -v` 查看请求。

> **Questions:** 请求设置了哪些环境变量的值？

> **Differs from SEED:** SEED 的虚拟机有浏览器，还装了 HTTP Header Live 扩展来抓取请求。这台机器没有浏览器。

### 任务 2.B：使用 `curl`

要把环境变量设成任意值，就得修改浏览器的行为，这太复杂了。`curl` 是一个命令行工具，能让你控制 HTTP 请求里的大部分字段。几个有用的选项：

- `-v` 打印出 HTTP 请求的头部。
- `-A`、`-e` 和 `-H` 设置请求头部中的字段。弄清每个选项设置的是哪个字段。

下面的命令用到了它们：

```
$ curl -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -A "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -e "my data" -v www.seed-server.com/cgi-bin/getenv.cgi
$ curl -H "AAAAAA: BBBBBB" -v www.seed-server.com/cgi-bin/getenv.cgi
```

> **Questions:** `-A`、`-e` 和 `-H` 分别设置请求的哪个字段？`curl` 的哪些选项能把数据注入目标 CGI 程序的环境变量？
