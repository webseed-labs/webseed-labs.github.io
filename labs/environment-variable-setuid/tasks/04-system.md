`system()` also runs a command, but not directly, as `execve()` does. It runs `/bin/sh -c command`: it starts `/bin/sh`, and asks the shell to run the command.

`system()` uses `execl()` to run `/bin/sh`, and `execl()` calls `execve()`, passing it the environment variables array. So with `system()`, the calling process's environment variables pass to the new program, `/bin/sh` ([system() and execve()](#concepts-system-and-execve)). To verify this, save the program below in `~/lab` as `mysystem.c`, build it with `gcc mysystem.c -o mysystem` (`-o` names the program), and run `./mysystem`.

```c
#include <stdio.h>
#include <stdlib.h>

int main()
{
  system("/usr/bin/env");
  return 0 ;
}
```
