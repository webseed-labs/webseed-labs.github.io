In this lab you exploit buffer-overflow vulnerabilities in four servers, each harder than the last, and then turn on the countermeasures that stop such attacks. The servers run SEED's vulnerable program, `stack`, compiled for 64-bit ARM (arm64).

Your files are in `~/lab`:

- `shellcode/`: SEED's arm64 shellcode (`shellcode_64.py`), and `call_shellcode.c` to test it
- `attack-code/exploit.py`: a skeleton for your exploit
- `server-code/`: the servers' source (`server.c`, `stack.c`) and their `Makefile`, for Task 7

The four servers run in the background, each on its own host (a network namespace, WebSeed's stand-in for a container), and listen on port 9090:

- `server-1` at `10.9.0.5`: Level 1
- `server-2` at `10.9.0.6`: Level 2
- `server-3` at `10.9.0.7`: Level 3
- `server-4` at `10.9.0.8`: Level 4

Your terminal is the attacker's machine, `10.9.0.1`. What a server prints goes to its log. Watch it in a second terminal:

```
$ tail -f /var/log/seed/bof-server-1.log
```

Address-space layout randomisation (ASLR) starts off, as the lab needs: `sysctl kernel.randomize_va_space` prints 0. SEED asks you to turn it off first; here it already is.

> **Differs from SEED:** the servers are network namespaces, not containers, and you read what they print in `/var/log/seed/bof-server-N.log` instead of a container window. `seedhosts` lists the hosts. As in SEED, each server shifts its stack addresses a little at random, so different students see different numbers. Yours stay the same across restarts of the lab, as they would while SEED's containers keep running.
