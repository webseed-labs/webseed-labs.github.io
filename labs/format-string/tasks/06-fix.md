Last, you fix the vulnerability, and see whether your attacks still work. When `gcc` compiles `format.c`, it prints this warning:

```
format.c: In function 'myprintf':
format.c:32:5: warning: format not a string literal and no format arguments [-Wformat-security]
   32 |     printf(msg);
      |     ^~~~~~
```

> **Questions:** What does this warning mean?

1. Fix the vulnerability in the server program: edit `format.c` in `~/lab/server-code`.
2. Compile it, and put the new program where the servers run it:

   ```
   $ cd ~/lab/server-code
   $ make
   $ make install
   ```

3. Try one of your attacks again. You only need to try one to see whether it still works.

> **Note:** `make install` installs your `format-64` and `server` into the folders the two servers run from, and restarts both servers. A connection left open to a server is closed by the restart. The servers keep running your new `format` after the lab restarts, until the lab itself has a new version.
>
> To go back to the lab's own programs after a build that does not work, copy the original files from `/opt/seed/lab/files/server-code/` over yours in `~/lab/server-code`, then run `make` and `make install` again.

> **Questions:** Does the compiler warning go away after your fix? Does your attack still work, and why?

> **Differs from SEED:** Debian's `gcc` does not print this warning unless it is asked to, so WebSeed's `Makefile` passes `-Wformat -Wformat-security` (SEED's Ubuntu `gcc` prints it by default). SEED's `make install` copies the programs into `fmt-containers`, for its containers. Here it installs them into the servers' folders and restarts both servers, as restarting SEED's containers would.

> **Check:** the Check passes when both servers print a `%x` in their input as it is, not as a number. It sends each server a harmless input and reads what the server's log gains.
