`system()` and `execve()` both run new programs, but `system()` is dangerous in a privileged program, such as a Set-UID program. In Task 6, `PATH` changed what `system()` did, because the variable affects how the shell works. `execve()` does not have that problem, because it does not start a shell. Starting a shell has another dangerous consequence, and this one has nothing to do with environment variables.

Bob works for an auditing agency, and is investigating a company for suspected fraud. He needs to read every file on the company's Unix system. But to protect the system's integrity, he must not be able to modify any file. So Vince, the system's superuser, wrote a special set-root-uid program (below), and gave Bob permission to run it. Bob types a file name on the command line, and the program runs `/bin/cat` to display that file. The program runs as root, so it can display any file Bob names. It has no write operations, so Vince is very sure that Bob cannot use it to modify any file.

```c
// catall.c, in ~/lab
int main(int argc, char *argv[])
{
  char *v[3];
  char *command;

  if(argc < 2) {
    printf("Please type a file name.\n");
    return 1;
  }

  v[0] = "/bin/cat"; v[1] = argv[1]; v[2] = NULL;
  command = malloc(strlen(v[0]) + strlen(v[1]) + 2);
  sprintf(command, "%s %s", v[0], v[1]);

  // Use only one of the followings.
  system(command);
  // execve(v[0], v, NULL);

  return 0 ;
}
```

> **Note:** the listing above leaves out the `#include` lines, as SEED's handout does. `~/lab/catall.c` has them, so build that file. `/bin/sh` must still be the `zsh` of Task 6 (`ls -l /bin/sh` shows it): `dash` would drop the privilege first. Build and Set-UID your program in `~/lab`, because `/tmp` does not honour the Set-UID bit on this machine.

1. Compile the program as `catall`, and make it a root-owned Set-UID program, as in Task 5. As it stands, it uses `system()` to run the command.
2. If you were Bob, could you compromise the integrity of the system? Try it: for example, remove a file that is not writable to you. Make one for this with `sudo touch /etc/bob.txt`.
3. Comment out the `system(command)` statement, and uncomment the `execve()` statement, so that the program uses `execve()` to run the command. Compile the program, and make it a root-owned Set-UID program again.
4. Try your attacks from step 2 again. If the file is gone, make it again first.

> **Questions:** Does your attack work when the program uses `system()`? Does it still work with `execve()`? Explain the difference.
