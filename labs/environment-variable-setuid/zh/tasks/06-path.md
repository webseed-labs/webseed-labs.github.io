在 Set-UID 程序里调用 `system()` 很危险，原因在于它启动的 shell。`PATH` 这样的环境变量会改变 shell 的行为，而这些变量由用户提供，用户可能是恶意的。恶意用户修改这些变量，就能控制 Set-UID 程序的行为（[选择代码的变量](#concepts-variables-that-choose-code)）。

在 Bash 里，你可以这样修改 `PATH`。这个例子把目录 `/home/seed` 加到 `PATH` 的开头：

```
$ export PATH=/home/seed:$PATH
```

下面这个 Set-UID 程序本应运行 `/bin/ls` 命令。但程序员只给了相对路径 `ls`，没有给绝对路径：

```c
int main()
{
  system("ls");
  return 0;
}
```

`system(cmd)` 函数先运行 `/bin/sh` 程序，再让这个 shell 运行 `cmd`。在 Ubuntu 20.04（以及之前的几个版本）中，`/bin/sh` 是指向 `/bin/dash` 的符号链接。这个 shell 有一项防御措施，防止自己在 Set-UID 进程中运行。如果 `dash` 发现自己在 Set-UID 进程中，它会立即把有效用户 ID 改成进程的真实用户 ID，也就放弃了权限。

受害程序是一个 Set-UID 程序，所以 `/bin/dash` 中的防御措施能阻止这个攻击。为了看清没有这项防御措施时攻击怎样奏效，把 `/bin/sh` 链接到另一个没有这种防御措施的 shell。SEED 的 Ubuntu 20.04 虚拟机装有 `zsh`。下面这条命令把 `/bin/sh` 链接到 `/bin/zsh`：

```
$ sudo ln -sf /bin/zsh /bin/sh
```

> **Note:** 在这台机器上，`/bin/sh` 一开始也是 `dash`，而且装有 `zsh`，所以上面的命令照原样就能用。在 `~/lab` 里构建程序并设为 Set-UID，因为这里的 `/tmp` 会忽略 Set-UID 位。

1. 把上面的程序保存为 `myls.c`，并在开头加上 `#include <stdlib.h>`：上面的代码省略了这一行，而 GCC 14 编译 `system()` 需要它。编译程序，把它的属主改为 root，并把它设为 Set-UID 程序，和任务 5 一样。
2. 用上面的命令把 `/bin/sh` 链接到 `/bin/zsh`。
3. 设法让这个 Set-UID 程序运行你自己的恶意代码，而不是 `/bin/ls`。这段代码只需要显示它有谁的权限：`id` 命令会打印出来，有效用户 ID 是 root 时会显示 `euid=0(root)`。如果你写的是脚本，开头用 `#!/bin/sh`，不要用 `#!/bin/bash`：Bash 和 `dash` 一样会放弃权限。

做完后关闭这个终端，用 **+** 打开一个新的：按你设置的 `PATH`，在这里输入 `ls` 也会运行你的代码。

> **Questions:** 你的代码代替 `/bin/ls` 运行了吗？如果运行了，它是以 root 权限运行的吗？解释原因。

> **Differs from SEED:** 这台机器运行的是 Debian 13，不是 Ubuntu 20.04。

> **Check:** 当 `~/lab` 里一个属于 root 的 Set-UID 程序以 root 的有效用户 ID 运行了一个经由 `PATH` 找到的程序时，检查通过。检查会在一个你不能写的目录里构建它自己的 `ls`，把这个目录放在 `PATH` 的最前面，然后以 `seed` 的身份运行你的 Set-UID 程序。检查运行期间，把你那些属于 root 的 Set-UID 程序留在 `~/lab` 里。
