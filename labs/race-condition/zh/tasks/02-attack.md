现在攻击这个有漏洞的 Set-UID 程序，最终目标是获得 root 权限。这个程序就是 SEED 在“环境设置”中列出的 `vulp.c`，它在 `~/lab` 中：

```c
#include <stdio.h>
#include <unistd.h>

int main()
{
   char * fn = "/tmp/XYZ";
   char buffer[60];
   FILE *fp;

   /* get user input */
   scanf("%50s", buffer );

   if(!access(fn, W_OK)){                 // (1)
      fp = fopen(fn, "a+");               // (2)
      fwrite("\n", sizeof(char), 1, fp);
      fwrite(buffer, sizeof(char), strlen(buffer), fp);
      fclose(fp);
   }
   else printf("No permission \n");
}
```

> **Note:** `~/lab/vulp.c` 的逻辑和这里一样，另外多了 `#include` 行和一处检查 `fopen` 是否成功。上面的（1）和（2）标出 `access()` 和 `fopen()` 两行；文件里没有这样的注释。

这是一个属主为 root 的 Set-UID 程序。它把用户输入的一个字符串追加到临时文件 `/tmp/XYZ` 的末尾。它以 root 权限运行（有效用户 ID 为零），所以能覆盖任何文件。为了避免意外覆盖别人的文件，它先检查真实用户 ID 是否有权写 `/tmp/XYZ`：这就是（1）处 `access()` 调用的作用。如果有权，程序就在（2）处打开文件，把用户输入追加进去。

乍一看，程序没有问题。但在检查（`access`）和使用（`fopen`）之间有一个时间窗口。所以 `access()` 检查的文件不一定是 `fopen()` 打开的文件，尽管两者的名字都是 `/tmp/XYZ`（[先检查，再使用](#concepts-check-then-use)）。假设攻击者能在这个窗口内把 `/tmp/XYZ` 变成一个符号链接，指向 `/etc/passwd` 这样的受保护文件。那么程序就会把用户输入追加到 `/etc/passwd`，攻击者就获得了 root 权限。这个关键步骤（让 `/tmp/XYZ` 指向密码文件）必须发生在 `access` 和 `fopen` 两次调用之间。

先编译程序，再把它设为属主为 root 的 Set-UID 程序：

```
$ gcc vulp.c -o vulp
$ sudo chown root vulp
$ sudo chmod 4755 vulp
```

> **Note:** 在 `~/lab` 中运行上面三条命令。在这台机器上，`/tmp` 会忽略 Set-UID 位。

> **Differs from SEED:** SEED 印出的程序清单有两行 `#include`，不检查 `fopen` 是否成功，并用圆圈数字标出那两行。`~/lab/vulp.c` 还包含了 `<string.h>` 和 `<stdlib.h>`（GCC 14 需要 `<string.h>` 才能用 `strlen`），也有这项检查。除此之外完全相同。（1）是 `access` 那一行，（2）是 `fopen` 那一行；文件里没有 `(1)` 和 `(2)` 注释。

### 任务 2.A：模拟一台慢速机器

假设机器非常慢，`access()` 和 `fopen()` 两次调用之间有 10 秒的时间窗口。要模拟这种情况，在两者之间加一句 `sleep(10)`：

```c
if (!access(fn, W_OK)) {
     sleep(10);
     fp = fopen(fn, "a+");
     ...
```

重新编译后，`vulp` 会在这里暂停，把控制权交给操作系统 10 秒。

文件名 `/tmp/XYZ` 是写死在程序里的，你改不了，但可以用符号链接改变这个名字的含义。例如，把 `/tmp/XYZ` 设为指向 `/dev/null` 的符号链接，写入 `/tmp/XYZ` 的内容就会进入 `/dev/null`。（选项 `f` 会先删除同名的旧链接。）

```
$ ln -sf /dev/null /tmp/XYZ
$ ls -ld /tmp/XYZ
lrwxrwxrwx 1 seed seed 9 Dec 25 22:20 /tmp/XYZ -> /dev/null
```

1. 在 `vulp.c` 中加入 `sleep(10)`，再用上面三条命令重新编译，并再次把它设为 Set-UID。点 `+` 标签页，打开第二个 shell：`seed@VM (2)`。
2. 运行 `vulp`。在这 10 秒内，在第二个 shell 中手动做点什么，让程序恢复运行后替你向系统添加一个 root 账户。

### 任务 2.B：真正的攻击

在任务 2.A 中你“作弊”了：你让有漏洞的程序放慢速度，好让你攻击它。那不是真正的攻击。现在发起真正的攻击。先从 `vulp` 中删掉 `sleep()` 语句，重新编译，并再次把它设为 Set-UID。

竞态条件攻击的常用策略是：让攻击程序和目标程序并行运行，希望在时间窗口内完成关键步骤。完美的时机很难把握，所以攻击只能以一定的概率成功。如果窗口很小，这个概率可能相当低。但你可以把攻击运行很多很多次，只需要命中窗口一次（[赢得很窄的窗口](#concepts-winning-a-narrow-window)）。

#### 编写攻击程序

在任务 2.A 中，你用 `ln -s` 创建和修改符号链接。现在用 C 的 `symlink()` 在程序中做这件事。Linux 不允许在已有链接的地方创建链接，所以要先删除旧链接。这段 C 代码先删除一个链接，再让 `/tmp/XYZ` 指向 `/etc/passwd`：

```c
unlink("/tmp/XYZ");
symlink("/etc/passwd","/tmp/XYZ");
```

编写你的攻击程序。它应该在一个循环里反复做这一步，这样在目标程序运行期间它能不停地去抢占。

#### 运行有漏洞的程序并监视结果

你需要把有漏洞的程序运行很多次，所以要让它自动运行。为了不必每次都给 `vulp` 输入，用输入重定向：把输入存进一个文件，用 `vulp < inputFile` 让 `vulp` 读取它。也可以用管道，就像下面的脚本那样。

攻击可能要过一阵才能改掉密码文件，所以要自动检测是否成功。一个简单的办法是观察文件的时间戳。`ls -l` 会打印文件的几项信息，其中包括最后修改时间。把它的输出和之前的输出比较，就知道文件是否改变了。

这个 shell 脚本循环运行 `vulp`，输入来自 `echo` 命令（经过管道），`/etc/passwd` 一有改动就停下。输入应该是什么，由你决定。

```bash
#!/bin/bash

CHECK_FILE="ls -l /etc/passwd"
old=$($CHECK_FILE)
new=$($CHECK_FILE)
while [ "$old" == "$new" ]    # Check if /etc/passwd is modified
do
   echo "your input" | ./vulp # Run the vulnerable program
   new=$($CHECK_FILE)
done
echo "STOP... The passwd file has been changed"
```

这个脚本就是 `~/lab/target_process.sh`，其中的输入是 `hello`。把它改成你的输入。

1. 在第二个 shell `seed@VM (2)` 中启动你的攻击程序，点 `+` 标签页可以打开它。
2. 在 `seed@VM` 标签页的 `~/lab` 中运行脚本 `./target_process.sh`。耐心一点：通常 5 分钟内就能成功。
3. 脚本停下后，测试你的攻击成果：以 `test` 用户登录，确认你拥有 root 权限。
4. 停止攻击程序：在 `seed@VM (2)` 中按 `Ctrl-C`。

如果 10 分钟后攻击仍未成功，就停下来，查看 `/tmp/XYZ` 的属主。如果属主变成了 root，就用 root 权限手动删除这个文件，再试一次攻击，直到成功。任务 2.C 会解释原因，并给出更好的攻击方法。

> **Questions:** 先别读任务 2.C：root 怎么会成为 `/tmp/XYZ` 的属主？

### 任务 2.C：改进的攻击方法

在任务 2.B 中，即使你每一步都做对了，攻击也可能永远不成功。这时 `/tmp/XYZ` 的属主已经变成 root（通常是 `seed`），而你的攻击程序以 `seed` 的权限运行，再也无法删除它，也无法对它调用 `unlink()`。这是因为 `/tmp` 目录打开了“粘滞”位：尽管这个目录对所有人可写，只有文件的属主才能删除文件。

在任务 2.B 中，你用 root 权限删除 `/tmp/XYZ`，然后重试。这个问题是随机出现的，所以靠着 root 的“帮助”反复攻击，最终会成功。但借助 root 不算真正的攻击。现在不靠它完成攻击。

原因是你的攻击程序里也有竞态条件：正是你在受害程序中利用的那种问题。攻击程序刚删除 `/tmp/XYZ`（`unlink()`），还没把这个名字链接到别的文件（`symlink()`），就遇上了上下文切换。删除旧符号链接和创建新符号链接不是原子的：这要两次独立的系统调用。如果上下文切换发生在两者之间，而 Set-UID 程序正好在这时执行它的 `fopen(fn, "a+")` 语句，`fopen` 就会创建一个属主为 root 的新文件。此后，你的攻击程序再也无法改变 `/tmp/XYZ`。

所以，当你设法利用受害程序中的竞态条件时，受害程序也可能“利用”你的攻击程序中的竞态条件，让你的攻击失败。

要解决这个问题，就让 `unlink()` 和 `symlink()` 成为原子操作。有一个系统调用能做到：更准确地说，它以原子方式交换两个符号链接。下面的程序创建两个符号链接 `/tmp/XYZ` 和 `/tmp/ABC`，再用 `renameat2` 系统调用原子地交换它们。这样就能改变 `/tmp/XYZ` 的指向，而不会有任何竞态条件。

```c
#define _GNU_SOURCE

#include <stdio.h>
#include <unistd.h>
int main()
{
   unsigned int flags = RENAME_EXCHANGE;

   unlink("/tmp/XYZ"); symlink("/dev/null",   "/tmp/XYZ");
   unlink("/tmp/ABC"); symlink("/etc/passwd", "/tmp/ABC");

   renameat2(0, "/tmp/XYZ", 0, "/tmp/ABC", flags);
   return 0;
}
```

按这个策略修改你的攻击程序：把这次交换放在一个循环里反复做，就像 `target_process.sh` 在循环里反复运行 `vulp` 一样。再试一次攻击。只要每一步都做对，攻击就会成功。

> **Check:** 检查通过的条件是：`/etc/passwd` 中有一行用户 ID 为 0 的记录，它不属于 `root`，也不在原始副本 `/var/lib/seed/passwd.orig` 中。检查读取这两个文件，不做任何修改。按 SEED 的要求，先删掉任务 1 的 `test` 那一行，免得把它算进去。趁你新加的那一行还在 `/etc/passwd` 中，运行检查：恢复文件会把它删掉。
