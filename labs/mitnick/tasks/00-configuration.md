The `rsh` server uses two files to decide who may run commands: `/etc/hosts.equiv` and the `.rhosts` file in the user's home directory. When it gets a request, it first checks `/etc/hosts.equiv`. If the request comes from a host name in that file, the server accepts it without a password. If `/etc/hosts.equiv` does not exist or does not have the name, `rsh` checks the `.rhosts` file in the home directory of the user.

Shimomura often ran remote commands on X-Terminal from the trusted server. To avoid typing a password, he created a `.rhosts` file on X-Terminal and put the trusted server's IP address in it. Note that the `.rhosts` file must be at the top level of a user's home directory, and it must be writable **only by the owner**.

Set up the `.rhosts` file on X-Terminal. In the `x-terminal` tab you are root. Switch to the `seed` account:

```
# su seed          <- switch to the seed account
$ cd               <- go to seed's home directory
$ touch .rhosts    <- create an empty file
$ echo [Server's IP address] > .rhosts
$ chmod 644 .rhosts
```

To check your setup, run this on the trusted server (the `trusted` tab):

```
# su seed          <- switch to the seed account
$ rsh [X-Terminal's IP] date
```

If the command prints the date and time, your configuration works. If you see `Authentication Failure`, something in your setup is wrong. A common mistake is the permission on `.rhosts`: make sure only its owner can write to it.

**Allow all.** To let every address run commands on X-Terminal, put two plus signs, `+ +`, in the `.rhosts` file. This is very dangerous and nobody should do it. But an attacker finds it a convenient way to set up a backdoor, and this is what Mitnick did.

> **Differs from SEED:** SEED does not number this part as a task, and it has no Check. The `seed` account's home folder is shared by all the machines here, so the `.rhosts` file you make on X-Terminal is the same file on the trusted server and the attacker. Remove it, or empty it, when you have finished checking, so Task 2 starts from the setup the handout describes.
