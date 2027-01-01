In Unix, `fork()` makes a new process by duplicating the calling process. The new process, the child, is an exact copy of the calling process, its parent, but several things are not inherited ([its manual page](https://man7.org/linux/man-pages/man2/fork.2.html) lists them). In this task you find out whether the child inherits the parent's environment variables.

The program is in `~/lab/myprintenv.c`:

```c
#include <unistd.h>
#include <stdio.h>
#include <stdlib.h>

extern char **environ;
void printenv()
{
  int i = 0;
  while (environ[i] != NULL) {
     printf("%s\n", environ[i]);
     i++;
  }
}

void main()
{
  pid_t childPid;
  switch(childPid = fork()) {
    case 0:  /* child process */
      printenv();          // (1)
      exit(0);
    default:  /* parent process */
      //printenv();        // (2)
      exit(0);
  }
}
```

> **Note:** the comments `// (1)` and `// (2)` are not in `~/lab/myprintenv.c`: find the two lines by their `printenv();` calls. `void main()` is not standard C, but GCC builds it.

1. In `~/lab`, compile the program with `gcc myprintenv.c`, which makes a binary called `a.out`. Run it and save its output in a file: `./a.out > file1`.
2. Comment out the `printenv()` call in the child's case (line (1)), and uncomment the one in the parent's case (line (2)). Compile and run the program again, and save its output in another file, `file2`.
3. Compare the two files with `diff file1 file2`. It prints the lines that differ, and nothing if the files are the same.

> **Questions:** What does each version print? What does `diff` show, and what do you conclude about the environment a child process gets?

> **Differs from SEED:** SEED marks the two lines with the circled numbers 1 and 2. Here they are the comments `// (1)` and `// (2)`.
