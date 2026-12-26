In this task you try two countermeasures against your attack: a fix in the program (Task 3.A), and a protection in the kernel (Task 3.B).

### Task 3.A: Applying the Principle of Least Privilege

The fundamental problem of the vulnerable program in this lab is that it violates the *Principle of Least Privilege*. Its programmer knew that the user who runs the program might be too powerful, and added `access()` to limit the user's power. That is not the proper approach. The better one is to apply the *Principle of Least Privilege*: if users do not need a privilege, disable it ([Countermeasures](#concepts-countermeasures)).

The `seteuid` system call can disable the root privilege for a while, and enable it again later if it is needed. Use it to fix the vulnerability in the program, then repeat your attack.

> **Questions:** Does your attack succeed now? Explain what you see.

### Task 3.B: Using Ubuntu's Built-in Scheme

Ubuntu 10.10 and later have a built-in protection scheme against race condition attacks. Turn the protection back on with this command:

```
$ sudo sysctl -w fs.protected_symlinks=1
```

Then run your attack again.

> **Questions:** What happens to your attack? How does this protection scheme work? What are its limitations?

> **Note:** restarting the lab turns the protection off again.

> **Differs from SEED:** this machine runs Debian 13, not Ubuntu 20.04. Debian's kernel has the same `fs.protected_symlinks` protection, so the command above works as written.
