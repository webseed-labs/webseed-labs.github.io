Here you make the server print data from its memory, on `10.9.0.5` again. The server prints it to its log, which an attacker could not see, so this is not a meaningful attack by itself. But every later task builds on the technique.

### Task 2.A: Stack data

Print data from the stack, and find out how many `%x` format specifiers it takes for the server to print the first four bytes of your input.

1. Start your input with some unique numbers (4 bytes), so that you can tell them at once when they are printed.
2. Follow them with `%x` specifiers, separated by a marker such as a dot (`.%x.%x…`) so the printed values do not run together, and send the input to the server.
3. Find your numbers in the log, and count the `%x` specifiers (the dots) it took to reach them.

Most of the later tasks need this number, so make sure you get it right.

> **Questions:** Where do the first values that `%x` prints come from, before it reaches your input? Compare your answer with [Where printf finds its arguments on arm64](#concepts-where-printf-finds-its-arguments-on-arm64).

### Task 2.B: Heap data

The server keeps a secret message, a string, in its memory, and its log shows the address of the string. Print the secret message. To do that, put the address of the secret message, in binary form, in your format string.

> **Note:** the secret message is `A secret message ` followed by a random word of eight hexadecimal digits (`0` to `9` and `a` to `f`), which differs in each lab.

#### Putting an address in your input

Most computers are little-endian. They store an address such as `0x0000AABBCCDDEEFF` (eight bytes on a 64-bit machine) with its least significant byte, `0xFF`, at the lowest address. The most significant byte, `0x00`, goes at the highest. So store the address in your buffer in this order: `0xFF`, `0xEE`, `0xDD`, `0xCC`, `0xBB`, `0xAA`, `0x00`, `0x00`. In Python:

```python
number  = 0x0000AABBCCDDEEFF
content[0:8]  =  (number).to_bytes(8,byteorder='little')
```

#### Challenges caused by 64-bit addresses

The 64-bit architecture brings a challenge: zeros in the address. It supports a 64-bit address space, but only the addresses from `0x00` through `0x0000FFFFFFFFFFFF` are allowed. So the highest two bytes of every 8-byte address are zero.

The attack puts addresses inside the format string. In a 32-bit program an address can go anywhere, because it has no zero in it. In a 64-bit program it cannot. When `printf()` parses the format string, it stops at the first zero: anything after it is not part of the format string.

This is not the problem of zeros in a buffer-overflow attack, where a zero ends a memory copy by `strcpy()`. This program does no memory copy, so your input can hold zeros, but where you put them is critical. There are many ways to solve this problem; finding one is up to you.

#### A useful technique: moving the argument pointer freely

Each `%x` in a format string moves the argument pointer, `va_list`, to the next optional argument. The format string's parameter field, in the form `k$`, moves the pointer straight to the `k`-th optional argument instead. The example below uses `"%3$.20x"` to print the 3rd optional argument (the number 3). Then it uses `"%6$n"` to write a value to the 6th optional argument (the variable `var`, whose value becomes `20`). Last, `%2$.10x` moves the pointer back to the 2nd optional argument (the number 2), and prints it. So the pointer can move freely back and forth, which can make a format string much simpler to build.

```c
#include <stdio.h>
int main()
{
    int var = 1000;
    printf("%3$.20x%6$n%2$.10x\n", 1, 2, 3, 4, 5, &var);
    printf("The value in var: %d\n",var);
    return 0;
}
----- Output ------
seed@ubuntu:$ a.out
000000000000000000030000000002
The value in var: 20
```

> **Questions:** How did you solve the problem of the zeros in the address, and why does your way work?

> **Differs from SEED:** SEED says only addresses up to `0x00007FFFFFFFFFFF` are allowed, which is the x86-64 limit. On arm64 Linux the limit here is `0x0000FFFFFFFFFFFF`, and this server's stack addresses start with `0000ffff`. The top two bytes are still zero, so the problem with zeros is the same. SEED also says the secret message is in the heap; here it is in the program's static data. The server's log shows its address.

> **Differs from SEED:** SEED's arm64 handout puts the notes on 64-bit addresses and the `k$` technique in Task 5, after the tasks that use a 32-bit server. All tasks here use the 64-bit server, so they are here, where you first need them. Endianness is explained with an 8-byte address.

> **Differs from SEED:** SEED's secret message is `A secret message`. Here it ends with a random word, so the Check can tell that your attack printed it.

> **Check:** the Check (Task 2.B) passes when the log of a server shows its secret message, with its random word. The word is in a file only root can read.
