Both servers run the vulnerable program. For this task, use the server on `10.9.0.5`. (Both servers are the same, so you can use either in the lab.)

Send a benign message to the server first:

```
$ echo hello | nc 10.9.0.5 9090
^C
```

In the server's log, `/var/log/seed/fmt-server-1.log`, you see something like this (your numbers will differ):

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

The server accepts up to 1500 bytes from you. Your main job in this lab is to construct different payloads to exploit the format-string vulnerability in the server, so you can achieve the goal of each task. If you save your payload in a file, you can send it to the server with:

```
$ cat <file> | nc 10.9.0.5 9090
```

Press Ctrl+C if it does not exit.

**Task.** Provide an input to the server, such that when the server program tries to print the user input in `myprintf()`, it crashes. You can tell whether `format` has crashed by looking at the server's log. If `myprintf()` returns, the log has `Returned properly` and a few smiley faces. If you don't see them, `format` has probably crashed. The server program itself does not crash: the crashed `format` runs in a child process the server started.

> **Note:** the last line of the log, `Child 223 ended: ...`, says how the child ended, and a crash shows as `killed by signal`. The name in square brackets, such as `[format]`, is the program the child was running when it ended.

> **Differs from SEED:** the last line of the log, `Child 223 ended: ...`, is WebSeed's. SEED's server does not print it.

Most of the format strings in this lab are long, so it is better to use a program to build them. In `~/lab/attack-code`, `build_string.py` is a sample for people who are not familiar with Python. It shows how to put various types of data into a string.

> **Differs from SEED:** SEED's `build_string.py` stores a 4-byte number, for the 32-bit server. The file here stores 8-byte values, for the 64-bit server.

> **Check:** the Check passes when one of the `format` processes of either server was killed by a crash signal (such as 11, a segmentation fault). It reads a record that the server keeps of how each process ended, not the log text.
