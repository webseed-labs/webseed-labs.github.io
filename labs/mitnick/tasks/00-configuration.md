The `rsh` server uses two files to decide who may run commands: `/etc/hosts.equiv` and the `.rhosts` file in the user's home directory. When it gets a request, it first checks `/etc/hosts.equiv`. If the request comes from a host name in that file, the server accepts it without a password. If `/etc/hosts.equiv` does not exist or does not have the name, `rsh` checks the `.rhosts` file in the user's home directory. [Trust by address: rsh and .rhosts](#concepts-trust-by-address-rsh-and-rhosts) explains why this is weak.

Shimomura often ran remote commands on X-Terminal from the trusted server. To avoid typing a password, he created a `.rhosts` file on X-Terminal holding the trusted server's IP address. The `.rhosts` file must be at the top level of the user's home directory, and writable **only by the owner**.

1. Set up the `.rhosts` file on X-Terminal. In the `x-terminal` tab you are root: these commands switch to the `seed` account and make the file. Put the trusted server's IP address, `10.9.0.6`, in place of `[Server's IP address]`.

   ```console
   # su seed          <- switch to the seed account
   $ cd               <- go to seed's home directory
   $ touch .rhosts    <- create an empty file
   $ echo [Server's IP address] > .rhosts
   $ chmod 644 .rhosts
   ```

2. Check your setup from the trusted server, in the `trusted` tab. Put X-Terminal's IP address, `10.9.0.5`, in place of `[X-Terminal's IP]`.

   ```console
   # su seed          <- switch to the seed account
   $ rsh [X-Terminal's IP] date
   ```

If the command prints the date and time, your configuration works. If you see `Authentication Failure`, something in your setup is wrong. A common mistake is the permission on `.rhosts`: make sure only its owner can write to it.

**Allow all.** Two plus signs, `+ +`, in the `.rhosts` file let every address run commands on X-Terminal. This is very dangerous and nobody should do it. But it is a convenient backdoor for an attacker, and it is what Mitnick did.

> **Note:** the `seed` account's home folder is shared by all the machines here, so the `.rhosts` file you make on X-Terminal is the same file on the trusted server and the attacker. Keep it, naming the trusted server, for Tasks 2 and 3.

> **Differs from SEED:** SEED does not number this part as a task: it is part of the lab's setup.
