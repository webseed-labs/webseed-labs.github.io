The goal of this task is to exploit the race condition vulnerability in the vulnerable Set-UID program listed earlier. The ultimate goal is to gain root privilege. The most critical step of the attack, making `/tmp/XYZ` point to the password file, must occur within the window between check and use; namely between the `access` and `fopen` calls in the vulnerable program.

The vulnerable program, which SEED's Environment Setup lists as `vulp.c`, is in `~/lab`:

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

It is a root-owned Set-UID program. It appends a string of user input to the end of a temporary file `/tmp/XYZ`. Since the code runs with root privilege, i.e., its effective user ID is zero, it can overwrite any file. To prevent itself from accidentally overwriting other people's files, the program first checks whether the real user ID has the access permission to the file `/tmp/XYZ`; that is the purpose of the `access()` call at (1). If the real user ID indeed has the right, the program opens the file at (2) and appends the user input to the file.

At first glance the program does not seem to have any problem. However, there is a race condition vulnerability in this program: due to the time window between the check (`access`) and the use (`fopen`), there is a possibility that the file used by `access()` is different from the file used by `fopen()`, even though they have the same file name `/tmp/XYZ`. If a malicious attacker can somehow make `/tmp/XYZ` a symbolic link pointing to a protected file, such as `/etc/passwd`, inside the time window, the attacker can cause the user input to be appended to `/etc/passwd`, and can thus gain root privilege. The vulnerable program runs with root privilege, so it can overwrite any file.

**Set up the Set-UID program.** We first compile the above code, and turn its binary into a Set-UID program that is owned by root. The following commands achieve this goal:

```
$ gcc vulp.c -o vulp
$ sudo chown root vulp
$ sudo chmod 4755 vulp
```

> **Note:** run the three commands above in `~/lab`. `/tmp` does not honour the Set-UID bit on this machine.

> **Differs from SEED:** SEED's printed listing has two `#include` lines, does not test whether `fopen` worked, and marks the two lines with circled numbers. `~/lab/vulp.c` also includes `<string.h>` and `<stdlib.h>` (GCC 14 needs `<string.h>` for `strlen`) and has that test. It is otherwise the same. Line (1) is the `access` line and line (2) is the `fopen` line; the file has no `(1)` and `(2)` comments.

### Task 2.A: Simulating a Slow Machine

Let us pretend that the machine is very slow, and there is a 10-second time window between the `access()` and `fopen()` calls. To simulate that, we add a `sleep(10)` between them. The program will look like the following:

```c
if (!access(fn, W_OK)) {
     sleep(10);
     fp = fopen(fn, "a+");
     ...
```

With this addition, the `vulp` program (when re-compiled) will pause and yield control to the operating system for 10 seconds. Your job is to manually do something, so when the program resumes after 10 seconds, the program can help you add a root account to the system. Please demonstrate how you would achieve this.

You won't be able to modify the file name `/tmp/XYZ`, because it is hardcoded in the program, but you can use symbolic links to change the meaning of this name. For example, you can make `/tmp/XYZ` a symbolic link to the `/dev/null` file. When you write to `/tmp/XYZ`, the actual content will be written to `/dev/null`. See the following example (the `f` option means that if the link exists, remove the old one first):

```
$ ln -sf /dev/null /tmp/XYZ
$ ls -ld /tmp/XYZ
lrwxrwxrwx 1 seed seed 9 Dec 25 22:20 /tmp/XYZ -> /dev/null
```

### Task 2.B: The Real Attack

In the previous task, we have kind of "cheated" by asking the vulnerable program to slow down, so we can launch the attack. This is definitely not a real attack. In this task, we will launch the real attack. Before doing this task, make sure that the `sleep()` statement is removed from the `vulp` program.

The typical strategy in race condition attacks is to run the attack program in parallel to the target program, hoping to be able to do the critical step within that time window. Unfortunately, perfect timing is very hard to achieve, so the success of the attack is only probabilistic. The probability of a successful attack might be quite low if the window is small, but we can run the attack many many times. We just need to hit the race condition window once.

**Writing the attack program.** In the simulated attack, we use the `ln -s` command to make/change symbolic links. Now we need to do it in a program. We can use `symlink()` in C to create symbolic links. Since Linux does not allow one to create a link if the link already exists, we need to delete the old link first. The following C code snippet shows how to remove a link and then make `/tmp/XYZ` point to `/etc/passwd`. Please write your attack program.

```c
unlink("/tmp/XYZ");
symlink("/etc/passwd","/tmp/XYZ");
```

**Running the vulnerable program and monitoring results.** Since we need to run the vulnerable program many times, we will write a program to automate this process. To avoid manually typing an input to the vulnerable program `vulp`, we can use input redirection. Namely, we save our input in a file, and ask `vulp` to get the input from this file using `vulp < inputFile`. We can also use a pipe (an example will be given later).

It may take a while before our attack can successfully modify the password file, so we need a way to automatically detect whether the attack is successful or not. There are many ways to do that; an easy way is to monitor the timestamp of the file. The following shell script runs the `ls -l` command, which outputs several pieces of information about a file, including the last modified time. By comparing the outputs of the command with the ones produced previously, we can tell whether the file has been modified or not.

The following shell script runs the vulnerable program (`vulp`) in a loop, with the input given by the `echo` command (via a pipe). You need to decide what should be the actual input. If the attack is successful, i.e., the `passwd` is modified, the shell script will stop. You do need to be a little bit patient. Normally, you should be able to succeed within 5 minutes.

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

**Verifying success.** When your script terminates, test the success of your exploit by logging in as the `test` user and verifying root privileges. Then terminate the attack program by pressing `Ctrl-C` in the terminal window in which you started the program.

**A Note.** If after 10 minutes, your attack is still not successful, you can stop the attack, and check the ownership of the `/tmp/XYZ` file. If the owner of this file becomes root, manually delete this file, and try your attack again, until your attack becomes successful. Please document this observation in your lab report. In Task 2.C, we will explain the reason and provide an improved attack method.

### Task 2.C: An Improved Attack Method

In Task 2.B, if you have done everything correctly, but still could not succeed in the attack, check the ownership of `/tmp/XYZ`. You will find out that `/tmp/XYZ`'s owner has become root (normally, it should be `seed`). If this happens, your attack will never succeed, because your attack program, running with the `seed` privilege, can no longer remove or `unlink()` it. This is because the `/tmp` folder has a "sticky" bit on, meaning that only the owner of the file can delete the file, even though the folder is world-writable.

In Task 2.B, we let you use root's privilege to delete `/tmp/XYZ`, and then try your attack again. The undesirable condition happens randomly, so by repeating the attack (with the "help" from root), you will eventually succeed in Task 2.B. Obviously, getting help from root is not a real attack. We would like to get rid of that, and do it without root's help.

The main reason for that undesirable situation is that our attack program has a problem, a race condition problem, the exact problem that we are trying to exploit in the victim program. How ironic! In the past, when we saw that problem, we simply advised students to delete the file and try the attack again. Thanks to one of my students, who was determined to figure out what the problem was. Because of his effort, we finally understand why and have an improved solution.

The main reason for the situation to happen is that the attack program is context switched out right after it removes `/tmp/XYZ` (i.e., `unlink()`), but before it links the name to another file (i.e., `symlink()`). Remember, the action to remove the existing symbolic link and create a new one is not atomic (it involves two separate system calls), so if the context switch occurs in the middle (i.e., right after the removal of `/tmp/XYZ`), and the target Set-UID program gets a chance to run its `fopen(fn, "a+")` statement, it will create a new file with root being the owner. After that, your attack program can no longer make changes to `/tmp/XYZ`.

Basically, using the `unlink()` and `symlink()` approach, we have a race condition in our attack program. Therefore, while we are trying to exploit the race condition in the victim program, the victim program may accidentally "exploit" the race condition in our attack program, defeating our attack.

To solve this problem, we need to make `unlink()` and `symlink()` atomic. Fortunately, there is a system call that allows us to achieve that. More accurately, it allows us to atomically swap two symbolic links. The following program first makes two symbolic links `/tmp/XYZ` and `/tmp/ABC`, and then uses the `renameat2` system call to atomically switch them. This allows us to change what `/tmp/XYZ` points to without introducing any race condition.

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

**Tasks.** Please revise your attack program using this new strategy, and try your attack again. If everything is done correctly, your attack should be able to succeed.

> **Check:** the Check passes when `/etc/passwd` has a line with user ID 0, other than `root`'s, that was not in the original copy at `/var/lib/seed/passwd.orig`. It reads the two files and changes nothing. Remove Task 1's `test` line first, as SEED asks, so it is not counted. Press Check while your new line is still in `/etc/passwd`: restoring the file removes it.
