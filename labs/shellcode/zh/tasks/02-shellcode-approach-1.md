shellcode 通常的任务很简单：启动一个 shell 程序，比如 `/bin/sh`。在 Linux 上，这要靠 `execve()` 系统调用：

```
execve("/bin/sh", argv[], 0)
```

在 arm64 上，这个调用的三个参数放在 `x0`、`x1` 和 `x2` 寄存器里。用伪代码写出来是：

```
// For the arm64 architecture
 Let x0  = address of the "/bin/sh" string
 Let x1  = address of the argv[] array
 Let x2  = 0

 Let x8 =  221   // 221 is execve's system call number
 svc 0x1337      // Invoke execve()
```

> **Note:** arm64 内核会忽略 `svc` 后面的数字，所以 `svc 0x1337` 和 `svc 0` 的效果一样。

> **Differs from SEED:** SEED 的讲义先给出 amd64 的伪代码（`rdi`、`rsi`、`rdx`、`rax`、59、`syscall`），再给出 arm64 的。这里只给出 arm64 的伪代码。

难点在于找到字符串 `"/bin/sh"` 的地址和 `argv[]` 数组的地址（[在运行时找到自己的数据](#concepts-finding-your-own-data-at-run-time)）。常用的方法有两种：

- 方法 1：把字符串和数组存放在代码段里，从指向代码段的 PC 寄存器得到它们的地址。本任务用这种方法。
- 方法 2：在代码运行时把字符串和数组构造在栈上，从栈指针寄存器得到它们的地址。任务 3 用这种方法。

### 任务 2.a：理解代码

下面是 SEED 为 arm64 写的示例 shellcode，`~/lab/mysh64.s`：

```
.section .text
.global _start

_start:
    b two
one:
    mov x19, x30

    mov x8,  8
    str x19, [x19, x8]   // save x19 to x19 + 8

    mov x8, 16
    mov x9, 0            // x9 = 0
    str x9, [x19, x8]    // save 0 to x19 + 16

execve:
    mov  x0, x19         // x0 = x19                       (1)
    adds x1, x19, 8      // x1 = x19 + 8                   (2)
    mov  x2, xzr         // x2 = 0; xzr is the zero register
    mov  x8, 221         // x8 = 221: execve's system call number
    svc  0x1337          // Invoke execve()

two:
    bl one
    .ascii "/bin/sh"                                      // (3)
    .byte  0x00
    .space 8, 0xAA       // Placeholder for argv[0]
    .space 8, 0xBB       // Placeholder for argv[1]
```

> **Note:** `~/lab/mysh64.s` 里没有 `(1)`、`(2)`、`(3)` 这些标记。它们只出现在上面的代码清单里，分别在 `mov x0, x19` 这一行、`adds x1, x19, 8` 这一行和字符串 `/bin/sh` 所在的那一行。

> **Differs from SEED:** SEED 讲义里印的是 amd64 版的代码，其中标出了（1）、（2）、（3）三行。上面的代码是 SEED 的 arm64 版本（`~/lab/mysh64.s`），标记按同样的顺序，加在与 SEED 对应的行上。

代码先跳转到 `two`，在那里 `bl one` 再跳转到 `one`。`bl` 是用于函数调用的指令。跳转之前，它把下一条指令的地址（即返回地址）保存在链接寄存器 `x30` 里。这样，函数就能返回到紧跟在 `bl` 之后的那条指令。（在 amd64 上，`call` 把返回地址压入栈。在 arm64 上，返回地址放进寄存器。）

在这里，`bl` 指令后面跟的不是指令，而是一个字符串。这没有关系：`bl` 照样把它的地址，也就是字符串的地址，保存在 `x30` 里。到了 `one`，`x30` 里就是这个返回地址，所以 `mov x19, x30` 把第（3）行字符串的地址存进 `x19`。代码就是这样得到字符串地址的。

#### 常用的 `gdb` 命令

在下面的第 2 步，你要用 `gdb` 调试程序。下面这些命令在本实验中很有用。要了解其他命令，在 `gdb` 里输入 `help`，可以列出命令的类别；输入 `help` 加类别名，可以列出该类别中的命令。

```
$ gdb mysh64

help          -- Print out the help information
break one     -- Set a break point at section "one"
run           -- Start debugged program.
step          -- Step program until it reaches a different source line.
print  $x19   -- Print out the value of the x19 register
x/40bx <addr> -- Print out 40 bytes of memory at address <addr>
x/40bx $sp    -- Print out the top 40 bytes of the stack
x/5gx  $sp    -- Print out the top 5 double-word (8 bytes) of the stack
quit          -- Exit from gdb
```

> **Differs from SEED:** SEED 的列表里写的是 `$rbx` 和 `$rsp`。在 arm64 上，对应的寄存器是 `$x19` 和 `$sp`。

#### 任务

> **Note:** `ld` 会打印 `warning: mysh64 has a LOAD segment with RWX permissions`。这说的是 `--omagic` 要求的可写、可执行的代码段，是正常现象，不是错误。`./mysh64` 给你的 shell 是 `/bin/sh`（dash），输入 `exit` 退出。`gdb` 启动时会打印两条关于硬件断点和观察点的警告。它们无害，`gdb` 照常工作。在这台机器上，用 `gdb` 设一个断点、`run`，再执行几条 `stepi` 命令，大约需要一秒。

1. 构建代码，运行 `./mysh64`，看看能不能得到一个 shell。`-g` 选项会加入调试信息，供下一步的 `gdb` 使用。

   ```
   // For arm64
   $ as  -g -o mysh64.o mysh64.s
   $ ld --omagic -o mysh64 mysh64.o
   ```

   `ld` 需要 `--omagic` 选项。代码段默认不可写，而这个程序会修改存放在它代码区里的数据，所以会崩溃。在真实的攻击中这不成问题，因为代码通常注入到可写的数据段里，比如栈或堆。shellcode 通常也不会作为独立的程序运行。

2. 用 `gdb` 调试程序，观察它怎样得到字符串 `/bin/sh` 的地址。

> **Questions:** 程序怎样构造 `argv[]` 数组？哪几行设置了 `argv[0]` 和 `argv[1]`？第（1）行和第（2）行到底是什么意思：它们放进 `x0` 和 `x1` 的地址上存放着什么？

### 任务 2.b：去掉代码中的零

shellcode 广泛用于缓冲区溢出攻击，其中很多攻击的漏洞出在字符串复制上，比如 `strcpy()`。字符串复制把零当作字符串的结尾。shellcode 中间有一个零时，零之后的内容一个字节也不会复制，攻击就会失败。并不是每个漏洞都有这个问题，但含零的 shellcode 用处有限。所以 shellcode 的机器码里不能有零。（[不含零字节的代码](#concepts-code-with-no-zero-bytes)）

`mysh64.s` 还不是真正的 shellcode，因为它的机器码里有好几个零。

1. 用 `objdump -d` 取出 `mysh64.o` 的机器码，标出机器码里含零的每一条指令。
2. 改写 `mysh64.s`：把这些指令逐一换成作用相同、但不含零的指令。本任务末尾的[指南：去除零字节](#task-02-guidelines-getting-rid-of-zeros)介绍了几种方法。

> **Note:** 任务 2.c 还要再改 `mysh64.s`，检查 02 测试的是你在那里完成的版本。想保留任务 2.b 的版本，就复制一份（例如 `cp mysh64.s mysh64-b.s`）。shellcode 是一整块字节：把你所有的代码和数据都放在 `.text` 节里。

> **Questions:** 机器码里的每个零是从哪里来的？你是怎样去掉它的？

### 任务 2.c：运行更复杂的命令

`mysh64.s` 为 `execve()` 系统调用构造了 `argv[]` 数组。它的命令 `/bin/sh` 没有命令行参数，所以数组只有两个元素：一个指向命令字符串的指针，以及零。

修改 `mysh64.s`，让 `execve` 运行下面这条命令，它用 `/bin/bash` 执行 `"echo hello; ls -la"` 命令：

```
/bin/bash -c "echo hello; ls -la"
```

它的 `argv` 数组有四个元素，shellcode 必须自己构造全部四个：

```
argv[0] = address of the "/bin/bash" string
argv[1] = address of the "-c" string
argv[2] = address of the command string "echo hello; ls -la"
argv[3] = 0
```

构建并运行它，确认命令运行了。和前面一样，你的 shellcode 里不能有零。

### 任务 2.d：传递环境变量

`execve()` 的第三个参数是指向环境变量数组的指针：程序的环境变量就是从这里传进去的。示例传的是空指针，所以它运行的程序没有任何环境变量。如果把 `mysh64.s` 里的命令从 `"/bin/sh"` 换成会打印环境变量的 `"/usr/bin/env"`，shellcode 什么也不会打印：它的进程没有环境变量。

编写 shellcode `~/lab/myenv64.s`，让它运行 `"/usr/bin/env"` 命令，并打印出下面这些环境变量。像构建 `mysh64` 那样，用 `--omagic` 构建它；`Makefile` 里没有这个新文件的规则，所以自己敲这些命令：

```
$ as -g -o myenv64.o myenv64.s
$ ld --omagic -o myenv64 myenv64.o
$ ./myenv64
aaa=hello
bbb=world
ccc=hello world
```

构造一个环境变量数组，在调用 `execve()` 之前把它的地址放进 `x2` 寄存器。构造这个数组的方法和构造 `argv[]` 数组完全一样：

```
env[0] = address to the "aaa=hello"  string
env[1] = address to the "bbb=world"  string
env[2] = address to the "ccc=hello world"  string
env[3] = 0   // 0 marks the end of the array
```

和 `mysh64.s` 一样，它的机器码里不能有零。

> **Differs from SEED:** SEED 的原文写的是 `rdx` 寄存器。在 arm64 上，第三个参数放在 `x2`。

### 指南：去除零字节

去掉 shellcode 里的零有很多方法。下面是几种常用的，在本实验中可能用得上。SEED 也有一份 arm64 的指南：[Writing ARM64 shellcode (in Ubuntu)](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md)。

> **Note:** 每改一次，就对目标文件运行一次 `objdump -d`，查看每一条指令的字。

> **Differs from SEED:** SEED 的这一节用 amd64 指令举例，并让使用 Apple 芯片的学生去看上面那份在线文档。下面几条是 SEED 的原文，指令换成了 arm64 的，思路不变。第三条是 WebSeed 加的：arm64 上会让机器码出现零的指令，比 SEED 的 amd64 列表里的多。

- 要把 `x9` 设为零，可以用 `mov x9, 0`，但这样机器码里就有零。常用的办法是零寄存器 `xzr`，它读出来永远是零：`mov x9, xzr` 把它复制到 `x9`。（SEED 的 `mysh64.s` 对 `x2` 已经这样做了。）

- 要把 `0x99` 存进 `x1`：带小数字的指令，机器码里仍可能有零字节。这是因为数字放在指令字的一个字段里，旁边还有别的字段。可以换一条指令，或者用移位。先把 `0xFFFFFFFFFFFFFF99` 存进 `x1`。再把寄存器左移 56 位，这时 `x1` 里是 `0x9900000000000000`。然后右移 56 位，最高的 56 位（7 个字节）就填上了 `0x00`：现在 `x1` 里是 `0x0000000000000099`。`movn` 指令（move not）把一个 16 位数按位取反后放进寄存器，这是得到第一步中 `0xFF...` 值的一种方法。

  ```
  movn x1, 0x66
  lsl  x1, x1, 56
  lsr  x1, x1, 56
  ```

  用 `objdump -d` 查看每条指令的机器码：寄存器编号也是指令字的一部分，所以选哪个寄存器，也可能让指令里出现零字节。

- 其他指令也有和带小数字的 `mov` 一样的问题。例如 `svc 0`（所以 SEED 的文件用的是 `svc 0x1337`），以及带小立即数的加法或传送指令，比如 `mov x0, sp`（它就是 `add x0, sp, 0`）。在 `objdump` 里看看 `mysh64.s` 和 `another_sh64.s` 的指令，了解 SEED 是怎样避开它们的。

- 字符串必须以零结尾，但像下面前两行那样定义字符串，会在代码里放进一个零。改用后两行的写法，在字符串末尾放一个非零字节（`0xFF`）：

  ```
  .ascii "abcdef"
  .byte  0x00
  .ascii "abcdef"
  .byte  0xFF
  ```

  代码拿到字符串的地址后，在运行时把这个非零字节改成 `0x00`。假设字符串的地址在 `x19` 里，字符串不算结尾的零共 6 个字节。那么就在地址 `x19 + 6` 处存一个零字节。存储指令必须从寄存器取这个零，偏移量也必须来自寄存器。直接写在指令里的偏移量，比如 `[x19, 6]`，会在机器码里放进零字节。

> **Differs from SEED:** SEED 的这一条用 `mov al` 设置 `rax` 的低字节。arm64 没有 `al` 这样的寄存器，所以换成了第二条。第二条改用别的指令或者移位，数字和寄存器也改成了适合 arm64 的。SEED 字符串例子的最后两行（`xor al, al` 和 `mov [rbx+6], al`）换成了关于存储指令的那句话。

> **Check:** 检查会自己用 `as` 和 `ld --omagic` 构建 `~/lab/mysh64.s` 和 `~/lab/myenv64.s`，再在一个新目录里运行每个程序。这个目录里只有一个随机命名的文件。通过的条件是：两个程序的 `.text` 里都没有零字节，其他节里什么也没有；`mysh64` 打印出 `hello` 和一份显示那个文件的长格式目录列表；`myenv64` 打印出的内容恰好是任务 2.d 的那三行。检查测试的是你在任务 2.c 完成的 `mysh64.s`，不是任务 2.b 的版本。检查运行时，不要改动 `~/lab` 里的文件。
