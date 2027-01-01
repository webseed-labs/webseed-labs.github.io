Calling `system()` in a Set-UID program is dangerous, because of the shell it starts. Environment variables such as `PATH` change what the shell does, and the user, who may be malicious, provides them. By changing them, a malicious user can control what the Set-UID program does ([Variables that choose code](#concepts-variables-that-choose-code)).

In Bash, you change `PATH` like this. This example adds the directory `/home/seed` to the beginning of `PATH`:

```
$ export PATH=/home/seed:$PATH
```

The Set-UID program below is supposed to run the `/bin/ls` command. But the programmer gave only the relative path, `ls`, not the absolute path:

```c
int main()
{
  system("ls");
  return 0;
}
```

The `system(cmd)` function runs the `/bin/sh` program first, and asks this shell to run `cmd`. In Ubuntu 20.04 (and several versions before), `/bin/sh` is a symbolic link to `/bin/dash`. This shell has a countermeasure against being run in a Set-UID process. If `dash` detects that it is, it at once changes the effective user ID to the process's real user ID, which drops the privilege.

The victim program is a Set-UID program, so the countermeasure in `/bin/dash` can stop this attack. To see how the attack works without it, link `/bin/sh` to another shell that has no such countermeasure. SEED's Ubuntu 20.04 VM has `zsh` installed. This command links `/bin/sh` to `/bin/zsh`:

```
$ sudo ln -sf /bin/zsh /bin/sh
```

> **Note:** on this machine too, `/bin/sh` is `dash` at the start, and `zsh` is installed, so the commands above work as written. Build and Set-UID your program in `~/lab`, because `/tmp` does not honour the Set-UID bit here.

1. Save the program above as `myls.c`, with `#include <stdlib.h>` added at the top: the listing leaves it out, and GCC 14 needs it for `system()`. Compile it, change its owner to root, and make it a Set-UID program, as in Task 5.
2. Link `/bin/sh` to `/bin/zsh` with the command above.
3. Try to get the Set-UID program to run your own malicious code, instead of `/bin/ls`. The code only has to show whose privileges it has: the `id` command prints them, with `euid=0(root)` when the effective user ID is root's. If you write a script, start it with `#!/bin/sh`, not `#!/bin/bash`: Bash drops the privilege as `dash` does.

Afterwards, close this terminal and open a new one with **+**: with your `PATH`, `ls` runs your code here too.

> **Questions:** Does your code run in place of `/bin/ls`? If it does, does it run with root's privilege? Explain why.

> **Differs from SEED:** this machine runs Debian 13, not Ubuntu 20.04.

> **Check:** the Check passes when a root-owned Set-UID program in `~/lab` runs a program found through `PATH` with root's effective user ID. The Check builds its own `ls` in a directory you cannot write, puts that directory first in `PATH`, and runs your Set-UID programs as `seed`. Leave your root-owned Set-UID programs in `~/lab` while it runs.
