`execve()` runs a new program. It makes a system call that loads the program and runs it, and it never returns. No new process is created: the loaded program's text, data, bss and stack overwrite the calling process's. So `execve()` runs the new program inside the calling process. In this task you find out what happens to the environment variables: does the new program inherit them automatically?

This program, in `~/lab/myenv.c`, runs `/usr/bin/env`, which prints the environment variables of the current process:

```c
#include <unistd.h>

extern char **environ;
int main()
{
  char *argv[2];

  argv[0] = "/usr/bin/env";
  argv[1] = NULL;
  execve("/usr/bin/env", argv, NULL);    // (1)

  return 0 ;
}
```

> **Note:** line (1) is the line with `execve("/usr/bin/env", argv, NULL);`. `~/lab/myenv.c` has no comment on it.

1. Compile and run the program. No output is a result too, not a mistake.
2. Change the `execve()` call in line (1) to this one, then compile and run the program again:

   ```c
   execve("/usr/bin/env", argv, environ);
   ```

> **Questions:** What does each version print? How does the new program get its environment variables?

> **Differs from SEED:** SEED marks line (1) with a circled number. Here it is the comment `// (1)`.
