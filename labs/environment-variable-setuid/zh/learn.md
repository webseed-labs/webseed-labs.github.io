在这个实验里，你要研究环境变量怎样影响程序，以及它们怎样影响 Set-UID 程序。Set-UID 程序以属主的权限运行，因此有风险。你会看到环境变量怎样从父进程传给子进程，怎样经过 `execve()`，又怎样经过 `system()`。然后你会看到：用户的 `PATH` 和 `LD_PRELOAD` 怎样改变 Set-UID 程序的行为，为什么 `system()` 在特权程序里很危险，以及程序怎样泄露它的权限。

### 环境变量

每个进程都有一个环境：一串形如 `NAME=value` 的字符串。`HOME` 指明你的主目录，`PATH` 指明查找命令的那些目录。在 C 里，全局变量 `environ` 指向这串字符串，它以一个空指针结尾。

在 Bash 里，你用 `NAME=value` 设置的新变量只留在 shell 内部。`export NAME` 把它变成环境变量，`unset NAME` 删除它。

程序读取这些变量来决定做什么，所以程序信任某个变量，就等于让设置这个变量的人来操纵它。

### 程序怎样得到它的环境

shell 分两步运行一个程序。首先，`fork()` 创建一个新进程，即子进程，它是 shell（父进程）的副本。然后子进程调用 `execve()`，把它运行的程序换成新的程序：还是同一个进程，但代码和数据都是新的。

`execve()` 接收程序的路径、参数列表等。`execl()` 和 `execvp()` 这类 C 库函数会调用它。任务 2 到 4 让你弄清它们各自怎样处理环境。

### Set-UID 程序

每个进程都有一个真实用户 ID（UID），即启动它的用户；还有一个有效 UID，内核用它来决定这个进程能做什么。通常两者相同。

如果一个程序文件设置了 Set-UID 位，不管谁运行它，它的进程都以文件属主的 UID 作为有效 UID。`passwd` 是经典的例子：它的属主是 root，而且是 Set-UID 程序。所以你能修改 `/etc/shadow` 里你自己的密码，尽管这个文件只有 root 能写。`chmod 4755` 设置这个位（就是那个 4），`ls -l` 把它显示为属主的 `x` 位置上的 `s`：`-rwsr-xr-x`。

程序怎样使用它的权限，由它的代码决定，但它的用户仍然能影响它的行为。谨慎的程序一旦不再需要权限，就会放弃它们：在有效 UID 为 root 时调用 `setuid(n)`，会把进程的所有用户 ID 都设为 `n`。

![一个以 seed 身份运行的 shell 启动了一个属于 root 的 Set-UID 程序文件。新进程得到 seed 的真实 UID 和 root 的有效 UID。](figures/setuid-environment.svg "Set-UID 程序以属主的权限运行。启动进程的是运行它的用户。")

### 选择代码的变量

`PATH` 是用冒号分隔的一串目录。命令名里没有斜杠时，shell 会依次尝试每个目录，运行第一个匹配的程序。带斜杠的名字，例如 `/bin/ls`，按原样使用。

动态链接器 `ld.so` 在程序启动时加载它需要的共享库，例如 C 库。`LD_LIBRARY_PATH` 列出要在标准目录之前搜索的目录。`LD_PRELOAD` 列出要在所有其他库之前加载的库，这些库里的函数会取代 C 库中的同名函数。

能为特权程序设置这些变量的用户，就能让它运行自己的代码。任务 5 和 7 让你测试会发生什么。

### system() 与 execve()

`system(cmd)` 运行 `/bin/sh -c cmd`：它启动一个 shell，让这个 shell 运行这个字符串。在特权程序里，这个 shell 由特权程序启动，它的行为可能取决于环境。

`execve()` 运行给定路径上的程序。

### 关键术语

- **真实 UID**：启动进程的那个用户的用户 ID。
- **有效 UID**：内核用来决定进程能做什么的用户 ID。
- **Set-UID 程序**：进程以文件属主的 UID 作为有效 UID 运行的程序。
- **动态链接器**：系统中在程序启动时加载其共享库的部分。
- **最小权限原则**：程序只应持有它需要的权限，并且只在需要的时候持有。

### 自测

```question
你在 Bash 里输入 `date` 时，哪些进程参与其中，每个进程各做什么？
---
Bash 调用 `fork()` 创建一个子进程，它是 Bash 的副本。子进程调用 `execve()`，改为运行 `/usr/bin/date`，它打印日期后退出。父进程等待子进程结束，然后显示下一个提示符。
```

```question
Bob 运行 `passwd`，一个属于 root 的 Set-UID 程序。它的进程的真实 UID 和有效 UID 分别是谁的？`passwd` 为什么两个都需要？
---
真实 UID 是 Bob 的，有效 UID 是 root 的。有效 UID 让它能写 `/etc/shadow`。真实 UID 告诉它是谁运行了它，所以它只让 Bob 修改他自己的密码。
```

```question
你的 `PATH` 是 `/home/kim/bin:/usr/bin`，两个目录里都有一个叫 `backup` 的程序。输入 `backup` 时运行的是哪一个？输入 `/usr/bin/backup` 时呢？
---
`backup` 运行的是 `/home/kim/bin/backup`：shell 按顺序尝试各个目录，在第一个匹配处停下。`/usr/bin/backup` 带斜杠，所以 shell 不搜索 `PATH`，直接运行它。
```

SEED 的书《Computer & Internet Security: A Hands-on Approach》（Wenliang Du 著）第 1 章和第 2 章详细讲解了 Set-UID 程序和环境变量。
