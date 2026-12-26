Two countermeasures remain ([Countermeasures](#concepts-countermeasures)). Try each one against SEED's programs.

### Task 7.a: StackGuard

GCC can add a protection called StackGuard that stops buffer overflows. The servers' programs were compiled without it (`-fno-stack-protector`). Turn it on and see what happens.

1. In `~/lab/server-code`, replace `-fno-stack-protector` with `-fstack-protector-strong` in `FLAGS` in the `Makefile`.
2. Build `stack-L1`, then run it directly with a payload that overflows its buffer, such as your Level 1 `badfile`:

   ```
   $ cd ~/lab/server-code
   $ make stack-L1
   $ ./stack-L1 < ../attack-code/badfile
   ```

> **Questions:** What happens, and why?

> **Differs from SEED:** SEED asks you only to remove `-fno-stack-protector`, because GCC on SEED's Ubuntu VM turns StackGuard on by default (it uses `-fstack-protector-strong`). Debian's GCC, which this lab uses, does not, so here you replace the flag with `-fstack-protector-strong`.

### Task 7.b: Non-executable stack

A program's header says whether it needs an executable stack, and the kernel and the dynamic linker use this to decide whether its stack may run code. GCC makes the stack non-executable by default. `-z execstack` makes it executable, as it is in the servers' programs.

`call_shellcode` in `~/lab/shellcode` copies shellcode onto the stack and runs it: the shellcode in `codefile_64`, which `./shellcode_64.py` writes (Task 1).

1. Build it without `-z execstack`, either by changing its `Makefile` or with `gcc -o a64-noexec call_shellcode.c`.
2. Run it.

> **Questions:** What happens, and why?

A non-executable stack stops code on the stack from running, but it does not stop buffer-overflow attacks: they can run code that is already in memory instead, as SEED's Return-to-libc lab shows.
