In this lab you exploit a format-string vulnerability in a server program, `format`: you crash it, read its memory, change its memory, and then make it run code you injected, ending with a root shell on the server. At the end you fix the vulnerability.

Your files are in `~/lab`:

- `server-code/`: the servers' source (`format.c`, `server.c`) and their `Makefile`, for Task 6
- `attack-code/`: `build_string.py`, an example of how to build a payload, and `exploit.py`, a skeleton with SEED's arm64 shellcode

Two servers run in the background, each on its own host (a network namespace, WebSeed's stand-in for a container), and listen on port 9090. Both run the 64-bit `format`:

- `server-1` at `10.9.0.5`
- `server-2` at `10.9.0.6`

Your terminal is the attacker's machine, `10.9.0.1`. What a server prints goes to its log. Watch it in a second terminal:

```
$ tail -f /var/log/seed/fmt-server-1.log
```

Address-space layout randomisation (ASLR) starts off, as the lab needs: `sysctl kernel.randomize_va_space` prints 0. SEED asks you to turn it off first; here it already is.

> **Differs from SEED:** this lab has only the 64-bit server. SEED's arm64 handout says the same: Apple Silicon machines have no 32-bit programs, so every task uses the 64-bit server, and Task 5 is the same as Task 4. The 32-bit narrative, the 4-byte examples and the stack-layout questions are rewritten for arm64, and the notes on 64-bit addresses are in Task 2.
>
> The servers are network namespaces, not containers, and you read what they print in `/var/log/seed/fmt-server-N.log` instead of a container window. `seedhosts` lists the hosts. Because the servers have their own hosts, your own listener on port 9090 (Task 4) does not clash with them.
>
> The servers print to a file, not a terminal, so WebSeed's `format.c` and `server.c` print each line as it is written (`setvbuf`), and the server adds a line saying how each `format` process ended, such as `Child 223 ended: killed by signal 11 (Segmentation fault) [format]` (the name in square brackets is the program the child was running). The server also keeps this record, and `format` the value of `target` after `printf()`, in files only root can read. The Checks use them, so text you send to a server cannot fake it. As in SEED, each server shifts its stack addresses a little at random, so different students see different numbers. Yours stay the same across restarts of the lab. A format string that prints thousands of characters makes a very long line in the log.
>
> The `Makefile` adds `-Wformat -Wformat-security`, and its `make install` installs your new programs into the servers' folders and restarts both servers (SEED copies them into `fmt-containers`).
