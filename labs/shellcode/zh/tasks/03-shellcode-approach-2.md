第二种方法在代码运行时把 shell 字符串和 `argv[]` 数组构造在栈上，再从栈指针得到它们的地址。SEED 为它写的示例 shellcode 是 `~/lab/another_sh64.s`。代码里的注释简要说明了原理；SEED 教材讲得详细得多。

```
.section .text
.global _start

_start:
    // Let x8 = 0x68732f2f6e69622f, which is "/bin//sh"
    movz x8, 0x622f
    movk x8, 0x6e69, lsl 16
    movk x8, 0x2f2f, lsl 32
    movk x8, 0x6873, lsl 48

    stp  x8, xzr, [sp, -16]!  // push 0 and x8 into stack
    //mov  x0, sp             // This one has a zero in the machine code
    adds x9, sp, 88           // x9 = sp + 88
    mov  x8, 88               // x8 = 88
    sub  x0, x9, x8           // x0 = x9 - x8 = sp

    stp  x0, xzr, [sp, -16]!  // push argv[0] and argv[1] into stack

    //mov  x1, sp             // This one has a zero in the machine code
    adds x9, sp, 88           // x9 = sp + 88
    mov  x8, 88               // x8 = 88
    sub  x1, x9, x8           // x1 = x9 - x8 = sp

    mov  x2, xzr              // x2 = 0
    mov  x8, 221              // x8 = 221: execve's system call number
    svc  0x1337               // Invoke execve()
```

> **Differs from SEED:** SEED 讲义里印的是 amd64 版的代码。这里是 SEED 的 arm64 文件 `~/lab/another_sh64.s`，作用相同：启动 `/bin/sh`。

用下面的命令把它构建成 64 位程序：

```
// For arm64
$ as another_sh64.s -o another_sh64.o
$ ld another_sh64.o -o another_sh64
```

> **Note:** `make another_sh64` 会运行上面两条命令。

> **Differs from SEED:** SEED 的原文在这里把文件叫作 `mysh_64.s`、`mysh_64.o` 和 `mysh_64`，还先给出了 amd64 的命令（`nasm`）。这里的文件名是 `another_sh64.s`。

### 任务 3.a

示例运行的是 `"/bin/sh"`。修改它，让它运行下面这条更复杂的 shell 命令，命令的字符串和 `argv[]` 数组都构造在栈上：

```
/bin/bash -c "echo hello; ls -la"
```

然后用 `objdump -d` 查看它的机器码，确认里面没有零。

> **Note:** 和 `mysh64.s` 一样，把答案写在 `~/lab/another_sh64.s` 里；想保留原文件，就先复制一份。

### 任务 3.b

> **Questions:** 比较本实验的两种方法。每种方法怎样找到数据的地址？要让每种方法不含零，各需要做什么？你更喜欢哪一种，为什么？

### 附录：在攻击代码中使用 shellcode

真实的攻击把 shellcode 放在攻击代码里，比如 Python 或 C 程序，通常是放在数组中。手工把机器码转换成数组很繁琐，要反复做时更是如此。SEED 的 `~/lab/convert.py` 可以替你完成。复制 `xxd` 输出中属于 shellcode 的部分，粘贴到程序里标有 `"""` 的两行之间：

```python
#!/usr/bin/env python3

# Run "xxd -p -c 20 rev_sh.o",
# copy and paste the machine code to the following:
ori_sh ="""
copy and paste machie code here
"""

sh = ori_sh.replace("\n", "")

length  = int(len(sh)/2)
print("Length of the shellcode: {}".format(length))
s = 'shellcode= (\n' + '   "'
for i in range(length):
    s += "\\x" + sh[2*i] + sh[2*i+1]
    if i > 0 and i % 16 == 15:
       s += '"\n' + '   "'
s += '"\n' + ").encode('latin-1')"
print(s)
```

`convert.py` 会打印出类似下面的 Python 代码，你可以把它放进攻击代码。这段代码把 shellcode 存放在一个 Python 数组里。

```
$ ./convert.py
Length of the shellcode: 8
shellcode= (
   "\x20\x00\x80\xd2\x01\x00\x00\x10"
).encode('latin-1')
```

> **Note:** `copy and paste machie code here` 这一行和 `rev_sh.o` 都和 SEED 文件里的一样：它们是 SEED 的占位内容。目标文件名请用你自己的。附录不是任务，里面的内容都不检查。

> **Differs from SEED:** SEED 的示例输出是 35 字节的 32 位 x86 机器码。上面的输出只取了 `hello.o` 的前两个指令字，用来展示格式。

> **Check:** 检查会自己用 `as` 和 `ld --omagic` 构建 `~/lab/another_sh64.s`（程序不改写自己的代码时，这个选项不会改变程序），再在一个新目录里运行它。这个目录里只有一个随机命名的文件。通过的条件是：程序的 `.text` 里没有零字节，其他节里什么也没有；它打印出 `hello`，以及一份显示那个文件的长格式目录列表。检查运行时，不要改动 `~/lab` 里的文件。
