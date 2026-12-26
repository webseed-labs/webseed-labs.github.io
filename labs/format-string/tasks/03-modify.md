Now you write to the server's memory: you change the `target` variable defined in the server program, on `10.9.0.5` again. The original value of `target` is `0x1122334455667788`. Suppose it holds an important value, one that affects the program's control flow: a remote attacker who can change it can change how the program behaves. The log shows the value of `target` before and after the `printf()` call. There are three sub-tasks.

> **Note:** `target` is an 8-byte variable. In 3.B and 3.C, the whole 8-byte value must be the value asked for, with the upper bytes zero: `0x0000000000005000` and `0x00000000AABBCCDD`.

> **Differs from SEED:** SEED's 32-bit server has a 4-byte `target`, `0x11223344`. Here it is 8 bytes.

### Task 3.A: Change the value to a different value

Change `target` to any other value. Any value counts, as long as it is different. The log shows the address of `target`.

### Task 3.B: Change the value to `0x5000`

Change `target` to exactly `0x5000`. Only that value counts.

### Task 3.C: Change the value to `0xAABBCCDD`

Change `target` to `0xAABBCCDD`. This value is a large number. In a format-string attack, the value written is the total number of characters that `printf()` has printed, and printing this many may take hours. You need a faster way. The basic idea is to use `%hn` or `%hhn` instead of `%n`, so that you change two bytes (or one byte) of memory instead of four. Printing 2^16 characters does not take long. The SEED book has more details.

> **Check:** the Check (Task 3.C) passes when a `format` program has `target` at `0x00000000aabbccdd` after `printf()`. It reads a record that only root can read, so text you send to a server cannot fake it.
