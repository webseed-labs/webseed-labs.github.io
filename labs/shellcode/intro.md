Shellcode is widely used in many attacks that involve code injection. Writing shellcode is quite challenging. Although we can easily find existing shellcode on the Internet, there are situations where we have to write shellcode that meets certain specific requirements. Moreover, writing shellcode from scratch is always exciting. There are several interesting techniques involved, and the purpose of this lab is to help you understand them so you can write your own shellcode.

There are several challenges in writing shellcode. One is to make sure there is no zero in the binary. The other is to find the address of the data used in the command. The first challenge is not very difficult, and there are several ways to solve it. The solutions to the second challenge lead to two typical approaches. In one approach, data are pushed onto the stack while the code runs, so their addresses can be obtained from the stack pointer. In the other, data are stored in the code region, right after a branch-with-link instruction. When that instruction runs, the address of the data is saved as the return address. Both solutions are quite elegant, and we hope you learn both techniques. The lab covers these topics:

- Shellcode
- Assembly code
- Disassembling

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's arm64 files: the sample programs `hello.s`, `mysh64.s` and `another_sh64.s`, a `Makefile` that builds them, and `convert.py` (Appendix). The tools are `as`, `ld`, `objdump`, `xxd`, `gdb` and `python3`. `sudo` works for `seed`, and there is no Internet access. You work as `seed` in Bash. This machine is a 64-bit Arm (arm64) machine, so all the assembly code is arm64.

`ld --omagic` prints a warning, `LOAD segment with RWX permissions`. It is expected: the code segment is writable on purpose (Task 2.a explains why).

> **Differs from SEED:**
>
> - SEED's handout is written for amd64 and, in places, points Apple silicon students to the `arm` folder. This lab is the arm64 version throughout. The listings, the assembler (`as`, not `nasm`), the registers (`x0`, `x1`, `x2`, `x8`), the system call (`svc`) and the commands (`objdump -d`, with no `-Mintel`) are arm64, and the section "Getting Rid of Zeros" is SEED's text translated to arm64 instructions.
> - SEED's own arm64 guideline, [Writing ARM64 shellcode](https://github.com/seed-labs/seed-labs/blob/master/category-software/Shellcode/arm/shellcode_arm64.md), is linked from Task 2.b, as in the handout. The three tasks, their numbering and their questions are SEED's.
> - This lab runs in your browser, on Debian 13, in a virtual machine, not on SEED's Ubuntu 20.04 VM.
> - The Check buttons are WebSeed's addition: SEED has none. Check 01 tests `~/lab/hello`; Check 02 builds `~/lab/mysh64.s` and `~/lab/myenv64.s` itself; Check 03 builds `~/lab/another_sh64.s` itself. Each Check tests the result and never the way you got it. The questions for your report are not checked.
