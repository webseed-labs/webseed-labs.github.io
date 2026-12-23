The objective of this task is to modify the value of the `target` variable that is defined in the server program (we continue to use `10.9.0.5`). The original value of `target` is `0x1122334455667788`. Assume that this variable holds an important value, which can affect the control flow of the program. If remote attackers can change its value, they can change the behaviour of this program. There are three sub-tasks. The log shows the value of `target` before and after the `printf()` call.

> **Note:** `target` is an 8-byte variable. In 3.B and 3.C, the whole 8-byte value must be the value asked for, with the upper bytes zero: `0x0000000000005000` and `0x00000000AABBCCDD`.

> **Differs from SEED:** SEED's 32-bit server has a 4-byte `target`, `0x11223344`. Here it is 8 bytes.

### Task 3.A: Change the value to a different value

In this sub-task, we need to change the content of the `target` variable to something else. Your task is considered a success if you can change it to a different value, regardless of what value it may be. The address of the `target` variable can be found in the server's log.

### Task 3.B: Change the value to `0x5000`

In this sub-task, we need to change the content of the `target` variable to a specific value, `0x5000`. Your task is considered a success only if the variable's value becomes `0x5000`.

### Task 3.C: Change the value to `0xAABBCCDD`

This sub-task is similar to the previous one, except that the target value is now a large number. In a format-string attack, this value is the total number of characters that are printed out by the `printf()` function; printing out this large number of characters may take hours. You need to use a faster approach. The basic idea is to use `%hn` or `%hhn`, instead of `%n`, so we can modify a two-byte (or one-byte) memory space, instead of four bytes. Printing out 2^16 characters does not take much time. More details can be found in the SEED book.

> **Check:** the Check (Task 3.C) passes when a `format` program has `target` at `0x00000000aabbccdd` after `printf()`. It reads a record that only root can read, so text you send to a server cannot fake it.
