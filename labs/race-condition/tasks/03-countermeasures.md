This task has two parts, Task 3.A and Task 3.B.

### Task 3.A: Applying the Principle of Least Privilege

The fundamental problem of the vulnerable program in this lab is the violation of the *Principle of Least Privilege*. The programmer does understand that the user who runs the program might be too powerful, so he/she introduced `access()` to limit the user's power. However, this is not the proper approach. A better approach is to apply the *Principle of Least Privilege*; namely, if users do not need certain privilege, the privilege needs to be disabled.

We can use the `seteuid` system call to temporarily disable the root privilege, and later enable it if necessary. Please use this approach to fix the vulnerability in the program, and then repeat your attack.

> **Questions:** Will you be able to succeed? Please report your observations and provide an explanation.

### Task 3.B: Using Ubuntu's Built-in Scheme

Ubuntu 10.10 and later come with a built-in protection scheme against race condition attacks. In this task, you need to turn the protection back on using the following command:

```
$ sudo sysctl -w fs.protected_symlinks=1
```

Conduct your attack after the protection is turned on.

> **Questions:** Please describe your observations. Please also explain the following: (1) How does this protection scheme work? (2) What are the limitations of this scheme?

> **Note:** restarting the lab turns the protection off again.

> **Differs from SEED:** this machine runs Debian 13, not Ubuntu 20.04. Debian's kernel has the same `fs.protected_symlinks` protection, so the command above works as written.
