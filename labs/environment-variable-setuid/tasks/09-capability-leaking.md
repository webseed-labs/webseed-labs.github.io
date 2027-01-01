To follow the Principle of Least Privilege, a Set-UID program often gives up its root privileges for good once it no longer needs them. And when a program hands control over to the user, it must give them up. The `setuid()` system call does this. According to the manual, "`setuid()` sets the effective user ID of the calling process. If the effective UID of the caller is root, the real UID and saved set-user-ID are also set". So if a Set-UID program with effective UID 0 calls `setuid(n)`, the process becomes a normal process, with all its UIDs set to `n`.

A common mistake in giving up privileges is capability leaking. While it was privileged, the process may have gained privileged capabilities. If the program does not clean them up when it downgrades, the non-privileged process may still use them. Its effective user ID is no longer privileged, but the process still is, because it holds privileged capabilities.

The program below calls `open()`, which returns a file descriptor: a small number the process uses to read or write that file. Descriptor 0 is its input, 1 its output and 2 its error output. A shell can use the numbers too: `echo oops >&2` writes to descriptor 2.

This program is `~/lab/cap_leak.c`. Your goal is to write to the file `/etc/zzz` as a normal user, by exploiting its capability leaking vulnerability.

```c
void main()
{
  int fd;
  char *v[2];

  /* Assume that /etc/zzz is an important system file,
   * and it is owned by root with permission 0644.
   * Before running this program, you should create
   * the file /etc/zzz first. */
  fd = open("/etc/zzz", O_RDWR | O_APPEND);
  if (fd == -1) {
     printf("Cannot open /etc/zzz\n");
     exit(0);
  }

  // Print out the file descriptor value
  printf("fd is %d\n", fd);

  // Permanently disable the privilege by making the
  // effective uid the same as the real uid
  setuid(getuid());

  // Execute /bin/sh
  v[0] = "/bin/sh"; v[1] = 0;
  execve(v[0], v, 0);
}
```

> **Note:** the listing above leaves out the `#include` lines, as SEED's handout does. `~/lab/cap_leak.c` has them, so build that file. Build and Set-UID your program in `~/lab`, because `/tmp` does not honour the Set-UID bit on this machine.

1. Create the file `/etc/zzz`, owned by root with permission 0644, as the program's comment says: `sudo touch /etc/zzz` does that, and `ls -l /etc/zzz` shows it.
2. Compile the program, change its owner to root, and make it a Set-UID program.
3. Run the program as a normal user, and use the capability it leaks to write to `/etc/zzz`. The program ends by starting a new shell, whose prompt is a bare `$`. There, `cat /etc/zzz` shows what the file holds, and `exit` takes you back.
