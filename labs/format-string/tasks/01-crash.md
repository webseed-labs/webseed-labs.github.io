A format-string attack starts with input that `printf()` takes as its format string. In this task you find out whether the server's `format` program does that, by sending it input that makes it crash. ([When input becomes the format string](#concepts-when-input-becomes-the-format-string))

Both servers run the vulnerable program, and they are the same, so you can use either in the lab. For this task, use the one at `10.9.0.5`.

1. Watch the server's log, `/var/log/seed/fmt-server-1.log`: in the `seed@VM (2)` tab, run `tail -f /var/log/seed/fmt-server-1.log`.
2. In the `seed@VM` tab, send the server a benign message first. Press Ctrl+C if `nc` does not exit.

   ```
   $ echo hello | nc 10.9.0.5 9090
   ^C
   ```

   The log shows something like this (your numbers will differ):

   ```
   Got a connection from 10.9.0.1
   Starting format
   The input buffer's address:    0x0000fffffffff430
   The secret message's address:  0x000000000045a388
   The target variable's address: 0x00000000004a0040
   Waiting for user input ......
   Received 6 bytes.
   Frame Pointer (inside myprintf):      0x0000fffffffff350
   The target variable's value (before): 0x1122334455667788
   hello
   The target variable's value (after):  0x1122334455667788
   (^_^)(^_^)  Returned properly (^_^)(^_^)
   Child 223 ended: exited with status 1
   ```

3. Send the server an input that makes `format` crash when `myprintf()` prints it. The server accepts up to 1500 bytes. To send a payload you saved in a file:

   ```
   $ cat <file> | nc 10.9.0.5 9090
   ```

4. Look at the log to see whether `format` crashed. If `myprintf()` returns, the log has `Returned properly` and a few smiley faces. If you don't see them, `format` has probably crashed. The server program itself does not crash: `format` runs in a child process that the server started.

> **Note:** the last line of the log, `Child 223 ended: ...`, says how the child ended, and a crash shows as `killed by signal`. The name in square brackets, such as `[format]`, is the program the child was running when it ended.

> **Differs from SEED:** the last line of the log, `Child 223 ended: ...`, is WebSeed's. SEED's server does not print it.

> **Questions:** Why does your input make `format` crash, when `hello` does not?

In the rest of the lab your main job is to build payloads that exploit the vulnerability. Most of the format strings are long, so build them with a program. `build_string.py`, in `~/lab/attack-code`, is a sample for people who are not familiar with Python. It shows how to put various types of data into a string, and saves the result in `badfile`.

> **Differs from SEED:** SEED's `build_string.py` stores a 4-byte number, for the 32-bit server. The file here stores 8-byte values, for the 64-bit server.

> **Check:** the Check passes when one of the `format` processes of either server was killed by a crash signal (such as 11, a segmentation fault). It reads a record that the server keeps of how each process ended, not the log text.
