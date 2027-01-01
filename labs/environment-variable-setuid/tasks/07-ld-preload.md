Several environment variables change what the dynamic loader/linker does: `LD_PRELOAD`, `LD_LIBRARY_PATH` and the other `LD_*` variables. In this task you see how Set-UID programs deal with one of them.

The dynamic loader/linker is the part of an operating system (OS) that loads the shared libraries an executable needs at run time (from persistent storage to RAM), and links them. In Linux it is `ld.so` or `ld-linux.so`, each for a different type of binary. Two of the variables that affect it matter in this lab ([Variables that choose code](#concepts-variables-that-choose-code)):

- `LD_LIBRARY_PATH` is a colon-separated set of directories to search for libraries first, before the standard set of directories.
- `LD_PRELOAD` lists additional, user-specified, shared libraries to load before all others.

This task studies only `LD_PRELOAD`.

### Step 1: a normal program

First see how `LD_PRELOAD` changes what the dynamic loader/linker does when it runs a normal program.

1. Build a dynamic link library. Create this program, `mylib.c`. It overrides the `sleep()` function in `libc`:

   ```c
   #include <stdio.h>
   void sleep (int s)
   {
     /* If this is invoked by a privileged program,
        you can do damages here!  */
     printf("I am not sleeping!\n");
   }
   ```

2. Compile it with these commands (in the `-lc` argument, the second character is a lower-case L):

   ```
   $ gcc -fPIC -g -c mylib.c
   $ gcc -shared -o libmylib.so.1.0.1 mylib.o -lc
   ```

3. Set the `LD_PRELOAD` environment variable:

   ```
   $ export LD_PRELOAD=./libmylib.so.1.0.1
   ```

4. Compile this program, `myprog`, in the same directory as the library `libmylib.so.1.0.1`:

   ```c
   /* myprog.c */
   #include <unistd.h>
   int main()
   {
     sleep(1);
     return 0;
   }
   ```

### Step 2: four ways to run it

> **Note:** set the owner first, then the bit, as in Task 5: `chown` clears the Set-UID bit. For the root account, run `sudo -i`, then `cd /home/seed/lab`, because the `./` in `LD_PRELOAD` means the current folder; `exit` leaves the account. `time ./myprog` shows how long the program takes. Do your work in `~/lab`: `/tmp` does not honour the Set-UID bit on this machine.

Run `myprog` in each of these conditions, and see what happens:

1. Make `myprog` a regular program, and run it as a normal user.
2. Make `myprog` a Set-UID root program, and run it as a normal user.
3. Make `myprog` a Set-UID root program, export the `LD_PRELOAD` environment variable again in the root account, and run it.
4. Make `myprog` a Set-UID `user1` program (its owner is `user1`, another user account), export the `LD_PRELOAD` environment variable again in a different user's account (not root, and not `user1`: your own, `seed`, will do), and run it.

### Step 3: find the cause

The same program behaves differently in the conditions of Step 2. Find out what causes the difference. Environment variables play a role here: design an experiment to find the main causes. (Hint: the child process may not inherit the `LD_*` environment variables.) You can also switch to `user1` with `su user1` (password `dees`), and back with `exit`.

When you have finished, run `unset LD_PRELOAD`. Otherwise every command you run outside `~/lab` prints an `ld.so` error.

> **Questions:** In which conditions does `myprog` sleep, and in which does it run your `sleep()`? What does your experiment show, and why do the behaviors in Step 2 differ?
