We would like to exploit the race condition vulnerability in the program. We choose to target the password file `/etc/passwd`, which is not writable by normal users. By exploiting the vulnerability, we would like to add a record to the password file, with the goal of creating a new user account that has root privilege. Inside the password file, each user has an entry, which consists of seven fields separated by colons (:). The entry for the root user is listed below.

```
root:x:0:0:root:/root:/bin/bash
```

For the root user, the third field (the user ID field) has a value zero. Namely, when the root user logs in, its process's user ID is set to zero, giving the process root privilege. Basically, the power of the root account does not come from its name, but from the user ID field. If we want to create an account with root privilege, we just need to put a zero in this field.

Each entry also contains a password field, which is the second field. In the example above, the field is set to `x`, indicating that the password is stored in another file called `/etc/shadow` (the shadow file). If we follow this example, we have to use the race condition vulnerability to modify both the password and shadow files, which is not very hard to do. However, there is a simpler solution. Instead of putting `x` in the password file, we can simply put the password there, so the operating system will not look for the password from the shadow file.

The password field does not hold the actual password; it holds the one-way hash value of the password. To get such a value for a given password, we can add a new user in our own system using the `adduser` command, and then get the one-way hash value of our password from the shadow file. Or we can simply copy the value from the `seed` user's entry, because we know its password is `dees`. Interestingly, there is a magic value used in Ubuntu live CD for a password-less account, and the magic value is `U6aMy0wojraho` (the 6th character is zero, not letter `O`). If we put this value in the password field of a user entry, we only need to hit the return key when prompted for a password.

**Task.** To verify whether the magic password works or not, we manually (as a superuser) add the following entry to the end of the `/etc/passwd` file. Please report whether you can log into the `test` account without typing a password, and check whether you have root privilege.

```
test:U6aMy0wojraho:0:0:test:/root:/bin/bash
```

After this task, please remove this entry from the password file. In the next task, we need to achieve this goal as a normal user. Clearly, we are not allowed to do that directly to the password file, but we can exploit a race condition in a privileged program to achieve the same goal.

**Warning.** In the past, some students accidentally emptied the `/etc/passwd` file during the attack (this could be caused by some race condition problems inside the OS kernel). If you lose the password file, you will not be able to log in again. To avoid this trouble, please make a copy of the original password file or take a snapshot of the VM. This way, you can easily recover from the mishap.

> **Note:** the copy the warning asks for is already at `/var/lib/seed/passwd.orig`. To restore `/etc/passwd` from it, run `sudo cp /var/lib/seed/passwd.orig /etc/passwd`. To log into the `test` account, run `su test`. It asks for a password: press Return at the prompt.

> **Differs from SEED:** SEED asks you to make the copy of the password file yourself, or take a snapshot of the VM. Here WebSeed has made the copy.
