现在使用一个已经打过补丁的 bash：`/bin/bash`。

> **Note:** CGI 程序在 `/usr/lib/cgi-bin` 中，用 `sudo` 编辑它们（例如 `sudo nano /usr/lib/cgi-bin/vul.cgi`）。你在 `~/lab` 里的副本只供阅读。

1. 把 CGI 程序的第一行换成这个程序：改成 `#!/bin/bash`。
2. 重做任务 3。

> **Questions:** 你在任务 3 中的每个攻击现在会怎样？为什么？

> **Check:** 检查会读取 `/usr/lib/cgi-bin/vul.cgi` 的第一行，它必须是 `#!/bin/bash`。然后检查向 `vul.cgi` 发送一个自己的 Shellshock 请求，这个请求本会在 `/tmp` 中创建一个文件。当 `vul.cgi` 返回 `Hello World`，并且这个文件不存在时，检查通过。检查不会留下任何文件。
