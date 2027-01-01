A Set-UID program runs with its owner's privileges: if root owns it, it runs with root's privileges, whoever runs it ([Set-UID programs](#concepts-set-uid-programs)). That makes it useful, and risky. Its program logic decides what it does, not its users, but users can still affect it through environment variables. So first find out whether a Set-UID program's process inherits the environment variables of the user's process.

> **Note:** do steps 1 and 2 in `~/lab`. `/tmp` does not honour the Set-UID bit on this machine.

1. Write this program as `foo.c`. It prints all the environment variables of the current process:

   ```c
   #include <stdio.h>
   #include <stdlib.h>

   extern char **environ;
   int main()
   {
     int i = 0;
     while (environ[i] != NULL) {
       printf("%s\n", environ[i]);
       i++;
     }
   }
   ```

2. Compile it, change its owner to root, and make it a Set-UID program. Keep this order: `chown` clears the Set-UID bit. `ls -l` should then show `-rwsr-xr-x` and the owner `root`:

   ```
   $ gcc foo.c -o foo
   $ sudo chown root foo
   $ sudo chmod 4755 foo
   $ ls -l foo
   ```

3. In your shell, as a normal user, not root, use `export` to set these environment variables (some may exist already):

   - `PATH`: add a folder to it, as in `export PATH=$PATH:/home/seed`. If you replace it, the shell no longer finds your commands.
   - `LD_LIBRARY_PATH`: any folder, such as `/home/seed`
   - `ANY_NAME`: a variable of your own, with any name and value you like

4. Run the Set-UID program from step 2 in the same shell, and look for your three variables in its output. When you type the program's name, the shell forks a child process and runs the program in it.

> **Questions:** Which of the variables you set in the shell, the parent, reach the Set-UID child process? Does anything surprise you?
