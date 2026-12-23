In this task you make two executable files with the same MD5 hash. Here is the C program you are given. Your job is to make two versions of it. The contents of their `xyz` arrays must be different, but the MD5 hashes of the two executables must be the same.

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

You can work at the source level: make two versions of the program whose compiled executables have the same hash. It may be easier to work on the binary directly. Put some values in the `xyz` array, compile the program, then use a hex editor to change the array's contents in the binary file.

Finding the array in the binary is not easy. If you fill the array with a fixed value, though, you can find it. For example, fill it with `0x41`, the ASCII code for the letter `A`, and look for 200 `A`s in the binary:

```c
unsigned char xyz[200] = {
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
  ... (omitted) ...
  0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
}
```

### Guidelines

Pick two locations inside the array. They split the executable into three parts: a prefix, a 128-byte region and a suffix. The length of the prefix must be a multiple of 64 bytes.

Run `md5collgen` on the prefix to make two outputs with the same hash. Call the 128 bytes that follow the prefix in each output `P` and `Q`. Then:

```
MD5 (prefix ‖ P) = MD5 (prefix ‖ Q)
```

By the property from Task 2, appending the same suffix to both keeps the hashes equal, for any suffix:

```
MD5 (prefix ‖ P ‖ suffix) = MD5 (prefix ‖ Q ‖ suffix)
```

So replace the 128 bytes of the array between your two locations with `P` in one file and `Q` in the other. You get two programs with the same hash. They behave differently, because each prints its own array.

### Tools

Use `hexedit` or `xxd` to look at the executable and find the array. To split a binary file at a given place, use `head` and `tail`. Here are three examples:

```
$ head -c 3200 a.out > prefix
$ tail -c 100 a.out > suffix
$ tail -c +3300 a.out > suffix
```

The first command saves the first 3200 bytes of `a.out` in `prefix`. The second saves the last 100 bytes in `suffix`. The third saves the data from the 3300th byte to the end of the file in `suffix`. With these you can cut a binary file anywhere. Join pieces with `cat`.

> **Note:** For a range of bytes, `xxd -s OFFSET -l LENGTH` or `dd` are handy.

> **Differs from SEED:** SEED uses the bless hex editor, whose "Select Range" menu item picks a block of bytes. Here you use `hexedit` or `xxd`. The Check is an extra.

> **Check:** the Check passes when two different executable (ELF) files somewhere in `~/lab` (up to three folders deep) have the same MD5 hash, and running them, as you, with no input prints different output. The Check runs each program from a temporary copy, for at most 5 seconds; a program still running after that does not count.
