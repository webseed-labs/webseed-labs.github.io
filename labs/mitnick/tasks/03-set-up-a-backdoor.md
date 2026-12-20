In Task 2 we ran only a `touch` command to prove we can run a command on X-Terminal. To run more commands later we could repeat the same attack, but that is inconvenient.

Mitnick planned to come back to X-Terminal. Instead of attacking again and again, he planted a backdoor after his first attack. The backdoor let him log in to X-Terminal normally, at any time, without a password. To do this, all you need to do is add the string `+ +` to the `.rhosts` file, in a single line. You can put this command in your `rsh` data:

```
echo + + > .rhosts
```

Replace the `touch` command in Task 2 with the `echo` command above, and repeat the attack. If the attack works, the attacker can log in to X-Terminal from the attacker's machine with this command, and no password is needed:

```
$ rsh [X-Terminal's IP]
```

**Check:** passes when `/home/seed/.rhosts` has the line `+ +`, X-Terminal's `rsh` server wrote it for a spoofed connection from the trusted server, and `rsh 10.9.0.5 date` run as `seed` on the attacker's machine works.

> **Differs from SEED:** the `rsh` client is already installed on the attacker, so you do not need SEED's `apt-get` command. The `.rhosts` file you made in the configuration step is the same file, so write it again with the attack before you press Check, or the Check will say that no spoofed session wrote it.
