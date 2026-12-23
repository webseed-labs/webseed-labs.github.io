### Files

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's vulnerable program `vulp.c` and the script `target_process.sh`. `gcc` and `make` are installed, and `sudo` works for `seed` as in SEED's VM. There is no Internet access. You work as `seed` in Bash.

Compile `vulp` and make it Set-UID in `~/lab`, not in `/tmp`: `/tmp` does not honour the Set-UID bit on this machine. The program still reads and writes `/tmp/XYZ`, as SEED's does.

### The password file

A copy of the original `/etc/passwd` is kept at `/var/lib/seed/passwd.orig`. It is the copy SEED's warning in Task 1 asks you to make. To restore `/etc/passwd` from it:

```
$ sudo cp /var/lib/seed/passwd.orig /etc/passwd
```

### Environment setup

SEED's Environment Setup turns off two protections: `fs.protected_symlinks` and `fs.protected_regular`. WebSeed has already done that, every time the lab starts. You do not need to run the two `sysctl` commands of the Environment Setup. In Task 3.B you turn `fs.protected_symlinks` back on; restarting the lab turns it off again.

### The Check

Task 2 has a Check button. The Check reads `/etc/passwd` and the copy of the original, and changes nothing. The Check box at the end of Task 2 says what it looks for.

> **Differs from SEED:** SEED's labs run on a virtual machine (Ubuntu 20.04) with a mouse and keyboard. This one runs in your browser, on Debian 13. The program, the script and the tasks are SEED's. Here `/tmp` does not honour the Set-UID bit, so you build `vulp` in `~/lab`. SEED asks you to copy the password file yourself; WebSeed has made the copy. SEED has you turn off the two protections; here they are already off. SEED's text also lists commands for Ubuntu 12.04 and 16.04; only the Ubuntu 20.04 commands are shown here. The Check button is an extra: SEED has none.
