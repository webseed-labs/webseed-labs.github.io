`system()` 也运行命令，但不像 `execve()` 那样直接运行。它运行的是 `/bin/sh -c command`：启动 `/bin/sh`，让这个 shell 运行命令。

`system()` 用 `execl()` 运行 `/bin/sh`，而 `execl()` 调用 `execve()`，把环境变量数组传给它。所以用 `system()` 时，调用进程的环境变量会传给新程序 `/bin/sh`（[system() 与 execve()](#concepts-system-and-execve)）。要验证这一点，把下面这个程序保存为 `~/lab` 里的 `mysystem.c`，用 `gcc mysystem.c -o mysystem` 构建（`-o` 指定程序的名字），然后运行 `./mysystem`。

```c
#include <stdio.h>
#include <stdlib.h>

int main()
{
  system("/usr/bin/env");
  return 0 ;
}
```
