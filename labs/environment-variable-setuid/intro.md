### Files

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's programs `myprintenv.c` (Task 2), `myenv.c` (Task 3), `catall.c` (Task 8) and `cap_leak.c` (Task 9). `gcc` and `make` are installed. There is no Internet access.

Build your programs and make them Set-UID in `~/lab`, not in `/tmp`. `/tmp` does not honour the Set-UID bit on this machine, so a program there runs with your own privileges even when its bit is set.

### Accounts

You work as `seed` in Bash. `sudo` works for `seed` as in SEED's VM. You need it for the steps that make a program root-owned and Set-UID, and for linking `/bin/sh` in Task 6.

Task 7 uses a second ordinary account, `user1`, with the password `dees`. Switch to it with `su user1`.

### The shell

`/bin/sh` is `dash` when the lab starts, as on Ubuntu. Task 6 links it to `zsh`, and it stays linked to `zsh` until you link it back, as it does on SEED's VM.

### The Check

Task 6 has a Check button. Check 06 tests Task 6 by running the root-owned Set-UID programs in `~/lab` as `seed`. The Check box at the end of Task 6 says what it looks for.

> **Differs from SEED:** SEED's labs run on a virtual machine (Ubuntu 20.04) with a mouse and keyboard. This one runs in your browser, on Debian 13. The commands and the programs are SEED's. Unlike SEED's VM, this machine's `/tmp` does not honour the Set-UID bit. The Check button is WebSeed's addition: SEED has none.
