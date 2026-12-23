### Files

Your files are in `~/lab`:

- `shellcode/`: SEED's arm64 shellcode (`shellcode_64.py`), and `call_shellcode.c` to test it
- `attack-code/exploit.py`: a skeleton for your exploit
- `server-code/`: the servers' source (`server.c`, `stack.c`) and their `Makefile`, for Task 7

### The servers

The four servers run in the background, each on its own host (a network namespace, WebSeed's stand-in for a container), and listen on port 9090:

- `server-1` at `10.9.0.5`: Level 1
- `server-2` at `10.9.0.6`: Level 2
- `server-3` at `10.9.0.7`: Level 3
- `server-4` at `10.9.0.8`: Level 4

Your terminal is the attacker's machine, `10.9.0.1`. `seedhosts` lists the hosts and their addresses.

Each server shifts its stack addresses a little at random, so the numbers you see differ from the examples in the tasks and from other students' numbers. Yours stay the same when you restart the lab.

### Server logs

What a server prints goes to its log, `/var/log/seed/bof-server-N.log` for server N. Watch it in a second terminal:

```
$ tail -f /var/log/seed/bof-server-1.log
```

### Address randomisation

Address-space layout randomisation (ASLR) is off when the lab starts, as the lab needs: `sysctl kernel.randomize_va_space` prints 0. You turn it on in Task 6. Restarting the lab turns it off again.

### The Checks

Tasks 2 to 5 have a Check button. Each Check looks at its server's log and at the programs the server is running, and changes nothing. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED has you compile the servers (`make` and `make install`) and run each in a Docker container, whose window shows what it prints. Here the servers are network namespaces on this machine, built and running when the lab starts, and they print to log files. SEED asks you to turn ASLR off before you start; here it is already off. SEED's servers pick new random addresses when their containers restart; here they keep them across restarts of the lab. The Check buttons are an extra: SEED has none.
