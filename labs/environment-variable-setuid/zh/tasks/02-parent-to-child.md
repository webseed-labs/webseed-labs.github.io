在 Unix 中，`fork()` 把调用它的进程复制一份，作为新进程。新进程（子进程）是调用进程（父进程）的精确副本，但有几样东西子进程不继承（[它的手册页](https://man7.org/linux/man-pages/man2/fork.2.html)列出了它们）。在这个任务里，你要弄清子进程是否继承父进程的环境变量。

程序在 `~/lab/myprintenv.c` 里：

```c
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>

extern char **environ;
void printenv()
{
  int i = 0;
  while (environ[i] != NULL) {
     printf("%s\n", environ[i]);
     i++;
  }
}

void main()
{
  pid_t childPid;
  switch(childPid = fork()) {
    case 0:  /* child process */
      printenv();          // (1)
      exit(0);
    default:  /* parent process */
      //printenv();        // (2)
      exit(0);
  }
}
```

> **Note:** 注释 `// (1)` 和 `// (2)` 不在 `~/lab/myprintenv.c` 里：按它们的 `printenv();` 调用找到这两行。`void main()` 不是标准 C，但 GCC 能构建它。

1. 在 `~/lab` 里用 `gcc myprintenv.c` 编译程序，它会生成一个名为 `a.out` 的二进制文件。运行它，把输出保存到一个文件里：`./a.out > file1`。
2. 注释掉子进程分支里的 `printenv()` 调用（第（1）行），并取消注释父进程分支里的那一个（第（2）行）。再次编译并运行程序，把输出保存到另一个文件 `file2` 里。
3. 用 `diff file1 file2` 比较这两个文件。它打印不同的行；如果两个文件相同，就什么也不打印。

> **Questions:** 每个版本各打印什么？`diff` 显示了什么？关于子进程得到的环境，你能得出什么结论？

> **Differs from SEED:** SEED 用带圈的数字 1 和 2 标出这两行。这里它们是注释 `// (1)` 和 `// (2)`。
