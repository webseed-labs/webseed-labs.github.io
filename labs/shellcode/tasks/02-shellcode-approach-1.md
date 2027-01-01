Shellcode's usual job is simple: to start a shell program such as `/bin/sh`. On Linux it does that with the `execve()` system call:

```
execve("/bin/sh", argv[], 0)
```

On arm64 the call's three arguments go in the `x0`, `x1` and `x2` registers. In pseudo-code:

```
// For the arm64 architecture
 Let x0  = address of the "/bin/sh" string
 Let x1  = address of the argv[] array
 Let x2  = 0

 Let x8 =  221   // 221 is execve's system call number
 svc 0x1337      // Invoke execve()
```

> **Note:** The arm64 kernel ignores the number after `svc`, so `svc 0x1337` does the same as `svc 0`.

> **Differs from SEED:** SEED's handout shows the amd64 pseudo-code (`rdi`, `rsi`, `rdx`, `rax`, 59, `syscall`) first and the arm64 pseudo-code second. Only the arm64 one is shown here.

The hard part is finding the address of the `"/bin/sh"` string and the address of the `argv[]` array ([Finding your own data at run time](#concepts-finding-your-own-data-at-run-time)). There are two usual approaches:

- Approach 1: store the string and the array in the code segment, and get their addresses from the PC register, which points into the code segment. This task uses it.
- Approach 2: build the string and the array on the stack while the code runs, and get their addresses from the stack pointer register. Task 3 uses it.

### Task 2.a. Understand the code

This is SEED's sample shellcode for arm64, `~/lab/mysh64.s`:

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

> **Note:** `~/lab/mysh64.s` has no `(1)`, `(2)` or `(3)` marks. They are only in the listing above, on the line `mov x0, x19`, the line `adds x1, x19, 8` and the line with the string `/bin/sh`.

> **Differs from SEED:** SEED's printed listing is the amd64 one, with the lines marked (1), (2) and (3). The listing above is SEED's arm64 version (`~/lab/mysh64.s`), with the marks added on the lines that match SEED's, in the same order.

The code first branches to `two`, where `bl one` branches again, to `one`. `bl` is the instruction for function calls. Before it branches, it saves the address of the next instruction, the return address, in the link register `x30`, so that the function can return to the instruction right after the `bl`. (On amd64, `call` pushes the return address onto the stack. On arm64 it goes into a register.)

Here, what follows the `bl` instruction is not an instruction but a string. That does not matter: `bl` still saves its address, the string's address, in `x30`. At `one`, `x30` holds that return address, so `mov x19, x30` saves the address of the string on Line (3) in `x19`. That is how the code gets the string's address.

#### Common `gdb` commands

In step 2 below you debug the program with `gdb`. These commands are useful in this lab. For the others, type `help` inside `gdb` to list the classes of commands, and `help` followed by a class name to list the commands in it.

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

> **Differs from SEED:** SEED's list names `$rbx` and `$rsp`. On arm64 the registers are `$x19` and `$sp`.

#### Tasks

> **Note:** `ld` prints `warning: mysh64 has a LOAD segment with RWX permissions`. That is the writable and executable code segment that `--omagic` asks for. It is expected, not an error. The shell you get from `./mysh64` is `/bin/sh` (dash); type `exit` to leave it. `gdb` prints two warnings about hardware breakpoints and watchpoints when it starts. They are harmless; `gdb` works as normal. In this machine, `gdb` with a breakpoint, `run` and a few `stepi` commands takes about a second.

1. Build the code, run `./mysh64`, and see whether you get a shell. The `-g` option adds debugging information, for `gdb` in the next step.

   ```
   // For arm64
   $ as  -g -o mysh64.o mysh64.s
   $ ld --omagic -o mysh64 mysh64.o
   ```

   `ld` needs the `--omagic` option. By default the code segment is not writable, and this program changes the data stored in its code region, so it would crash. That is no problem in a real attack, where the code is usually injected into a writable data segment, such as the stack or the heap. Shellcode does not usually run as a program of its own.

2. Debug the program with `gdb`, and watch how it gets the address of the string `/bin/sh`.

> **Questions:** How does the program build the `argv[]` array, and which lines set `argv[0]` and `argv[1]`? What do Lines (1) and (2) really mean: what is at the addresses they put in `x0` and `x1`?

### Task 2.b. Eliminate zeros from the code

Shellcode is widely used in buffer-overflow attacks, and in many of them the vulnerability is in a string copy, such as `strcpy()`. A string copy takes a zero as the end of the string. It copies nothing after a zero in the middle of shellcode, so the attack fails. Not every vulnerability has this problem, but shellcode that has a zero is of limited use, so shellcode must have no zero in its machine code. ([Code with no zero bytes](#concepts-code-with-no-zero-bytes))

`mysh64.s` is not true shellcode yet, because its machine code has several zeros.

1. Get the machine code of `mysh64.o` with `objdump -d`, and mark every instruction that has a zero in its machine code.
2. Rewrite `mysh64.s`: replace each of those instructions with another that does the same job with no zero. [Guidelines: Getting Rid of Zeros](#task-02-guidelines-getting-rid-of-zeros), at the end of this task, shows some ways.

> **Note:** Task 2.c changes `mysh64.s` again, and Check 02 tests the version you finish with there. To keep your Task 2.b version, copy it (for example `cp mysh64.s mysh64-b.s`). Shellcode is one block of bytes: put all of your code and data in the `.text` section.

> **Questions:** Where did each zero in the machine code come from, and how did you get rid of it?

### Task 2.c. Run a more complicated command

`mysh64.s` builds the `argv[]` array for the `execve()` system call. Its command, `/bin/sh`, has no command-line arguments, so the array has only two elements: a pointer to the command string, and zero.

Change `mysh64.s` so that `execve` runs this command, which uses `/bin/bash` to run the `"echo hello; ls -la"` command:

```
/bin/bash -c "echo hello; ls -la"
```

Its `argv` array has four elements, and the shellcode must build all of them itself:

```
argv[0] = address of the "/bin/bash" string
argv[1] = address of the "-c" string
argv[2] = address of the command string "echo hello; ls -la"
argv[3] = 0
```

Build and run it, and see that the command runs. As before, your shellcode must have no zero in it.

### Task 2.d. Pass environment variables

`execve()`'s third argument is a pointer to the environment variable array: through it, a program is given its environment variables. The sample passes a null pointer, so the program it runs gets none. If you change the command in `mysh64.s` from `"/bin/sh"` to `"/usr/bin/env"`, which prints the environment variables, the shellcode prints nothing, because its process has no environment variable.

Write shellcode, `~/lab/myenv64.s`, that runs the `"/usr/bin/env"` command and prints these environment variables. Build it with `--omagic`, as you built `mysh64`; the `Makefile` has no rule for this new file, so give the commands yourself:

```
$ as -g -o myenv64.o myenv64.s
$ ld --omagic -o myenv64 myenv64.o
$ ./myenv64
aaa=hello
bbb=world
ccc=hello world
```

Build an environment variable array, and put its address in the `x2` register before you invoke `execve()`. You build this array exactly as you build the `argv[]` array:

```
env[0] = address to the "aaa=hello"  string
env[1] = address to the "bbb=world"  string
env[2] = address to the "ccc=hello world"  string
env[3] = 0   // 0 marks the end of the array
```

Like `mysh64.s`, it must have no zero in its machine code.

> **Differs from SEED:** SEED's text names the `rdx` register. On arm64 the third argument is `x2`.

### Guidelines: Getting Rid of Zeros

There are many ways to get rid of zeros in shellcode. Here are some common ones that you may find useful in this lab. SEED also has a guideline for arm64: [Writing ARM64 shellcode (in Ubuntu)](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md).

> **Note:** Run `objdump -d` on your object file after each change, and look at every instruction word.

> **Differs from SEED:** SEED's section uses amd64 instructions as its examples, and sends Apple silicon students to the online document above. These bullets are SEED's, translated to arm64 instructions, and the ideas are the same. The third bullet is WebSeed's addition: arm64 has more instructions that put zeros in the machine code than SEED's amd64 list covers.

- To set `x9` to zero, you can use `mov x9, 0`, but then the machine code has zeros. The usual fix is the zero register `xzr`, which always reads as zero: `mov x9, xzr` copies it to `x9`. (SEED's `mysh64.s` already does this for `x2`.)

- To store `0x99` in `x1`: an instruction that carries a small number can still have zero bytes in its machine code, because the number sits in a field of the instruction word, next to other fields. Use a different instruction, or use shifts. First store `0xFFFFFFFFFFFFFF99` in `x1`. Then shift the register left by 56 bits, so that `x1` holds `0x9900000000000000`. Then shift it right by 56 bits, which fills the most significant 56 bits (7 bytes) with `0x00`: `x1` now holds `0x0000000000000099`. The `movn` instruction (move not) puts the bitwise NOT of a 16-bit number in a register, which is one way to get the `0xFF...` value of the first step.

  ```
  movn x1, 0x66
  lsl  x1, x1, 56
  lsr  x1, x1, 56
  ```

  Check the machine code of each instruction with `objdump -d`: the register numbers are part of the instruction word, so the choice of register can put a zero byte in an instruction.

- Other instructions have the same problem as `mov` with a small number. Examples are `svc 0` (which is why SEED's file uses `svc 0x1337`) and an add or move with a small immediate, such as `mov x0, sp` (which is `add x0, sp, 0`). Look at the instructions of `mysh64.s` and `another_sh64.s` in `objdump` to see how SEED avoids each of them.

- A string must end with a zero, but a string defined as in the first two lines below puts a zero in the code. Define it as in the last two lines instead, with a non-zero byte (`0xFF`) at the end of the string:

  ```
  .ascii "abcdef"
  .byte  0x00
  .ascii "abcdef"
  .byte  0xFF
  ```

  Once the code has the string's address, it changes the non-zero byte to `0x00` while it runs. Say the address of the string is in `x19`, and the string, not counting the zero, is 6 bytes long. Then store a zero byte at address `x19 + 6`. The store instruction must take the zero from a register and the offset from a register: an offset written in the instruction, such as `[x19, 6]`, puts zero bytes in the machine code.

> **Differs from SEED:** SEED's bullet uses `mov al` to set the low byte of `rax`. Arm64 has no register like `al`, so the second bullet takes its place: an alternative instruction, or the shifts, with the number and the registers changed to suit arm64. The last two lines of SEED's string example (`xor al, al` then `mov [rbx+6], al`) are replaced by the sentence about the store instruction.

> **Check:** the Check builds `~/lab/mysh64.s` and `~/lab/myenv64.s` itself, with `as` and `ld --omagic`, and runs each program in a new folder that holds one file with a random name. It passes when both programs have no zero byte in `.text` and nothing in any other section, `mysh64` prints `hello` and a long directory listing that shows that file, and `myenv64` prints exactly the three lines of Task 2.d. It tests the `mysh64.s` you finish with in Task 2.c, not your Task 2.b version. Leave your files in `~/lab` as they are while it runs.
