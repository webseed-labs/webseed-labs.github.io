有几个环境变量会改变动态加载器/链接器的行为：`LD_PRELOAD`、`LD_LIBRARY_PATH` 和其他 `LD_*` 变量。在这个任务里，你要看看 Set-UID 程序怎样对待其中一个。

动态加载器/链接器是操作系统（OS）的一部分。它在运行时加载可执行文件需要的共享库（从持久存储加载到 RAM），并链接它们。在 Linux 中，它是 `ld.so` 或 `ld-linux.so`，分别对应不同类型的二进制文件。影响它的变量中，有两个和本实验有关（[选择代码的变量](#concepts-variables-that-choose-code)）：

- `LD_LIBRARY_PATH` 是用冒号分隔的一组目录，查找库时先在这些目录里找，再到标准的那组目录里找。
- `LD_PRELOAD` 列出由用户指定的附加共享库，它们在所有其他库之前加载。

这个任务只研究 `LD_PRELOAD`。

### 步骤 1：普通程序

先看在动态加载器/链接器运行普通程序时，`LD_PRELOAD` 会怎样改变它的行为。

1. 构建一个动态链接库。创建下面这个程序 `mylib.c`。它覆盖 `libc` 中的 `sleep()` 函数：

   ```c
   #include <stdio.h>
   void sleep (int s)
   {
     /* If this is invoked by a privileged program,
        you can do damages here!  */
     printf("I am not sleeping!\n");
   }
   ```

2. 用下面的命令编译它（在 `-lc` 参数中，第二个字符是小写的 L）：

   ```
   $ gcc -fPIC -g -c mylib.c
   $ gcc -shared -o libmylib.so.1.0.1 mylib.o -lc
   ```

3. 设置 `LD_PRELOAD` 环境变量：

   ```
   $ export LD_PRELOAD=./libmylib.so.1.0.1
   ```

4. 在库 `libmylib.so.1.0.1` 所在的目录里，编译下面这个程序 `myprog`：

   ```c
   /* myprog.c */
   #include <unistd.h>
   int main()
   {
     sleep(1);
     return 0;
   }
   ```

### 步骤 2：四种运行方式

> **Note:** 和任务 5 一样，先改属主，再设置 Set-UID 位：`chown` 会清除 Set-UID 位。要用 root 账户，运行 `sudo -i`，再运行 `cd /home/seed/lab`，因为 `LD_PRELOAD` 里的 `./` 指当前目录；用 `exit` 离开这个账户。`time ./myprog` 显示程序用了多长时间。在 `~/lab` 里工作：这台机器上的 `/tmp` 会忽略 Set-UID 位。

在下面每种条件下运行 `myprog`，看看会发生什么：

1. 把 `myprog` 设为普通程序，以普通用户的身份运行它。
2. 把 `myprog` 设为 Set-UID root 程序，以普通用户的身份运行它。
3. 把 `myprog` 设为 Set-UID root 程序，在 root 账户里重新 export `LD_PRELOAD` 环境变量，然后运行它。
4. 把 `myprog` 设为 Set-UID `user1` 程序（它的属主是另一个用户账户 `user1`）。在另一个用户的账户里（不是 root，也不是 `user1`：用你自己的 `seed` 就行）重新 export `LD_PRELOAD` 环境变量，然后运行它。

### 步骤 3：找出原因

同一个程序在步骤 2 的各种条件下表现不同。找出造成这种差异的原因。环境变量在这里起了作用：设计一个实验，找出主要原因。（提示：子进程可能不会继承 `LD_*` 环境变量。）你也可以用 `su user1`（密码 `dees`）切换到 `user1`，用 `exit` 切回来。

做完后运行 `unset LD_PRELOAD`。否则你在 `~/lab` 之外运行的每条命令都会打印一条 `ld.so` 错误。

> **Questions:** 在哪些条件下 `myprog` 会睡眠，在哪些条件下它运行的是你的 `sleep()`？你的实验说明了什么？步骤 2 中的行为为什么不同？
