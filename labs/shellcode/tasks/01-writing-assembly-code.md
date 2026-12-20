To have direct control over which instructions go into a shellcode, the best way to write one is in assembly language. In this task, we use a sample program to get familiar with the development environment.

Assembly languages are different for different computer architectures. This machine is arm64, so the sample code, `hello.s`, is the arm64 version. It is in `~/lab`.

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

On arm64, a system call's arguments go in `x0`, `x1`, `x2`, and so on, and its number goes in `x8`. The `svc` instruction invokes it. The code above calls `write(1, msg, 14)`, then `exit`.
> **Differs from SEED:** SEED's printed listing is the amd64 one (`nasm` syntax, `rdi`, `rsi`, `rdx`, `rax`, `syscall`). The listing above is `~/lab/hello.s`, SEED's arm64 file, with the same job: it prints a greeting and exits.

## Compiling to object code

We compile the assembly code using `as`, the assembler for the arm64 architecture. (SEED's amd64 text uses `nasm -f elf64`.) The result is an object file in the Executable and Linkable Format (ELF), a common file format for executables, object code and shared libraries.

```
$ as -o hello.o hello.s
```

## Linking to generate the final binary

Once we have the object code `hello.o`, we run the linker `ld`, the last step in compilation, to get the executable `hello`. If we run it, it prints out `Hello, World!`.

```
$ ld hello.o -o hello
$ ./hello
Hello, World!
```

> **Differs from SEED:** `~/lab/Makefile` is SEED's. `make hello` runs these two commands, and `make` builds all three sample programs. Check 01 looks for the program at `~/lab/hello`.

## Getting the machine code

In most attacks, we only need the machine code of the shellcode, not a standalone executable file, which contains data other than the actual machine code. Technically, only the machine code is called shellcode. Therefore, we need to extract the machine code from the executable file or the object file. There are various ways to do that. One way is to use the `objdump` command to disassemble the executable or object file. On arm64 there is only one assembly syntax, so we use `objdump -d` with no syntax option.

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

In the above printout, the numbers after the colons are machine code. You can also use the `xxd` command to print out the content of the binary file, and you should be able to find the shellcode's machine code in the printout.

```
$ xxd -p -c 20 hello.o
7f454c460201010000000000000000000100b700
...
08000700200080d201000010c20180d2080880d2
010000d4a80b80d2010000d448656c6c6f2c2057
...
```

> **Differs from SEED:** SEED's printout is for amd64. This one is `hello.o` assembled on this machine, shortened with `...`. The machine code is the run of bytes that starts at `200080d2`, the first instruction word, as it is stored in the file. The text of the message follows it, because `msg` is in the `.data` section. Each arm64 instruction is 4 bytes long. `objdump` prints a whole instruction as one number, most significant byte first, while the file stores the least significant byte first. `./hello` ends with a status other than 0, because `exit` uses whatever is left in `x0`; that does not matter.

## Task

Your task is to go through the entire process: compiling and running the sample code, and then getting the machine code from the binary.

> **Differs from SEED:** Check 01 passes when `~/lab/hello` is an ELF file that prints `Hello, World!` when it runs. SEED's source is given, so the Check only tells you that the build worked. Getting the machine code, the other half of the task, is not checked.
