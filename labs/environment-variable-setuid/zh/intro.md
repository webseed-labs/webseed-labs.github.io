### 文件

你的工作目录是 `~/lab`（`/home/seed/lab`）。里面有 SEED 的程序 `myprintenv.c`（任务 2）、`myenv.c`（任务 3）、`catall.c`（任务 8）和 `cap_leak.c`（任务 9）。`gcc` 和 `make` 已经装好。机器不能访问互联网。

在 `~/lab` 里构建程序并把它们设为 Set-UID，不要在 `/tmp` 里做。这台机器上的 `/tmp` 会忽略 Set-UID 位，所以那里的程序即使设置了这个位，也只以你自己的权限运行。

### 账户

你在 Bash 里以 `seed` 的身份工作。和 SEED 的虚拟机一样，`seed` 可以用 `sudo`。把程序的属主改为 root 并设为 Set-UID 的那些步骤需要它，任务 6 中链接 `/bin/sh` 也需要它。

任务 7 要用第二个普通账户 `user1`，密码是 `dees`。用 `su user1` 切换过去。

### Shell

实验开始时，`/bin/sh` 是 `dash`，和 Ubuntu 上一样。任务 6 会把它链接到 `zsh`，在你把它链接回去之前，它会一直链接到 `zsh`，这和 SEED 的虚拟机一样。

### 检查

任务 6 有一个检查按钮。检查 06 以 `seed` 的身份运行 `~/lab` 里属于 root 的 Set-UID 程序，以此测试任务 6。任务 6 末尾的“检查”一栏说明它看什么。

> **Differs from SEED:** SEED 的实验运行在一台带鼠标和键盘的虚拟机上（Ubuntu 20.04）。这个实验运行在你的浏览器里，系统是 Debian 13。命令和程序都是 SEED 的。和 SEED 的虚拟机不同，这台机器的 `/tmp` 会忽略 Set-UID 位。检查按钮是 WebSeed 加的：SEED 没有。
