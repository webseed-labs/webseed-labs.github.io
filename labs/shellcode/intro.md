### Files

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's arm64 files: the sample programs `hello.s`, `mysh64.s` and `another_sh64.s`, a `Makefile` that builds them, and `convert.py` (Appendix).

### Tools

The tools are `as`, `ld`, `objdump`, `xxd`, `gdb` and `python3`. `sudo` works for `seed`, and there is no Internet access. You work as `seed` in Bash. This machine is a 64-bit Arm (arm64) machine, so all the assembly code is arm64.

`ld --omagic` prints a warning, `LOAD segment with RWX permissions`. It is expected: the code segment is writable on purpose (Task 2.a explains why).

### The Checks

Tasks 1 to 3 have a Check button. Check 01 runs your `~/lab/hello`. Checks 02 and 03 build your `.s` files from `~/lab` themselves, in a folder of their own that they remove afterwards, and run the programs there. Each Check runs programs as `seed`, with no input and a time limit. It tests the result and never the way you got it. The questions for your report are not checked. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:**
>
> - SEED's handout is written for amd64 and, in places, points Apple silicon students to the `arm` folder. This lab is the arm64 version throughout. The listings, the assembler (`as`, not `nasm`), the registers (`x0`, `x1`, `x2`, `x8`), the system call (`svc`) and the commands (`objdump -d`, with no `-Mintel`) are arm64, and the section "Getting Rid of Zeros" is SEED's text translated to arm64 instructions.
> - SEED's own arm64 guideline, [Writing ARM64 shellcode](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md), is linked from Task 2.b, as in the handout. The three tasks, their numbering and their questions are SEED's.
> - This lab runs in your browser, on Debian 13, in a virtual machine, not on SEED's Ubuntu 20.04 VM.
> - The Check buttons are WebSeed's addition: SEED has none.
