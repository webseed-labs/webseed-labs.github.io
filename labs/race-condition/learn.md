In this lab you exploit a race condition in a privileged program to gain root privilege. A race condition occurs when several processes access and change the same data at the same time, and the outcome depends on the order in which they do it. If a privileged program has a race condition, an attacker can run a process in parallel that "races" against it, to change what it does.

After the attack, you try two protection schemes, and explain whether they work and why.

### Check, then use

A common race is a check followed by a use. A program checks a condition, then acts as if it still holds. Between the two is a window, however short, in which another process can change things. This is a time-of-check to time-of-use (TOCTOU) race.

Picture a cash machine that checks your balance, then pays out and subtracts. Two withdrawals of your last $100 at the same moment can both pass the check.

With files, the danger is a check and a use that both name the file by its path. The kernel looks the path up afresh in each system call, so the two calls can reach different files.

### Set-UID programs and user IDs

Every process has a real user ID (UID), the user who started it, and an effective UID, which the kernel uses to decide what the process may do. When anyone runs a Set-UID program, its effective UID becomes the UID of the program file's owner. A root-owned Set-UID program such as `passwd` runs with root's privileges, while its real UID still says who started it.

When a process opens a file, the kernel checks permissions against the effective UID, and permission bits do not stop root (UID 0). A Set-UID program that acts for a user must limit itself to what that user may do. `access()` checks a path against the real UID instead. Its manual page warns that checking with `access()` before opening a file creates a security hole.

### Symbolic links and /tmp

A symbolic link (symlink) is a small file that holds a path. Most system calls follow it: if `notes` links to `/srv/notes.txt`, opening `notes` opens that file. A link can point anywhere, even at a file you cannot open. The target's own permissions still decide who may open it.

`/tmp` is world-writable, so any user can create a name there. Its sticky bit means only a file's owner, the directory's owner or root can delete or rename it. Whoever creates a name in `/tmp` first decides what it is: a file, or a link to somewhere else.

![A timeline. A Set-UID program checks a name that points to the user's file. Before the program uses it, the attacker points the name at a protected file, which the use then reaches.](figures/check-use-race.svg "The check and the use look up the same name, but can reach different files.")

### Winning a narrow window

The window between a check and a use may last only microseconds, and the attacker cannot see it coming. On several processor cores, two processes really run at once; on one core, the scheduler can switch between them after any instruction.

One try rarely wins, but tries are cheap and independent. If one try wins with probability p, n tries all fail with probability (1 − p)ⁿ. With p = 1/1000, 5000 tries all fail less than 1% of the time. A race attack needs to win only once.

### Countermeasures

- **Least privilege**: a program holds only the privileges it needs, only while it needs them. A Set-UID program can lower its effective UID with `seteuid()` and raise it again later, because its saved UID keeps the owner's.
- **Atomic operations**: a step that checks and acts at once leaves no window. For example, `open()` with `O_CREAT` and `O_EXCL` creates a new file, and fails if the name already exists, even as a symlink.
- **Kernel protections**: Linux has options that restrict how links and files in shared directories such as `/tmp` may be used. This lab turns two of them off; Task 3.B turns one back on.

### Key terms

- **Race condition**: a flaw where the outcome depends on the timing of processes that share data.
- **TOCTOU**: time of check to time of use, a race between checking a condition and acting on it.
- **Real and effective UID**: the user who started a process, and the user whose privileges it has.
- **Set-UID program**: a program whose effective UID is its file owner's, whoever starts it.
- **Symbolic link**: a file that holds a path, which most system calls follow.
- **Atomic operation**: one that happens all at once, so no other process can act in the middle.

### Check yourself

```question
A script running as root checks that `report.txt` in Alice's home folder belongs to her, then emails her its contents. Why is this a TOCTOU race?
---
The check and the read look the name up separately. In between, Alice can replace the file with a link to a file only root can read. The script, as root, follows the link and emails her that file.
```

```question
Carol links `~/pay` to `/srv/payroll.txt`, which only root can read. Can she read the payroll through her link?
---
No. Opening the link opens its target, and the kernel checks the target's permissions against Carol's effective UID. A link changes which file a name reaches, not who may open it.
```

```question
An attack wins one try in 10,000. About how many tries give it a better than even chance of winning at least once?
---
About 7000: (1 − 1/10,000)ⁿ falls below one half at n = 6932. A narrow window slows an attack, but does not stop it.
```

Chapter 7 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers race-condition attacks in detail.
