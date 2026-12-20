The learning objective of this lab is for you to gain first-hand experience of a race-condition vulnerability. A race condition occurs when multiple processes access and manipulate the same data concurrently, and the outcome depends on the particular order in which the accesses take place. If a privileged program has a race-condition vulnerability, an attacker can run a parallel process to "race" against it, with the intention of changing its behaviour.

In this lab you are given a program with a race-condition vulnerability. Your task is to develop a scheme to exploit it and gain root privilege. You are then guided through several protection schemes that counter race-condition attacks, and you evaluate whether they work and explain why. The lab covers these topics:

- Race condition vulnerability
- Sticky symlink protection
- Principle of least privilege

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's vulnerable program `vulp.c` and the script `target_process.sh`. `gcc` and `make` are installed, and `sudo` works for `seed` as in SEED's VM. There is no Internet access. You work as `seed` in Bash.

**Environment setup.** SEED's Environment Setup turns off two protections: `fs.protected_symlinks` and `fs.protected_regular`. WebSeed has already done that, every time the lab starts. You do not need to run the two `sysctl` commands of the Environment Setup. In Task 3.B you turn `fs.protected_symlinks` back on.

> **Differs from SEED:** SEED's labs run on a virtual machine (Ubuntu 20.04) with a mouse and keyboard. This one runs in your browser, on Debian 13. The program, the script and the tasks are SEED's. Four things differ. First, `/tmp` does not honour the Set-UID bit here, so compile `vulp` and make it Set-UID in `~/lab`, not in `/tmp`. The program still reads and writes `/tmp/XYZ`, as SEED's does. Second, a copy of the original `/etc/passwd` is kept at `/var/lib/seed/passwd.orig`, which is the copy SEED's warning in Task 1 asks you to make. Third, Check 02 is WebSeed's addition: it tests the outcome of Task 2. SEED has no Check buttons. Fourth, SEED's text lists Ubuntu 12.04 and 16.04 commands too. Only the Ubuntu 20.04 commands apply here.
