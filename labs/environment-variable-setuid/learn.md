In this lab you study how environment variables affect programs, and how they affect Set-UID programs, which run with their owner's privileges and so are risky. You see how environment variables pass from a parent process to a child, through `execve()` and through `system()`. You then see how a user's `PATH` and `LD_PRELOAD` can change what a Set-UID program does, why `system()` is dangerous in a privileged program, and how a program can leak its privileges.

### Environment variables

Every process has an environment: a list of strings of the form `NAME=value`. `HOME` names your home folder, and `PATH` the folders to search for commands. In C, the global variable `environ` points to the list, which ends with a null pointer.

In Bash, a new variable you set with `NAME=value` stays inside the shell. `export NAME` makes it an environment variable, and `unset NAME` removes it.

Programs read these variables to decide what to do, so a program that trusts a variable lets whoever sets it steer the program.

### How a program gets its environment

A shell runs a program in two steps. First, `fork()` makes a new process, the child, as a copy of the shell, its parent. Then the child calls `execve()`, which replaces the program it runs with the new one: the same process, with new code and data.

`execve()` takes the program's path, its argument list and more. C library functions such as `execl()` and `execvp()` call it. Tasks 2 to 4 have you find out what each does with the environment.

### Set-UID programs

Each process has a real user ID (UID), the user who started it, and an effective UID, which the kernel uses to decide what the process may do. Usually the two are the same.

When a program file has the Set-UID bit, its process gets the file owner's UID as its effective UID, whoever runs it. `passwd` is the classic case: it is owned by root and Set-UID, so you can change your password in `/etc/shadow`, which only root can write. `chmod 4755` sets the bit (the 4), and `ls -l` shows it as an `s` in place of the owner's `x`: `-rwsr-xr-x`.

The program's code decides what it does with its privileges, but its users can still affect its behaviour. A careful program gives up its privileges once it no longer needs them: called with root's effective UID, `setuid(n)` sets all of the process's user IDs to `n`.

![A shell running as seed starts a Set-UID program file that root owns. The new process gets seed's real UID and root's effective UID.](figures/setuid-environment.svg "A Set-UID program runs with its owner's privileges. The user who runs it starts the process.")

### Variables that choose code

`PATH` is a colon-separated list of folders. When a command's name has no slash, the shell tries each folder in turn and runs the first match. A name with a slash, such as `/bin/ls`, is used as it is.

The dynamic linker, `ld.so`, loads the shared libraries a program needs, such as the C library, when the program starts. `LD_LIBRARY_PATH` lists folders to search before the standard ones. `LD_PRELOAD` lists libraries to load before all others, and a function in one of them takes the place of the C library's function of the same name.

A user who could set these for a privileged program could make it run their code. Tasks 5 and 7 have you test what happens.

### system() and execve()

`system(cmd)` runs `/bin/sh -c cmd`: it starts a shell and has it run the string. In a privileged program, that shell is started by the privileged program, and its behaviour can depend on the environment.

`execve()` runs the program at the path it is given.

### Key terms

- **Real UID**: the user ID of the user who started a process.
- **Effective UID**: the user ID the kernel uses to decide what a process may do.
- **Set-UID program**: a program whose process runs with its file owner's UID as its effective UID.
- **Dynamic linker**: the part of the system that loads a program's shared libraries when it starts.
- **Principle of least privilege**: a program should hold only the privileges it needs, only while it needs them.

### Check yourself

```question
When you type `date` in Bash, which processes take part, and what does each do?
---
Bash calls `fork()` to make a child process, a copy of Bash. The child calls `execve()` to run `/usr/bin/date` in its place, which prints the date and exits. The parent waits for the child, then shows the next prompt.
```

```question
Bob runs `passwd`, a Set-UID program that root owns. What are its process's real and effective UIDs, and why does `passwd` need both?
---
Its real UID is Bob's and its effective UID is root's. The effective UID lets it write `/etc/shadow`. The real UID tells it who ran it, so it lets Bob change only his own password.
```

```question
Your `PATH` is `/home/kim/bin:/usr/bin`, and both folders hold a program called `backup`. Which one runs when you type `backup`, and which when you type `/usr/bin/backup`?
---
`backup` runs `/home/kim/bin/backup`: the shell tries the folders in order and stops at the first match. `/usr/bin/backup` has a slash, so the shell runs it without searching `PATH`.
```

Chapters 1 and 2 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, cover Set-UID programs and environment variables in detail.
