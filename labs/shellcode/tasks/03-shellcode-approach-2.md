Another approach to get the shell string and the `argv[]` array is to dynamically construct them on the stack, and then use the stack pointer register to get their addresses. A sample shellcode using this approach is listed below. It is `~/lab/another_sh64.s`.

A brief explanation of the code is given in the comments, but if you want a full explanation, you can find a much more detailed one in the SEED book.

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

> **Differs from SEED:** SEED's printed listing is the amd64 one. This is SEED's arm64 file, `~/lab/another_sh64.s`, with the same job: it starts `/bin/sh`.

We can use the following commands to compile the assembly code into 64-bit binary code:

```
// For arm64
$ as another_sh64.s -o another_sh64.o
$ ld another_sh64.o -o another_sh64
```

> **Note:** `make another_sh64` runs the two commands above.

> **Differs from SEED:** SEED's text names the files `mysh_64.s`, `mysh_64.o` and `mysh_64` here, and gives the amd64 commands (`nasm`) first. Here the file is called `another_sh64.s`.

### Task 3.a

The code example shows how to execute `"/bin/sh"`. In this task, we need to revise the shellcode, so it can execute a more complicated shell command, listed in the following. Please write your code to achieve this. You need to show that there is no zero in your code.

```
/bin/bash -c "echo hello; ls -la"
```

> **Note:** Write your answer in `~/lab/another_sh64.s`, as you did for `mysh64.s`; keep a copy of the original if you want it.

### Task 3.b

> **Questions:** Please compare the two approaches in this lab. Which one do you like better, and why?

### Appendix: Using the shellcode in attacking code

In actual attacks, we need to include the shellcode in our attacking code, such as a Python or C program. We usually store the machine code in an array, but converting the machine code printed above to the array assignment in Python and C programs is quite tedious if done manually, especially if we need to perform this process many times in the lab. SEED wrote the following Python code to help with this process. Just copy whatever you get from the `xxd` command (only the shellcode part) and paste it into the following code, between the lines marked by `"""`. It is `~/lab/convert.py`.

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

The `convert.py` program will print out the following kind of Python code, which you can include in your attack code. It stores the shellcode in a Python array.

```
$ ./convert.py
Length of the shellcode: 8
shellcode= (
   "\x20\x00\x80\xd2\x01\x00\x00\x10"
).encode('latin-1')
```

> **Note:** The lines `copy and paste machie code here` and `rev_sh.o` are as SEED's file has them: they are SEED's placeholders. Use the name of your own object file. The appendix is not a task, and nothing in it is checked.

> **Differs from SEED:** SEED's sample output shows 35 bytes of 32-bit x86 machine code. The output above is for the first two instruction words of `hello.o` only, to show the format.

> **Check:** the Check builds `~/lab/another_sh64.s` itself, with `as` and `ld --omagic` (which does not change a program that does not write to its code), and runs the program in a new folder that holds one file with a random name. It passes when the program has no zero byte in `.text` and nothing in any other section, and prints `hello` and a long directory listing that shows that file. Leave your file in `~/lab` as it is while it runs.
