In this task, we study how a child process gets its environment variables from its parent. In Unix, `fork()` creates a new process by duplicating the calling process. The new process, referred to as the child, is an exact duplicate of the calling process, referred to as the parent; however, several things are not inherited by the child (please see the manual of `fork()` by typing the following command: `man fork`). In this task, we would like to know whether the parent's environment variables are inherited by the child process or not.

**Step 1.** Please compile and run the following program, and describe your observation. The program is in `~/lab/myprintenv.c`; it can be compiled using `gcc myprintenv.c`, which will generate a binary called `a.out`. Let's run it and save the output into a file using `a.out > file`.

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

**Step 2.** Now comment out the `printenv()` statement in the child process case (line (1)), and uncomment the `printenv()` statement in the parent process case (line (2)). Compile and run the code again, and describe your observation. Save the output in another file.

> **Note:** the comments `// (1)` and `// (2)` are not in `~/lab/myprintenv.c`: find the two lines by their `printenv();` calls. GCC 14 only warns about `void main()`: the program still builds.

**Step 3.** Compare the difference of these two files using the `diff` command. Please draw your conclusion.

> **Differs from SEED:** SEED marks the two lines with the circled numbers 1 and 2. Here they are the comments `// (1)` and `// (2)`.
