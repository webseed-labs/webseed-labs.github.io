shellcode 要用汇编语言写，这样其中的每条指令都由你来选。这个任务用一个示例程序带你走一遍工具：从汇编代码到能运行的程序，再从程序到它的机器码。本实验里的每个程序都用同样的步骤。

每种架构都有自己的汇编语言。这台机器是 arm64，所以示例程序，也就是 `~/lab` 里的 `hello.s`，是 arm64 代码：

```
.section .text
.global _start

_start:
        mov    x0, 1
        adr    x1, msg
        mov    x2, 14
        mov    x8, 64   // system call write()
        svc    0

        mov    x8, 93
        svc    0        // system call exit()

.data
        msg: .ascii "Hello, World!\n"
```

在 arm64 上，系统调用号放在 `x8`，参数依次放在 `x0`、`x1`、`x2` 等寄存器里。`svc` 指令发起调用。这个程序先调用 `write(1, msg, 14)`，再调用 `exit`。

> **Differs from SEED:** SEED 讲义里印的是 amd64 版的代码（`nasm` 语法，`rdi`、`rsi`、`rdx`、`rax`、`syscall`）。上面的代码是 `~/lab/hello.s`，即 SEED 的 arm64 文件，作用相同：打印一句问候，然后退出。

在 `~/lab` 里：

1. 用 arm64 的汇编器 `as` 汇编这个程序。（SEED 的 amd64 版用的是 `nasm -f elf64`。）得到的 `hello.o` 是一个 ELF 格式的目标文件。ELF 即可执行与可链接格式（Executable and Linkable Format），是可执行文件、目标代码和共享库常用的文件格式。

   ```
   $ as -o hello.o hello.s
   ```

2. 用 `ld` 链接 `hello.o`，得到可执行文件 `hello`，这是构建的最后一步。运行它，会打印 `Hello, World!`。它的退出状态不是 0，因为 `exit` 用的是 `x0` 里剩下的值；这没有关系。

   ```
   $ ld hello.o -o hello
   $ ./hello
   Hello, World!
   ```

3. 取出机器码。攻击只需要机器码，不需要完整的可执行文件，可执行文件里还有其他数据。严格地说，只有机器码才叫 shellcode。取出机器码的一种方法是用 `objdump` 反汇编文件。arm64 只有一种汇编语法，所以 `objdump -d` 不需要语法选项。冒号后面的数字就是机器码。

   ```
   $ objdump -d hello.o
   hello.o:     file format elf64-littleaarch64

   Disassembly of section .text:

   0000000000000000 <_start>:
      0:	d2800020 	mov	x0, #0x1                   	// #1
      4:	10000001 	adr	x1, 0 <_start>
      8:	d28001c2 	mov	x2, #0xe                   	// #14
      c:	d2800808 	mov	x8, #0x40                  	// #64
     10:	d4000001 	svc	#0x0
     14:	d2800ba8 	mov	x8, #0x5d                  	// #93
     18:	d4000001 	svc	#0x0
   ```

4. 用 `xxd` 打印文件的字节，在其中找到同样的机器码。每条 arm64 指令长 4 字节。`objdump` 把一整条指令打印成一个数，最高有效字节在前；而文件里存放的顺序是最低有效字节在前。

   ```
   $ xxd -p -c 20 hello.o
   7f454c460201010000000000000000000100b700
   ...
   08000700200080d201000010c20180d2080880d2
   010000d4a80b80d2010000d448656c6c6f2c2057
   ...
   ```

> **Note:** `~/lab/Makefile` 来自 SEED。`make hello` 会运行第 1 步和第 2 步的命令，`make` 会构建全部三个示例程序。

> **Note:** 机器码是从第一条指令的字开始的那串字节，这个字在文件中存为 `200080d2`。紧跟在后面的是消息的文字，因为 `msg` 在 `.data` 节里。

> **Differs from SEED:** SEED 印出的输出是 amd64 的。这里的输出来自在这台机器上汇编的 `hello.o`，并用 `...` 做了删节。

> **Check:** 检查通过的条件：`~/lab/hello` 是一个 ELF 文件，以 `seed` 身份运行、不给输入时，5 秒内打印出 `Hello, World!`。SEED 已经给出了源代码，所以检查只能告诉你构建成功了。任务的另一半，即取出机器码，不检查。
