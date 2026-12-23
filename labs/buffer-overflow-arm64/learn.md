In this lab you exploit buffer-overflow vulnerabilities in four servers, each harder than the last, and get a root shell on each. Then you turn on countermeasures and see what each one does. The servers run SEED's vulnerable program, `stack`, compiled for 64-bit ARM (arm64).

### A program's memory

A running program's memory has four main regions: code (its instructions), data (global variables), the heap (memory from `malloc()`) and the stack, which holds a frame for each call that has not returned yet.

On Linux, the stack grows toward lower addresses: each call's frame sits below its caller's. A buffer fills the other way: a copy into it starts at its lowest address and writes upward, so bytes past its end land at higher addresses, toward the caller's frame.

### Function calls on arm64

Two registers run function calls:

- **x30**, the link register. The call instruction, `bl`, jumps to a function and puts the return address, the address of the next instruction, in x30. `ret` jumps to the address in x30.
- **x29**, the frame pointer, which marks the current function's frame.

A function that calls others must save x30 first, because its own `bl` replaces it. It saves x29 and x30 on the stack as a pair, the frame record, and loads them back before `ret`.

Without StackGuard (see Countermeasures), GCC, which built this lab's servers, puts the frame record at the bottom of the frame, below the local variables. A typical first instruction, `stp x29, x30, [sp, #-N]!`, makes room for an N-byte frame and stores the pair at its lowest address. Then `mov x29, sp` points x29 at the pair, so the saved x30 is at x29 + 8.

### How an overflow takes control

C does not check array bounds. `memcpy()` copies as many bytes as it is told, and `strcpy()` copies up to the first zero byte, whatever the buffer's size. A copy longer than the buffer overwrites whatever lies above it.

On x86, the return address sits above the local variables, where an overflow can reach it. On arm64 with GCC, the function's own frame record lies below its buffer, out of reach. But above the function's frame is its caller's, with the caller's frame record at the bottom, and an overflow that runs far enough overwrites it.

The vulnerable function still returns normally. When its caller returns, though, it loads the overwritten value into x30, and `ret` jumps there. Whoever chose that value chooses where the program runs next.

![Two stack frames, higher addresses at the top, each with its saved x30 and x29 at the bottom. An arrow from the vulnerable function's buffer points up into the caller's saved x29 and x30.](figures/arm64-stack.svg "The overflow cannot reach the function's own saved x30, but it can reach the caller's.")

### Shellcode

Shellcode is a short piece of machine code that starts a shell. It travels in the attacker's input, so the copy puts it in memory, and the same input overwrites a saved return address with its address. It runs with the program's privileges, so in a server running as root it starts a root shell.

When the copy stops at a zero byte, as `strcpy()` does, shellcode must contain none. It writes the zeros it needs, such as the one that ends a string, while it runs.

### Countermeasures

Three defences make this attack harder. This lab's servers are built without the last two, and ASLR starts off.

- **Address-space layout randomisation (ASLR)**: the kernel puts the stack, the heap and libraries at random addresses each time a program starts.
- **StackGuard**: the compiler puts a random value, the canary, between a function's buffers and the saved registers above them. The function checks it before returning, and stops the program if it has changed.
- **Non-executable stack**: the processor will not run code in the stack's memory. An overflow can still send a program to code already in memory, such as a library function.

### Key terms

- **Stack frame**: the stack memory of one function call: its local variables and saved registers.
- **Link register (x30)**: the register `bl` sets to the return address and `ret` jumps to.
- **Frame record**: the saved x29 and x30 that a function keeps on the stack.
- **Shellcode**: machine code an attacker injects to start a shell.
- **Canary**: a random value between buffers and saved registers, checked before a function returns.

### Check yourself

```question
In a function's frame, `int count` sits just above `char word[16]`. A copy writes 20 bytes into `word`. What happens to `count`?
---
It changes. The copy fills `word` upward and does not stop at its end, so the last 4 bytes land just above it, in `count`.
```

```question
On arm64, `area()` calls no other function, and `report()` calls `printf()`. Which must save x30 on the stack, and why?
---
`report()`. Its `bl` to `printf()` replaces x30, so it must save its own return address first and load it back before its `ret`. In `area()`, nothing changes x30.
```

```question
Why must a stack canary be random?
---
An overflow that reaches the saved registers overwrites the canary too. If the canary were fixed and known, an attacker could write it back unchanged, and the check would pass.
```

Chapter 4 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers buffer-overflow attacks in detail.
