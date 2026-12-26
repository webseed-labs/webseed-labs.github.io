### Files

Your files are in `~/lab`:

- `server-code/`: the servers' source (`format.c`, `server.c`) and their `Makefile`, for Task 6
- `attack-code/`: `build_string.py`, an example of how to build a payload, and `exploit.py`, a skeleton with SEED's arm64 shellcode

### The servers

Two servers run in the background, each on its own host (a network namespace, WebSeed's stand-in for a container), and listen on port 9090. Both run the 64-bit `format`:

- `server-1` at `10.9.0.5`
- `server-2` at `10.9.0.6`

Your terminal is the attacker's machine, `10.9.0.1`. `seedhosts` lists the hosts and their addresses. Because the servers have their own hosts, your own listener on port 9090 (Task 4) does not clash with them.

Each server shifts its stack addresses a little at random, so the numbers you see differ from the examples in the tasks and from other students' numbers. Yours stay the same when you restart the lab.

### Server logs

What a server prints goes to its log, `/var/log/seed/fmt-server-N.log` for server N. Watch it in a second terminal:

```
$ tail -f /var/log/seed/fmt-server-1.log
```

The server adds a line saying how each `format` process ended, such as `Child 223 ended: killed by signal 11 (Segmentation fault) [format]`. The name in square brackets is the program the child was running. A format string that prints thousands of characters makes a very long line in the log.

### Address randomisation

Address-space layout randomisation (ASLR) is off when the lab starts, as the lab needs: `sysctl kernel.randomize_va_space` prints 0.

### The Checks

Every task has a Check button. The Checks read the servers' logs, the programs running under each server, and files that only root can read:

- the server's record of how each `format` process ended and which program it was running
- `format`'s record of the value of `target` after `printf()`
- the random word that ends the secret message (Task 2)

Text you send to a server cannot fake these files. Task 6's Check sends each server a harmless input; the others change nothing. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** this lab has only the 64-bit server. SEED's arm64 handout says the same: Apple Silicon machines have no 32-bit programs, so every task uses the 64-bit server, and Task 5 is the same as Task 4. The 32-bit narrative, the 4-byte examples and the stack-layout questions are rewritten for arm64, and the notes on 64-bit addresses are in Task 2.
>
> The servers are network namespaces, not containers, and they print to log files instead of a container window, so WebSeed's `format.c` and `server.c` print each line as it is written (`setvbuf`). The line saying how each child ended is WebSeed's, and so are the records the Checks read. SEED's servers pick new random addresses when their containers restart; here they keep them across restarts of the lab. SEED asks you to turn ASLR off before you start; here it is already off.
>
> The `Makefile` adds `-Wformat -Wformat-security`, and its `make install` installs your new programs into the servers' folders and restarts both servers (SEED copies them into `fmt-containers`). The Check buttons are an extra: SEED has none.
