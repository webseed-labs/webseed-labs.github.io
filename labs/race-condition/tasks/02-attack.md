Now attack the vulnerable Set-UID program. The ultimate goal is root privilege. The program, which SEED's Environment Setup lists as `vulp.c`, is in `~/lab`:

```c
#include <stdio.h>
#include <unistd.h>

int main()
{
   char * fn = "/tmp/XYZ";
   char buffer[60];
   FILE *fp;

   /* get user input */
   scanf("%50s", buffer );

   if(!access(fn, W_OK)){                 // (1)
      fp = fopen(fn, "a+");               // (2)
      fwrite("\n", sizeof(char), 1, fp);
      fwrite(buffer, sizeof(char), strlen(buffer), fp);
      fclose(fp);
   }
   else printf("No permission \n");
}
```

> **Note:** `~/lab/vulp.c` has the same logic, plus the `#include` lines and a check that `fopen` succeeded. The (1) and (2) above mark the `access()` and `fopen()` lines; the file has no such comments.

It is a root-owned Set-UID program. It appends a string of user input to the end of a temporary file, `/tmp/XYZ`. It runs with root privilege (its effective user ID is zero), so it can overwrite any file. To avoid overwriting other people's files by accident, it first checks whether the real user ID may write to `/tmp/XYZ`: that is the purpose of the `access()` call at (1). If it may, the program opens the file at (2) and appends the user input to it.

At first glance the program looks fine. But there is a time window between the check (`access`) and the use (`fopen`). So the file `access()` checks may not be the file `fopen()` opens, though both have the name `/tmp/XYZ` ([Check, then use](#concepts-check-then-use)). Suppose an attacker can make `/tmp/XYZ` a symbolic link to a protected file, such as `/etc/passwd`, inside that window. Then the program appends the user input to `/etc/passwd`, and the attacker gains root privilege. That critical step, making `/tmp/XYZ` point to the password file, must happen between the `access` and `fopen` calls.

First compile the program, and make it a Set-UID program that root owns:

```
$ gcc vulp.c -o vulp
$ sudo chown root vulp
$ sudo chmod 4755 vulp
```

> **Note:** run the three commands above in `~/lab`. `/tmp` does not honour the Set-UID bit on this machine.

> **Differs from SEED:** SEED's printed listing has two `#include` lines, does not test whether `fopen` worked, and marks the two lines with circled numbers. `~/lab/vulp.c` also includes `<string.h>` and `<stdlib.h>` (GCC 14 needs `<string.h>` for `strlen`) and has that test. It is otherwise the same. Line (1) is the `access` line and line (2) is the `fopen` line; the file has no `(1)` and `(2)` comments.

### Task 2.A: Simulating a Slow Machine

Pretend that the machine is very slow, with a 10-second time window between the `access()` and `fopen()` calls. To simulate that, add a `sleep(10)` between them:

```c
if (!access(fn, W_OK)) {
     sleep(10);
     fp = fopen(fn, "a+");
     ...
```

When you compile it again, `vulp` pauses and yields control to the operating system for 10 seconds.

You cannot change the file name `/tmp/XYZ`, which is hardcoded in the program, but you can change what the name means with symbolic links. For example, make `/tmp/XYZ` a symbolic link to `/dev/null`, and what is written to `/tmp/XYZ` goes to `/dev/null`. (The `f` option removes an old link of the same name first.)

```
$ ln -sf /dev/null /tmp/XYZ
$ ls -ld /tmp/XYZ
lrwxrwxrwx 1 seed seed 9 Dec 25 22:20 /tmp/XYZ -> /dev/null
```

1. Add the `sleep(10)` to `vulp.c`, then compile it and make it Set-UID again, with the three commands above. Open a second shell, `seed@VM (2)`, with the `+` tab.
2. Run `vulp`. Within the 10 seconds, in a second shell, do something by hand so that, when the program resumes, it adds a root account to the system for you.

### Task 2.B: The Real Attack

In Task 2.A you "cheated": you asked the vulnerable program to slow down so you could attack it. That is not a real attack. Now launch the real one. First remove the `sleep()` statement from `vulp`, and compile it and make it Set-UID again.

The usual strategy in a race condition attack is to run the attack program in parallel with the target program, and hope to do the critical step within the time window. Perfect timing is very hard, so the attack succeeds only with some probability. If the window is small, that probability may be quite low. But you can run the attack many, many times, and you need to hit the window only once ([Winning a narrow window](#concepts-winning-a-narrow-window)).

#### Writing the attack program

In Task 2.A you made and changed symbolic links with `ln -s`. Now do it in a program, with `symlink()` in C. Linux does not let you create a link where one already exists, so delete the old link first. This C snippet removes a link, then makes `/tmp/XYZ` point to `/etc/passwd`:

```c
unlink("/tmp/XYZ");
symlink("/etc/passwd","/tmp/XYZ");
```

Write your attack program. It should repeat this step in a loop, so it keeps racing while the target program runs.

#### Running the vulnerable program and monitoring results

You need to run the vulnerable program many times, so automate it. So that you do not type the input to `vulp` each time, use input redirection: save your input in a file, and have `vulp` read it with `vulp < inputFile`. A pipe works too, as in the script below.

The attack may take a while to modify the password file, so detect success automatically. An easy way is to watch the file's timestamp. `ls -l` prints several facts about a file, including its last modified time. Compare its output with the output from before, and you know whether the file has changed.

This shell script runs `vulp` in a loop, with the input from the `echo` command (through a pipe), and stops when `/etc/passwd` is modified. You decide what the input should be.

```bash
#!/bin/bash

CHECK_FILE="ls -l /etc/passwd"
old=$($CHECK_FILE)
new=$($CHECK_FILE)
while [ "$old" == "$new" ]    # Check if /etc/passwd is modified
do
   echo "your input" | ./vulp # Run the vulnerable program
   new=$($CHECK_FILE)
done
echo "STOP... The passwd file has been changed"
```

The script is `~/lab/target_process.sh`, with `hello` as the input. Change that to your input.

1. Start your attack program in a second shell, `seed@VM (2)`, which the `+` tab opens.
2. Run the script, `./target_process.sh`, in `~/lab` in the `seed@VM` tab. Be a little patient: you should normally succeed within 5 minutes.
3. When the script stops, test your exploit: log in as the `test` user, and verify that you have root privileges.
4. Stop the attack program: press `Ctrl-C` in `seed@VM (2)`.

If your attack has still not succeeded after 10 minutes, stop it, and check the owner of `/tmp/XYZ`. If root has become its owner, delete the file by hand, with root's privilege, and try your attack again, until it succeeds. Task 2.C explains why, and gives a better attack.

> **Questions:** Before you read Task 2.C: how could root come to own `/tmp/XYZ`?

### Task 2.C: An Improved Attack Method

In Task 2.B, even if you did everything right, your attack may never succeed. Then `/tmp/XYZ`'s owner has become root (normally it is `seed`), and your attack program, running with `seed`'s privilege, can no longer remove or `unlink()` it. That is because the `/tmp` folder has its "sticky" bit on: only the owner of a file can delete it, even though the folder is world-writable.

In Task 2.B you used root's privilege to delete `/tmp/XYZ`, and tried again. The problem comes at random, so by repeating the attack with root's "help" you succeed in the end. But help from root is not a real attack. Now do without it.

The cause is a race condition in your attack program: the very problem you are exploiting in the victim program. The attack program is context switched out right after it removes `/tmp/XYZ` (`unlink()`), but before it links the name to another file (`symlink()`). Removing the old symbolic link and making a new one is not atomic: it takes two separate system calls. If the context switch comes between them, and the Set-UID program runs its `fopen(fn, "a+")` statement then, `fopen` creates a new file, with root as its owner. After that, your attack program can no longer change `/tmp/XYZ`.

So while you try to exploit the race condition in the victim program, the victim program may "exploit" the race condition in your attack program, and defeat your attack.

To solve this, make `unlink()` and `symlink()` atomic. A system call does that: more exactly, it swaps two symbolic links atomically. This program makes two symbolic links, `/tmp/XYZ` and `/tmp/ABC`, then switches them atomically with the `renameat2` system call. That changes what `/tmp/XYZ` points to without any race condition.

```c
#define _GNU_SOURCE

#include <stdio.h>
#include <unistd.h>
int main()
{
   unsigned int flags = RENAME_EXCHANGE;

   unlink("/tmp/XYZ"); symlink("/dev/null",   "/tmp/XYZ");
   unlink("/tmp/ABC"); symlink("/etc/passwd", "/tmp/ABC");

   renameat2(0, "/tmp/XYZ", 0, "/tmp/ABC", flags);
   return 0;
}
```

Revise your attack program to use this strategy: run the swap in a loop, as `target_process.sh` runs `vulp` in a loop. Try your attack again. If everything is done correctly, it succeeds.

> **Check:** the Check passes when `/etc/passwd` has a line with user ID 0, other than `root`'s, that was not in the original copy at `/var/lib/seed/passwd.orig`. It reads the two files and changes nothing. Remove Task 1's `test` line first, as SEED asks, so it is not counted. Press Check while your new line is still in `/etc/passwd`: restoring the file removes it.
