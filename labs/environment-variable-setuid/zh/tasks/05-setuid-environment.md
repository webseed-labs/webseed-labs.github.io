Set-UID 程序以属主的权限运行：如果属主是 root，那么不管谁运行它，它都以 root 的权限运行（[Set-UID 程序](#concepts-set-uid-programs)）。这让它很有用，也有风险。它做什么由程序逻辑决定，而不由用户决定，但用户仍然能通过环境变量影响它。所以先弄清 Set-UID 程序的进程是否继承用户进程的环境变量。

> **Note:** 第 1 步和第 2 步在 `~/lab` 里做。这台机器上的 `/tmp` 会忽略 Set-UID 位。

1. 写下面这个程序，保存为 `foo.c`。它打印当前进程的所有环境变量：

   ```c
   #include <stdio.h>
   #include <stdlib.h>

   extern char **environ;
   int main()
   {
     int i = 0;
     while (environ[i] != NULL) {
       printf("%s\n", environ[i]);
       i++;
     }
   }
   ```

2. 编译它，把它的属主改为 root，并把它设为 Set-UID 程序。按这个顺序做：`chown` 会清除 Set-UID 位。之后 `ls -l` 应该显示 `-rwsr-xr-x` 和属主 `root`：

   ```
   $ gcc foo.c -o foo
   $ sudo chown root foo
   $ sudo chmod 4755 foo
   $ ls -l foo
   ```

3. 在你的 shell 里，以普通用户（不是 root）的身份，用 `export` 设置下面这些环境变量（有些可能已经存在）：

   - `PATH`：给它加一个目录，例如 `export PATH=$PATH:/home/seed`。如果你把它整个换掉，shell 就找不到你的命令了。
   - `LD_LIBRARY_PATH`：任意一个目录，例如 `/home/seed`
   - `ANY_NAME`：你自己的一个变量，名字和值随便取

4. 在同一个 shell 里运行第 2 步的 Set-UID 程序，在它的输出里找你的三个变量。你输入程序名时，shell 会 fork 出一个子进程，在其中运行这个程序。

> **Questions:** 你在 shell（父进程）里设置的变量，哪些到达了 Set-UID 子进程？有没有让你意外的地方？
