还剩两种防御措施（[防御措施](#concepts-countermeasures)）。用 SEED 的程序逐一试试。

### 任务 7.a：StackGuard

GCC 可以加上一种叫 StackGuard 的保护，用来阻止缓冲区溢出。服务器的程序编译时没有加它（`-fno-stack-protector`）。打开它，看看会发生什么。

1. 在 `~/lab/server-code` 里，把 `Makefile` 的 `FLAGS` 中的 `-fno-stack-protector` 换成 `-fstack-protector-strong`。
2. 编译 `stack-L1`，然后直接用一个能让它缓冲区溢出的载荷运行它，例如你第 1 级的 `badfile`：

   ```
   $ cd ~/lab/server-code
   $ make stack-L1
   $ ./stack-L1 < ../attack-code/badfile
   ```

> **Questions:** 发生了什么？为什么？

> **Differs from SEED:** SEED 只要求你删掉 `-fno-stack-protector`，因为 SEED 的 Ubuntu 虚拟机上的 GCC 默认就打开 StackGuard（它用的是 `-fstack-protector-strong`）。本实验用的是 Debian 的 GCC，它默认不打开，所以这里你要把这个选项换成 `-fstack-protector-strong`。

### 任务 7.b：不可执行栈

程序的头部写明它是否需要可执行的栈，内核和动态链接器据此决定它的栈能否运行代码。GCC 默认让栈不可执行。`-z execstack` 让栈可执行，服务器的程序就是这样编译的。

`~/lab/shellcode` 里的 `call_shellcode` 会把 shellcode 复制到栈上并运行它，用的是 `codefile_64` 里的 shellcode，这个文件由 `./shellcode_64.py` 写出（任务 1）。

1. 不加 `-z execstack` 编译它：可以修改它的 `Makefile`，也可以用 `gcc -o a64-noexec call_shellcode.c`。
2. 运行它。

> **Questions:** 发生了什么？为什么？

不可执行栈能阻止栈上的代码运行，但阻止不了缓冲区溢出攻击：攻击可以转而运行内存里已有的代码。SEED 的 Return-to-libc 实验展示了这一点。
