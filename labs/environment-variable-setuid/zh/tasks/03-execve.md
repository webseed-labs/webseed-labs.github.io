`execve()` 运行一个新程序。它执行一个系统调用，加载并运行这个程序，而且永远不会返回。它不创建新进程：加载进来的程序的 text、data、bss 和栈会覆盖调用进程的这些部分。所以 `execve()` 是在调用进程内部运行新程序。在这个任务里，你要弄清环境变量会怎样：新程序会自动继承它们吗？

这个程序在 `~/lab/myenv.c` 里，它运行 `/usr/bin/env`，后者打印当前进程的环境变量：

```c
#include <unistd.h>

extern char **environ;
int main()
{
  char *argv[2];

  argv[0] = "/usr/bin/env";
  argv[1] = NULL;
  execve("/usr/bin/env", argv, NULL);    // (1)

  return 0 ;
}
```

> **Note:** 第（1）行就是 `execve("/usr/bin/env", argv, NULL);` 那一行。`~/lab/myenv.c` 里这一行没有注释。

1. 编译并运行这个程序。没有输出也是一种结果，不是你做错了。
2. 把第（1）行的 `execve()` 调用改成下面这样，然后再次编译并运行程序：

   ```c
   execve("/usr/bin/env", argv, environ);
   ```

> **Questions:** 每个版本各打印什么？新程序是怎样得到它的环境变量的？

> **Differs from SEED:** SEED 用一个带圈的数字标出第（1）行。这里它是注释 `// (1)`。
