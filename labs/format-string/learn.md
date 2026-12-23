In this lab you exploit a format-string vulnerability in a server program, `format`. You crash it, read its memory, change its memory, and then make it run code you injected, ending with a root shell on the server. At the end you fix the vulnerability. The servers run `format` compiled for 64-bit ARM (arm64).

### Variadic functions

Some C functions, such as `printf()`, take any number of arguments: they are variadic. Their declaration ends with `...`:

```c
int printf(const char *format, ...);
```

The caller passes the arguments, but not how many there are or their types. The function fetches them one at a time with `va_arg` from `<stdarg.h>`, which moves an argument pointer (a `va_list`) along them.

So the function must know how many arguments to fetch, and their types. `printf()` learns both from its format string. At run time, nothing checks that the format and the arguments agree. If the format asks for more values than the caller passed, `printf()` fetches them anyway, from wherever the next argument would have been.

### Conversion specifiers

A format string is ordinary text with conversion specifiers, each starting with `%`. `printf()` copies the text, and replaces each specifier with the next argument, formatted:

- `%d` reads an `int` and prints it in decimal. `%x` reads an `unsigned int` and prints it in hexadecimal.
- `%s` reads a pointer, and prints the bytes at that address, up to a zero byte.
- `%n` prints nothing. It reads a pointer, and writes there the number of characters printed so far, as an `int`. `%hn` writes two bytes, and `%hhn` one.

A width or precision pads the output: `%8x` prints at least 8 characters, and `%.8x` at least 8 digits. Padding raises the count that `%n` writes.

### Where printf finds its arguments on arm64

On 64-bit ARM Linux, a function's first eight integer and pointer arguments arrive in registers x0 to x7, and any more on the stack. For `printf()`, x0 holds the format string's address, and x1 to x7 the next seven arguments, whether or not the caller set them.

`printf()` cannot know which registers hold real arguments, so on entry it copies x1 to x7 to the top of its stack frame. Its argument pointer reads those copies first, then moves up the stack into the caller's frame, where any further arguments would be.

Each argument takes an 8-byte slot: `%x` prints the low four bytes of one, and `%lx` all eight.

With too few arguments, `printf()` prints whatever the registers held, then whatever lies in the frames above: saved registers, local variables, buffers.

![A stack, higher addresses at the top: printf's copies of x1 to x7 at the top of its frame, below the caller's frame, and an arrow from saved x1 up into the caller's frame.](figures/printf-arguments.svg "printf() reads its copies of x1 to x7 first, then whatever lies above them.")

### When input becomes the format string

A program has a format-string vulnerability when it passes a user's text to `printf()`, or a relative such as `fprintf()` or `syslog()`, as the format string. Each `%` in the text starts a conversion specifier, and `printf()` fetches an argument for it, though the caller passed none. So `%x` prints values from the stack, and `%s` and `%n` use values as addresses, to read memory or to write it.

The danger grows when the input is itself kept on the stack, where the argument pointer can reach it.

### Countermeasures

- **A constant format**: the format string should be text the programmer wrote, never text from a user.
- **Compiler checks**: GCC has options that check calls to `printf()` and its relatives.
- **Fortified printing**: in a program built with optimisation and `_FORTIFY_SOURCE=2`, glibc stops the program when a format string in writable memory holds `%n`.
- **ASLR and non-executable stacks**: addresses are hard to guess, and code on the stack cannot run. This lab's servers have ASLR off and an executable stack.

### Key terms

- **Format string**: the first argument of `printf()`, whose conversion specifiers say how to print the others.
- **Conversion specifier**: a `%` directive in a format string, such as `%d` or `%n`, which uses the next argument.
- **Variadic function**: a function that takes a variable number of arguments.
- **Argument pointer**: the `va_list` that steps through a variadic function's arguments.
- **Register save area**: where a variadic function copies its argument registers, to read them in turn.
- **Format-string vulnerability**: a flaw that lets a user supply all or part of a format string.

### Check yourself

```question
A program calls `printf("%d %d %d\n", a, b);` on arm64 Linux. What does the third `%d` print?
---
Whatever register x3 held when `printf()` was called. `printf()` cannot tell that the argument is missing, so it reads its saved copy of x3, a leftover value.
```

```question
On a 64-bit machine, the next argument slot holds `0xa1b2c3d4e5f60718`. What do `%x` and `%lx` print?
---
`%x` reads an `unsigned int`, the low four bytes of the slot: `e5f60718`. `%lx` reads an `unsigned long`, all eight bytes: `a1b2c3d4e5f60718`.
```

```question
What does `n` hold after `int n; printf("id=%d%n\n", 42, &n);`?
---
5: the number of characters printed before `%n`, `id=42`. The newline comes after it, so it does not count.
```

```question
A web server logs each request's path with `fprintf(log, path)`. Attackers cannot read the log. Is the server safe?
---
No. The path is the format string, so an attacker controls what `fprintf()` does, not only what it prints. `%n` writes to memory whether or not anyone sees the output.
```

Chapter 6 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers format-string attacks in detail.
