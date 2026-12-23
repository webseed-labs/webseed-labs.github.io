Shellcode is widely used in attacks that involve code injection. Existing shellcode is easy to find, but sometimes you need shellcode that meets specific requirements. In this lab you write your own, in arm64 assembly.

Writing shellcode has two challenges: there must be no zero in the binary, and the code must find the address of the data used in the command. The second has two typical solutions. In one, data are pushed onto the stack while the code runs, so their addresses come from the stack pointer. In the other, data are stored in the code region, right after a branch-with-link instruction, which saves their address as the return address. You learn both.

### System calls

A program cannot start another program by itself. It asks the kernel, with a system call. On arm64 Linux, the program puts the call's number in register x8 and its arguments in x0, x1, x2 and so on, then runs `svc`, which switches to the kernel. The result comes back in x0.

On arm64, `write` is call 64 and `exit` is 93, as in `hello.s`. Shellcode makes system calls itself, so it need not know where the C library is in memory.

### execve

`execve(path, argv, envp)` replaces the program a process is running with another one. If it succeeds, it does not return: the new program runs in the same process. Its three arguments are addresses:

- `path`: the program's file name, such as `/bin/date`, as a string that ends with a zero byte.
- `argv`: an array of pointers, one to each argument string, ending with a null pointer (eight zero bytes on a 64-bit machine). By convention, `argv[0]` names the program itself.
- `envp`: an array of the same shape, pointing to environment variables, strings of the form `NAME=value`. On Linux, a null pointer here means an empty environment.

![x0 points to the string /bin/ls, which ends in a zero byte. x1 points to an array whose entries point to /bin/ls and to -l, and end with 0. x2 holds 0 and x8 holds 221.](figures/execve-args.svg "To run /bin/ls -l, execve needs strings and a pointer array in memory, and registers that point to them.")

### Code with no zero bytes

Shellcode often travels in a string that a function such as `strcpy()` copies. The copy stops at the first zero byte, so shellcode must contain none.

Zeros appear easily. A string ends with one. As a 64-bit value, the number 16 is one byte of 16 and seven zero bytes. An arm64 instruction is a 32-bit word made of fields, and a small number in a wide field leaves the field's upper bits zero, often whole zero bytes.

The guidelines at the end of Task 2 show how to remove them.

### Finding your own data at run time

An attack copies shellcode into memory, such as a buffer on the stack, at an address the attacker may not know exactly. So shellcode works out the addresses of its own data while it runs, from a register that holds an address near it.

- **The program counter (PC)** holds the address of the instruction being run. On arm64 it is not one of the general-purpose registers, but `bl` (branch with link) jumps and puts the address of the instruction after it in the link register, x30.
- **The stack pointer (sp)** holds the address of the top of the stack, which grows toward lower addresses. Code that moves sp down and stores data at the new top has the data's address in sp.

### Two architectures

SEED's handout uses amd64 (x86-64). This lab's machine is arm64. The ideas are the same; the details differ:

- amd64 instructions are 1 to 15 bytes long; arm64's are all 4 bytes.
- amd64 makes a system call with `syscall`, its number in `rax` and its first three arguments in `rdi`, `rsi` and `rdx`. `execve` is 59 there, 221 on arm64.
- amd64's `call` pushes the return address onto the stack; arm64's `bl` puts it in x30.

### Key terms

- **System call**: a program's request to the kernel, made on arm64 with `svc`.
- **execve**: the system call that replaces a process's program with another one.
- **argv**: the array of pointers to a program's argument strings.
- **Null pointer**: a pointer whose value is 0. It ends `argv` and `envp`.
- **Link register (x30)**: the register in which `bl` saves the return address.
- **Stack pointer (sp)**: the register that holds the address of the stack's top.

### Check yourself

```question
You want `execve()` to run `/bin/cat /etc/hostname`. What must the `argv` array hold?
---
Three 8-byte entries: the address of the string `/bin/cat` (by convention, `argv[0]` names the program), the address of the string `/etc/hostname`, and 0, the null pointer that ends the array. Each string ends with a zero byte.
```

```question
`objdump -d` shows the instruction `mov x3, #0x5` as `d28000a3`. Can `strcpy()` copy it whole?
---
No. The file stores the word least significant byte first, as `a3 00 80 d2`. The second byte is zero, so the copy stops there. It comes from the field that holds the number 5.
```

```question
A test program's string is at address `0x400100` when you run it on its own. Why can't shellcode simply load that number as its string's address?
---
In an attack the shellcode is copied somewhere else, such as a buffer on the stack, so its string is no longer there. The 64-bit value also has zero bytes. The shellcode must work out the address while it runs.
```

Chapter 9 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers shellcode in detail.
