### 文件和工具

你的工作文件夹是 `~/lab`（`/home/seed/lab`），一开始是空的。机器上装有 `md5collgen`、`gcc`、`xxd`、`hexedit`、`head`、`tail`、`cat`、`diff`、`cmp`、`md5sum` 和 `python3`。`md5collgen` 是 SEED 为 arm64 自己编译的版本。这台机器不能上网。

### 二进制文件

这台机器没有桌面。在终端里用 `hexedit FILE` 或 `xxd FILE` 查看和编辑二进制文件。按 Ctrl+X 退出 `hexedit`。

### 一次碰撞要多久

在浏览器里，`md5collgen` 比在普通电脑上慢得多：一次碰撞要大约 7 秒到大约 3 分钟，取决于前缀。它可能有一两分钟什么也不打印。耐心等待，不要中断它。

### 检查

任务 1 和任务 3 有检查按钮。每项检查都在 `~/lab` 里找文件，不改动那里的任何东西。任务 3 的检查还会从一份临时副本运行它找到的程序。每个任务末尾的“检查”框写明了这项检查看什么。

> **Differs from SEED:** SEED 的虚拟机有桌面，带 bless 十六进制编辑器。这里你在终端里用 `hexedit` 或 `xxd`。`md5collgen` 在浏览器里比在 SEED 的虚拟机里慢得多。检查按钮是额外加的：SEED 没有。
