You write shellcode in assembly language, so that you choose every instruction that goes into it. This task walks through the tools on a sample program: from assembly code to a running program, and from the program to its machine code. You use the same steps for every program in this lab.

Each architecture has its own assembly language. This machine is arm64, so the sample program, `hello.s` in `~/lab`, is arm64 code:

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

On arm64, a system call's number goes in `x8` and its arguments in `x0`, `x1`, `x2`, and so on. The `svc` instruction makes the call. This program calls `write(1, msg, 14)`, then `exit`.

> **Differs from SEED:** SEED's printed listing is the amd64 one (`nasm` syntax, `rdi`, `rsi`, `rdx`, `rax`, `syscall`). The listing above is `~/lab/hello.s`, SEED's arm64 file, with the same job: it prints a greeting and exits.

In `~/lab`:

1. Assemble the program with `as`, the assembler for arm64. (SEED's amd64 text uses `nasm -f elf64`.) The result, `hello.o`, is an object file in ELF, the Executable and Linkable Format: a common file format for executables, object code and shared libraries.

   ```
   $ as -o hello.o hello.s
   ```

2. Link `hello.o` with `ld`, the last step of a build, to get the executable `hello`. Run it, and it prints `Hello, World!`. It ends with a status other than 0, because `exit` uses whatever is left in `x0`; that does not matter.

   ```
   $ ld hello.o -o hello
   $ ./hello
   Hello, World!
   ```

3. Get the machine code. An attack needs only the machine code, not a whole executable file, which holds other data too. Strictly, only the machine code is called shellcode. One way to get it is to disassemble the file with `objdump`. Arm64 has only one assembly syntax, so `objdump -d` takes no syntax option. The numbers after the colons are the machine code.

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

4. Print the bytes of the file with `xxd`, and find the same machine code in them. Each arm64 instruction is 4 bytes long. `objdump` prints a whole instruction as one number, most significant byte first, while the file stores the least significant byte first.

   ```
   $ xxd -p -c 20 hello.o
   7f454c460201010000000000000000000100b700
   ...
   08000700200080d201000010c20180d2080880d2
   010000d4a80b80d2010000d448656c6c6f2c2057
   ...
   ```

> **Note:** `~/lab/Makefile` is SEED's. `make hello` runs the commands of steps 1 and 2, and `make` builds all three sample programs.

> **Note:** The machine code is the run of bytes that starts at `200080d2`, the first instruction word, as it is stored in the file. The text of the message follows it, because `msg` is in the `.data` section.

> **Differs from SEED:** SEED's printout is for amd64. This one is `hello.o` assembled on this machine, shortened with `...`.

> **Check:** the Check passes when `~/lab/hello` is an ELF file that prints `Hello, World!` when it runs, as `seed`, with no input, within 5 seconds. SEED's source is given, so the Check only tells you that the build worked. Getting the machine code, the other half of the task, is not checked.
