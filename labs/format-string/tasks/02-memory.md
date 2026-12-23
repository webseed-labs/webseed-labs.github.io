The objective of this task is to get the server to print out some data from its memory (we continue to use `10.9.0.5`). The data is printed on the server side, so the attacker cannot see it, except in the log. Therefore, this is not a meaningful attack, but the technique used in this task is essential for the subsequent tasks.

### Task 2.A: Stack data

The goal is to print out data on the stack. How many `%x` format specifiers do you need so you can get the server program to print out the first four bytes of your input? You can put some unique numbers (4 bytes) there, so when they are printed out, you can immediately tell. This number will be essential for most of the subsequent tasks, so make sure you get it right.

### Task 2.B: Heap data

There is a secret message (a string) stored in the heap area, and you can find the address of this string from the server's log. Your job is to print out this secret message. To achieve this goal, you need to place the address (in binary form) of the secret message in the format string.

> **Note:** the secret message is `A secret message ` followed by a random word of eight hexadecimal digits (`0` to `9` and `a` to `f`), which differs in each lab.

Most computers are little-endian machines, so to store an address `0x0000AABBCCDDEEFF` (eight bytes on a 64-bit machine) in memory, the least significant byte `0xFF` is stored at the lowest address, and the most significant byte `0x00` at the highest. Therefore, when we store the address in a buffer, we need to save it in this order: `0xFF`, `0xEE`, `0xDD`, `0xCC`, `0xBB`, `0xAA`, `0x00`, `0x00`. In Python, you can do the following:

```python
number  = 0x0000AABBCCDDEEFF
content[0:8]  =  (number).to_bytes(8,byteorder='little')
```

**Challenges caused by 64-bit addresses.** A challenge caused by the 64-bit architecture is the zeros in the address. Although the architecture supports a 64-bit address space, only the addresses from `0x00` through `0x00007FFFFFFFFFFF` are allowed. That means for every address (8 bytes), the highest two bytes are always zeros. This causes a problem.

In the attack, we need to place addresses inside the format string. For 32-bit programs, we can put the addresses anywhere, because there are no zeros inside the address. We can no longer do this for 64-bit programs. If you put an address in the middle of your format string, when `printf()` parses the format string, it will stop the parsing when it sees a zero. Basically, anything after the first zero in a format string will not be considered as part of the format string.

The problem caused by zeros is different from that in the buffer overflow attack, in which zeros terminate the memory copy if `strcpy()` is used. Here, we do not have a memory copy in the program, so we can have zeros in our input, but where to put them is critical. There are many ways to solve this problem, and we leave this to you. In the lab report, explain how you solved this problem.

**A useful technique: moving the argument pointer freely.** In a format string, we can use `%x` to move the argument pointer `va_list` to the next optional argument. We can also directly move the pointer to the `k`-th optional argument. This is done using the format string's parameter field (in the form of `k$`). The following code example uses `"%3$.20x"` to print out the value of the 3rd optional argument (number 3), and then uses `"%6$n"` to write a value to the 6th optional argument (the variable `var`, its value will become `20`). Finally, using `%2$.10x`, it moves the pointer back to the 2nd optional argument (number 2), and prints it out. You can see that, using this method, we can move the pointer freely back and forth. This technique can be quite useful to simplify the construction of the format string.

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

> **Differs from SEED:** SEED says only addresses up to `0x00007FFFFFFFFFFF` are allowed, which is the x86-64 limit. On arm64 Linux the limit here is `0x0000FFFFFFFFFFFF`, and this server's stack addresses start with `0000ffff`. The top two bytes are still zero, so the problem with zeros is the same. SEED also says the secret message is in the heap; here it is in the program's static data. The server's log shows its address.

> **Differs from SEED:** SEED's arm64 handout puts the notes on 64-bit addresses and the `k$` technique in Task 5, after the tasks that use a 32-bit server. All tasks here use the 64-bit server, so they are here, where you first need them. Endianness is explained with an 8-byte address.

> **Differs from SEED:** SEED's secret message is `A secret message`. Here it ends with a random word, so the Check can tell that your attack printed it.

> **Check:** the Check (Task 2.B) passes when the log of a server shows its secret message, with its random word. The word is in a file only root can read.
