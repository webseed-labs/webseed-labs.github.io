### 文件

你的工作目录是 `~/lab`（`/home/seed/lab`）。里面有 SEED 的漏洞程序 `vulp.c` 和脚本 `target_process.sh`。已经装好了 `gcc` 和 `make`，`seed` 可以用 `sudo`，和 SEED 的虚拟机一样。这里不能访问互联网。你在 Bash 中以 `seed` 的身份工作。

在 `~/lab` 中编译 `vulp` 并把它设为 Set-UID，不要在 `/tmp` 中做：在这台机器上，`/tmp` 会忽略 Set-UID 位。程序仍然读写 `/tmp/XYZ`，和 SEED 的一样。

### 密码文件

原始 `/etc/passwd` 的副本保存在 `/var/lib/seed/passwd.orig`。SEED 在任务 1 的警告中要你做的就是这份副本。用它恢复 `/etc/passwd`：

```
$ sudo cp /var/lib/seed/passwd.orig /etc/passwd
```

### 环境设置

SEED 的“环境设置”关闭了两项保护：`fs.protected_symlinks` 和 `fs.protected_regular`。WebSeed 已经替你关闭了，每次实验启动时都会这样做。你不需要运行“环境设置”中的两条 `sysctl` 命令。在任务 3.B 中，你会重新打开 `fs.protected_symlinks`；重启实验会再次关闭它。

### 检查

任务 2 有一个“检查”按钮。检查读取 `/etc/passwd` 和原始文件的副本，不做任何修改。任务 2 末尾的“检查”框说明了它看什么。

> **Differs from SEED:** SEED 的实验运行在一台虚拟机（Ubuntu 20.04）上，用鼠标和键盘操作。这个实验运行在你的浏览器里，系统是 Debian 13。程序、脚本和任务都是 SEED 的。这里的 `/tmp` 会忽略 Set-UID 位，所以你在 `~/lab` 中构建 `vulp`。SEED 要你自己复制密码文件；WebSeed 已经做好了副本。SEED 要你关闭这两项保护；这里它们已经关闭。SEED 的文本还列出了 Ubuntu 12.04 和 16.04 的命令；这里只给出 Ubuntu 20.04 的命令。“检查”按钮是额外加的：SEED 没有。
