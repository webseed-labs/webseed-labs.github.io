The main purpose of shellcode is actually quite simple: to run a shell program such as `/bin/sh`. In Linux, this can be achieved by invoking the `execve()` system call.

```
execve("/bin/sh", argv[], 0)
```

We need to pass three arguments to this system call. In the arm64 architecture, they are passed through the `x0`, `x1` and `x2` registers. The pseudo-code is listed below:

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

The main challenge of writing shellcode is how to get the address of the `"/bin/sh"` string and the address of the `argv[]` array. There are two typical approaches:

- Approach 1: Store the string and the array in the code segment, and then get their addresses using the PC register, which points to the code segment. We focus on this approach in this task.
- Approach 2: Dynamically construct the string and the array on the stack, and then use the stack pointer register to get their addresses. We focus on this approach in the next task.

### Task 2.a. Understand the code

We provide a sample shellcode below. This code is for the arm64 architecture. It is `~/lab/mysh64.s`.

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

The code above first jumps to the instruction at location `two`, which does another jump (to location `one`), but this time it uses the `bl` instruction. This instruction is for function calls, i.e., before it jumps to the target location, it saves the address of the next instruction (i.e., the return address) in the link register `x30`, so when the function returns, it can return to the instruction right after the `bl` instruction. (On amd64, `call` pushes the return address onto the stack. On arm64 it goes into a register.)

In this example, the "instruction" right after the `bl` instruction is not actually an instruction; it stores a string. However, this does not matter: the `bl` instruction will save its address (i.e., the string's address) in `x30`. When we get into the function, i.e., after jumping to location `one`, `x30` holds the return address. Therefore, the `mov x19, x30` instruction actually gets the address of the string on Line (3), and saves it to the `x19` register. That is how the address of the string is obtained.

#### Tasks

Please do the following tasks:

1. Compile and run the code, and see whether you can get a shell. The `-g` option enables the debugging information, as we will debug the code.

   ```
   // For arm64
   $ as  -g -o mysh64.o mysh64.s
   $ ld --omagic -o mysh64 mysh64.o
   ```

   **Note.** We need to use the `--omagic` option when running the linker program `ld`. By default, the code segment is not writable. When this program runs, it needs to modify the data stored in the code region; if the code segment is not writable, the program will crash. This is not a problem for actual attacks, because in attacks, the code is typically injected into a writable data segment (e.g. stack or heap). Usually we do not run shellcode as a standalone program.

2. Use `gdb` to debug the program, and show how the program gets the address of the shell string `/bin/sh`.

3. Explain how the program constructs the `argv[]` array, and show which lines set the values for `argv[0]` and `argv[1]`, respectively.

4. Explain the real meaning of Lines (1) and (2).

> **Note:** `ld` prints `warning: mysh64 has a LOAD segment with RWX permissions`. That is the writable and executable code segment that `--omagic` asks for. It is expected, not an error. The shell you get from `./mysh64` is `/bin/sh` (dash); type `exit` to leave it. `gdb` prints two warnings about hardware breakpoints and watchpoints when it starts. They are harmless; `gdb` works as normal. In this machine, `gdb` with a breakpoint, `run` and a few `stepi` commands takes about a second.

#### Common `gdb` commands

Here are some `gdb` commands that may be useful to this lab. To know how to use other `gdb` commands, inside `gdb`, you can type `help` to get a list of command class names. Type `help` followed by a class name, and you can get a list of commands in that class.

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

### Task 2.b. Eliminate zeros from the code

Shellcode is widely used in buffer-overflow attacks. In many cases, the vulnerabilities are caused by string copy, such as the `strcpy()` function. For these string copy functions, zero is considered the end of the string. Therefore, if we have a zero in the middle of a shellcode, string copy will not be able to copy anything after the zero, so the attack will not be able to succeed. Although not all vulnerabilities have issues with zeros, it becomes a requirement for shellcode not to have any zero in the machine code; otherwise, the application of a shellcode will be limited.

The sample code provided in the previous section is not true shellcode, because it contains several zeros. Please use the `objdump` command to get the machine code of the shellcode and mark all the instructions that have zeros in the machine code.

To eliminate these zeros, you need to rewrite the shellcode `mysh64.s`, replacing the problematic instructions with an alternative. The section "Guidelines: Getting Rid of Zeros", below, provides some approaches that you can use to get rid of zeros. Please show the revised `mysh64.s` and explain how you get rid of each single zero from the code.

> **Note:** Task 2.c changes `mysh64.s` again, and Check 02 tests the version you finish with there, so keep a copy of your Task 2.b version for your report (for example `cp mysh64.s mysh64-b.s`). Shellcode is one block of bytes: put all of your code and data in the `.text` section.

### Task 2.c. Run a more complicated command

Inside `mysh64.s`, we construct the `argv[]` array for the `execve()` system call. Since our command is `/bin/sh`, without any command-line arguments, our `argv` array only contains two elements: the first one is a pointer to the command string, and the second one is zero.

In this task, we need to run the following command, i.e., we want to use `execve` to execute the following command, which uses `/bin/bash` to execute the `"echo hello; ls -la"` command.

```
/bin/bash -c "echo hello; ls -la"
```

In this new command, the `argv` array should have the following four elements, all of which need to be constructed inside the shellcode. Please modify `mysh64.s` and demonstrate your execution result. As usual, you cannot have any zero in your shellcode.

```
argv[0] = address of the "/bin/bash" string
argv[1] = address of the "-c" string
argv[2] = address of the command string "echo hello; ls -la"
argv[3] = 0
```

### Task 2.d. Pass environment variables

The third parameter for the `execve()` system call is a pointer to the environment variable array, and it allows us to pass environment variables to the program. In our sample program, we pass a null pointer to `execve()`, so no environment variable is passed to the program.

If we change the command `"/bin/sh"` in our shellcode `mysh64.s` to `"/usr/bin/env"`, which is a command to print out the environment variables, you can find out that when we run our shellcode, there will be no output, because our process does not have any environment variable.

In this task, we will write a shellcode called `myenv64.s`. When this program is executed, it executes the `"/usr/bin/env"` command, which can print out the following environment variables:

```
$ ./myenv64
aaa=hello
bbb=world
ccc=hello world
```

To write such a shellcode, we need to construct an environment variable array and store the address of this array in the `x2` register before invoking `execve()`. The way to construct this array is exactly the same as the way we construct the `argv[]` array. See the following:

```
env[0] = address to the "aaa=hello"  string
env[1] = address to the "bbb=world"  string
env[2] = address to the "ccc=hello world"  string
env[3] = 0   // 0 marks the end of the array
```

Put your program in `~/lab/myenv64.s`.

> **Differs from SEED:** SEED's text names the `rdx` register. On arm64 the third argument is `x2`.

### Guidelines: Getting Rid of Zeros

There are many techniques that can get rid of zeros from the shellcode. In this section, we discuss some of the common techniques that you may find useful for this lab. SEED also provides a guideline for arm64: [Writing ARM64 shellcode (in Ubuntu)](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md).

> **Note:** Run `objdump -d` on your object file after each change, and look at every instruction word.

> **Differs from SEED:** SEED's section uses amd64 instructions as its examples, and sends Apple silicon students to the online document above. These bullets are SEED's, translated to arm64 instructions, and the ideas are the same. The third bullet is WebSeed's addition: arm64 has more instructions that put zeros in the machine code than SEED's amd64 list covers.

- If we want to assign zero to `x9`, we can use `mov x9, 0`, but doing so, we get zeros in the machine code. A typical way to solve this problem is to use the zero register `xzr`, which always reads as zero: `mov x9, xzr` copies it to `x9`. (SEED's `mysh64.s` already does this for `x2`.)

- If we want to store `0x99` in `x1`, an instruction that carries a small number can still have zero bytes in its machine code, because the number sits in a field of the instruction word with other fields next to it. For such an instruction, we can use a different instruction. Another way is to use shifts. We first store `0xFFFFFFFFFFFFFF99` in `x1`. Second, we shift this register to the left by 56 bits; now `x1` contains `0x9900000000000000`. Then we shift the register to the right by 56 bits; the most significant 56 bits (7 bytes) are filled with `0x00`. After that, `x1` contains `0x0000000000000099`. The `movn` instruction (move not) puts the bitwise NOT of a 16-bit number in a register, which is one way to get the `0xFF...` value in the first step.

  ```
  movn x1, 0x66
  lsl  x1, x1, 56
  lsr  x1, x1, 56
  ```

  Check the machine code of each instruction with `objdump -d`: the register numbers are part of the instruction word, so the choice of register can put a zero byte in an instruction.

- Other instructions have the same problem as `mov` with a small number. Examples are `svc 0` (which is why SEED's file uses `svc 0x1337`) and an add or move with a small immediate such as `mov x0, sp` (which is `add x0, sp, 0`). Look at the instructions of `mysh64.s` and `another_sh64.s` in `objdump` to see how SEED avoids each of them.

- Strings need to be terminated by zero, but if we define a string using the first line of the following, we will have a zero in the code. To solve this problem, we define a string using the second line, i.e., putting a non-zero byte (`0xFF`) at the end of the string first.

  ```
  .ascii "abcdef"
  .byte  0x00
  .ascii "abcdef"
  .byte  0xFF
  ```

  After getting the address of the string, we can dynamically change the non-zero byte to `0x00`. Assume that we have saved the address of the string in `x19`. We also know the length of the string (excluding the zero) is 6. Therefore, we can store a zero byte at address `x19 + 6`. The store instruction needs to get the zero from a register and the offset from a register: an offset written in the instruction, such as `[x19, 6]`, puts zero bytes in the machine code.

> **Differs from SEED:** SEED's bullet uses `mov al` to set the low byte of `rax`. Arm64 has no register like `al`, so the second bullet takes its place: an alternative instruction, or the shifts, with the number and the registers changed to suit arm64. The last two lines of SEED's string example (`xor al, al` then `mov [rbx+6], al`) are replaced by the sentence about the store instruction.

> **Check:** the Check builds `~/lab/mysh64.s` and `~/lab/myenv64.s` itself, with `as` and `ld --omagic`, and runs each program in a new folder that holds one file with a random name. It passes when both programs have no zero byte in `.text` and nothing in any other section, `mysh64` prints `hello` and a long directory listing that shows that file, and `myenv64` prints exactly the three lines of Task 2.d. It tests the `mysh64.s` you finish with in Task 2.c, not your Task 2.b version. Leave your files in `~/lab` as they are while it runs.
