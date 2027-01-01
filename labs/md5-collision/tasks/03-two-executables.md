Now make two executable files with the same MD5 hash. Start from this C program. Make two versions of it whose `xyz` arrays hold different contents, but whose executables have the same MD5 hash.

```c
#include <stdio.h>

unsigned char xyz[200] = {
 /* The actual contents of this array are up to you */
};

int main()
{
  int i;
  for (i=0; i<200; i++){
    printf("%x", xyz[i]);
  }
  printf("\n");
}
```

You could work at the source level, making two versions of the program whose compiled executables have the same hash. It may be easier to work on the binary: put some values in `xyz`, compile the program, then change the array's contents in the binary with a hex editor.

To find the array in the binary, fill it with a fixed value. For example, fill it with `0x41`, the ASCII code for `A`, and look for 200 `A`s:

```c
unsigned char xyz[200] = {
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  ... (omitted) ...
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
}
```

This prints the 200 values, for you to copy into the program:

```
$ python3 -c 'print(("0x41, " * 10 + "\n") * 20)'
```

Save the program as `prog.c` in `~/lab`, and compile it with `gcc prog.c`. `gcc` calls the executable `a.out`; run it with `./a.out`.

### Guidelines

1. Pick two locations inside the array. They split the executable into three parts: a prefix, a 128-byte region and a suffix. The prefix's length must be a multiple of 64 bytes.

2. Run `md5collgen` on the prefix, to make two outputs with the same hash. This can take up to three minutes, and it may print nothing for most of them. Call the 128 bytes that follow the prefix in each output `P` and `Q`. Then:

   ```
   MD5 (prefix ‖ P) = MD5 (prefix ‖ Q)
   ```

   By the property from Task 2, appending the same suffix to both keeps the hashes equal, for any suffix:

   ```
   MD5 (prefix ‖ P ‖ suffix) = MD5 (prefix ‖ Q ‖ suffix)
   ```

3. Replace the 128 bytes of the array between your two locations with `P` in one file and `Q` in the other. The two programs have the same hash, and each prints its own array. A file that you put together from pieces is not executable yet: `chmod +x FILE` makes it so.

### Tools

Use `hexedit` or `xxd` to look at the executable and find the array: `xxd a.out | grep AAAA` prints only the lines that show your `A`s. `head` and `tail` split a binary file at any place, and `cat` joins the pieces. The numbers here are examples; work out your own:

```
head -c 3200 a.out > prefix
tail -c 100 a.out > suffix
tail -c +3300 a.out > suffix
```

The first command saves the first 3200 bytes of `a.out` in `prefix`. The second saves the last 100 bytes in `suffix`. The third saves the data from the 3300th byte to the end of the file in `suffix`. For bytes in the middle, join the two: `tail -c +3300 a.out | head -c 50 > middle` saves the 50 bytes from the 3300th on.

> **Note:** `xxd` and `hexedit` show offsets in hexadecimal and count from 0. `head` and `tail` take decimal numbers, and `tail -c +N` counts from 1, so the 3300th byte is the one at offset 3299. The shell converts for you: `echo $((0xce3))` prints 3299.

> **Differs from SEED:** SEED uses the bless hex editor, whose "Select Range" menu item picks a block of bytes. Here you use `hexedit` or `xxd`. The Check is an extra.

> **Check:** the Check passes when two different executable (ELF) files somewhere in `~/lab` (up to three folders deep) have the same MD5 hash, and running them, as you, with no input prints different output. The Check runs each program from a temporary copy, for at most 5 seconds; a program still running after that does not count.
