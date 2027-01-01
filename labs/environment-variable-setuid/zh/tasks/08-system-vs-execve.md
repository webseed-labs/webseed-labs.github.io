`system()` 和 `execve()` 都能运行新程序，但在特权程序（例如 Set-UID 程序）里，`system()` 很危险。在任务 6 中，`PATH` 改变了 `system()` 的行为，因为这个变量会影响 shell 的工作方式。`execve()` 没有这个问题，因为它不启动 shell。启动 shell 还有另一个危险的后果，而这一个和环境变量无关。

Bob 在一家审计机构工作，正在调查一家涉嫌欺诈的公司。他需要读取这家公司 Unix 系统上的每一个文件。但为了保护系统的完整性，不能让他修改任何文件。所以系统的超级用户 Vince 写了一个特殊的 set-root-uid 程序（见下面），并允许 Bob 运行它。Bob 在命令行上输入一个文件名，程序就运行 `/bin/cat` 显示那个文件。程序以 root 身份运行，所以它能显示 Bob 指定的任何文件。它没有写操作，所以 Vince 非常确信 Bob 无法用它修改任何文件。

```c
// catall.c, in ~/lab
int main(int argc, char *argv[])
{
  char *v[3];
  char *command;

  if(argc < 2) {
    printf("Please type a file name.\n");
    return 1;
  }

  v[0] = "/bin/cat"; v[1] = argv[1]; v[2] = NULL;
  command = malloc(strlen(v[0]) + strlen(v[1]) + 2);
  sprintf(command, "%s %s", v[0], v[1]);

  // Use only one of the followings.
  system(command);
  // execve(v[0], v, NULL);

  return 0 ;
}
```

> **Note:** 上面的代码省略了 `#include` 行，SEED 的讲义也是这样。`~/lab/catall.c` 里有这些行，所以构建那个文件。`/bin/sh` 必须仍然是任务 6 中的 `zsh`（`ls -l /bin/sh` 会显示）：`dash` 会先放弃权限。在 `~/lab` 里构建程序并设为 Set-UID，因为这台机器上的 `/tmp` 会忽略 Set-UID 位。

1. 把程序编译为 `catall`，再设为属于 root 的 Set-UID 程序，和任务 5 一样。按现在的写法，它用 `system()` 运行命令。
2. 如果你是 Bob，你能破坏系统的完整性吗？试一试：例如，删除一个你不能写的文件。用 `sudo touch /etc/bob.txt` 创建一个来试。
3. 注释掉 `system(command)` 语句，并取消注释 `execve()` 语句，让程序用 `execve()` 运行命令。编译程序，再把它设为属于 root 的 Set-UID 程序。
4. 再试一次第 2 步中的攻击。如果文件已经没了，先重新创建它。

> **Questions:** 程序用 `system()` 时，你的攻击成功了吗？换成 `execve()` 后还能成功吗？解释其中的区别。
