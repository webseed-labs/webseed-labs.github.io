In Task 2 you ran only a `touch` command, to prove you can run a command on X-Terminal. To run more commands later you could repeat the same attack, but that is inconvenient.

Mitnick planned to come back to X-Terminal. Instead of attacking again and again, he planted a backdoor after his first attack. The backdoor let him log in to X-Terminal normally, at any time, without a password. All it takes is the string `+ +`, on a single line, in the `.rhosts` file. This command, in your `rsh` data, writes it:

```
echo + + > .rhosts
```

1. Replace the `touch` command in Task 2 with the `echo` command above, and repeat the attack.
2. If the attack works, the attacker can log in to X-Terminal from the attacker's machine with this command, and no password is needed:

   ```
   $ rsh [X-Terminal's IP]
   ```

> **Note:** `rsh` with no command asks for an `rlogin` session, and X-Terminal runs only the `rsh` server here, so that command says `Could not make a connection`. Give `rsh` a command instead, for example `rsh [X-Terminal's IP] date`: in the `seed@VM` tab, run `rsh 10.9.0.5 date`.

> **Questions:** Who else can now run commands on X-Terminal as `seed`, and from where? What would have kept the backdoor from working? See [Trust by address: rsh and .rhosts](#concepts-trust-by-address-rsh-and-rhosts).

> **Differs from SEED:** the `rsh` client is already installed on the attacker, so you do not need SEED's `apt-get` command. SEED's X-Terminal also runs an `rlogin` server; this one runs only the `rsh` server.

> **Check:** the Check passes when `/home/seed/.rhosts` has the line `+ +`, X-Terminal's `rsh` server wrote it for a spoofed connection from the trusted server, and `rsh 10.9.0.5 date` run as `seed` on the attacker's machine works. The `.rhosts` file you made in the configuration step is the same file, so write it again with the attack before you press Check, or the Check will say that no spoofed session wrote it. Leave `.rhosts` alone while the Check runs.
