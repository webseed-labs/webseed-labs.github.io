### 文件

你的工作文件夹是 `~/lab`（`/home/seed/lab`）。里面有 SEED 的密钥生成程序 `keygen.c`（任务 1）、读取 `/dev/urandom` 的程序 `urandom.c`（任务 5），以及一个能编译这两个程序的 `Makefile`：运行 `cd ~/lab && make`。系统已装好 `gcc`、`make`、`openssl`、`python3`（带 PyCryptodome，即 `Crypto` 模块）、`watch` 和 `ent`。这台机器没有鼠标，也不能访问互联网。

### 时区

这台机器的时区是纽约（`America/New_York`），因为任务 2 里的时间都是纽约时间。`date` 命令按这个时区读入和打印时间。

### 检查

任务 2 有检查按钮。把你在任务 2 中找到的密钥写进 `~/lab/key.txt`：检查会读取这个文件，不做任何修改。任务 2 末尾的检查框写明了它看什么。

> **Differs from SEED:** SEED 的实验在一台有鼠标和键盘的虚拟机上运行。这个实验在你的浏览器里运行，用的内核也更新。这个内核的随机性和 SEED 讲义描述的内核表现不同，所以任务 3 和任务 4 有所不同。每个任务都会说明哪里不同。SEED 不要求 `~/lab/key.txt`，检查按钮也是额外加的：SEED 没有。
