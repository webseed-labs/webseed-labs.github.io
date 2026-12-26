### 文件

你的工作目录是 `~/lab`（`/home/seed/lab`）。里面是 SEED 的 arm64 文件：示例程序 `hello.s`、`mysh64.s` 和 `another_sh64.s`，构建它们的 `Makefile`，以及 `convert.py`（见附录）。

### 工具

可用的工具有 `as`、`ld`、`objdump`、`xxd`、`gdb` 和 `python3`。`seed` 可以使用 `sudo`，机器不能上网。你在 Bash 里以 `seed` 身份工作。这台机器是 64 位 Arm（arm64）机器，所以所有汇编代码都是 arm64 的。

`ld --omagic` 会打印一条警告：`LOAD segment with RWX permissions`。这是正常的：代码段是有意设为可写的（任务 2.a 会解释原因）。

### 检查

任务 1 到 3 都有检查按钮。检查 01 运行你的 `~/lab/hello`。检查 02 和 03 会自己构建 `~/lab` 里你的 `.s` 文件：它们在自己的目录里构建并运行程序，结束后删除这个目录。每项检查都以 `seed` 身份运行程序，不给输入，并有时间限制。检查只看结果，从不看你是怎么做到的。思考题不检查。每个任务末尾的检查框写明了该任务的检查看什么。

> **Differs from SEED:**
>
> - SEED 的讲义是为 amd64 写的，只在个别地方让使用 Apple 芯片的学生去看 `arm` 目录。本实验从头到尾都是 arm64 版本。代码清单、汇编器（`as`，不是 `nasm`）、寄存器（`x0`、`x1`、`x2`、`x8`）、系统调用（`svc`）和命令（`objdump -d`，不带 `-Mintel`）都是 arm64 的。“去除零字节”一节沿用 SEED 的原文，只是指令换成了 arm64 的。
> - SEED 自己的 arm64 指南 [Writing ARM64 shellcode](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md) 和讲义里一样，链接放在任务 2.b 中。三个任务、它们的编号和思考题都来自 SEED。
> - 本实验在你的浏览器里运行，系统是虚拟机中的 Debian 13，而不是 SEED 的 Ubuntu 20.04 虚拟机。
> - 检查按钮是 WebSeed 加的，SEED 没有。
