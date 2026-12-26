### 服务器

服务器是 SEED 的 Flask 程序，在这台机器上以 `www.seedlab-hashlen.com`（`10.9.0.80`）运行。服务器接受两个命令：`lstcmd` 列出 `LabHome` 里的文件，`download` 返回 `LabHome` 里的一个文件。

### 文件

你的工作文件夹是 `~/lab`（`/home/seed/lab`）。服务器的文件在 `~/lab/image_flask/app`。`www` 文件夹放它的代码，`LabHome` 放 `key.txt`（`uid:key` 对的列表）和 `secret.txt`。

服务器运行的就是这个文件夹里的代码。在任务 4 里编辑 `www/lab.py` 后，运行 `sudo restart-server`：它用你改过的代码重启服务器；如果代码有错，它会打印出错误。

### 工具

机器上装有 `curl`、`gcc`、`openssl`、`python3` 和 `sha256sum`。机器不能上网，也没有网页浏览器。用 `curl` 发请求。

### 检查

任务 3 和 4 有检查按钮。检查 3 读服务器的请求日志，这份日志只有 root 能读。检查 4 自己向运行中的服务器发两个请求。两者都不改动你的文件。每个任务末尾的“检查”框写明了这项检查看什么。

> **Differs from SEED:** SEED 在容器里运行服务器，并使用网页浏览器。这里服务器是这台机器上的普通进程，用容器的地址，你用 `curl` 发请求。在任务 4 里，SEED 在你编辑服务器代码后重建容器；这里改为运行 `sudo restart-server`。WebSeed 为检查 3 加了服务器的请求日志。检查按钮是额外加的：SEED 没有。
