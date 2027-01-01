In Task 2 you exploit a race condition in a root-owned Set-UID program to write to the password file, `/etc/passwd`, which normal users cannot write. The aim is to add a record that creates a new user account with root privilege. In this task you add that record by hand, as root, to see that it works.

Each user has an entry in the password file, made of seven fields separated by colons (:). This is the root user's entry:

```
root:x:0:0:root:/root:/bin/bash
```

The third field, the user ID, is zero for root. When root logs in, its process's user ID is set to zero, which gives the process root privilege. So the power of the root account comes from its user ID field, not from its name. To create an account with root privilege, put a zero in this field.

The second field is the password field. Here it is `x`, which means the password is stored in another file, `/etc/shadow` (the shadow file). Following this example, you would have to use the race condition to modify both the password and shadow files. That is not very hard, but there is a simpler way. Put the password in the password file itself, and the operating system does not look for it in the shadow file.

The password field does not hold the actual password, but its one-way hash value. To get the hash of a password, you can add a user to your own system with the `adduser` command, then copy the hash from the shadow file. Or copy the value from the `seed` user's entry, since its password is `dees`. There is also a magic value, used in the Ubuntu live CD for a password-less account: `U6aMy0wojraho` (the 6th character is zero, not the letter `O`). With this value in an entry's password field, you only press Return when asked for a password.

> **Note:** an attack can empty `/etc/passwd` by accident: some of SEED's students have done so, perhaps through race condition problems inside the OS kernel. Without the password file, you cannot log in again. The copy SEED asks you to make is already at `/var/lib/seed/passwd.orig`. To restore `/etc/passwd` from it, run `sudo cp /var/lib/seed/passwd.orig /etc/passwd`.

1. As a superuser, add this entry to the end of `/etc/passwd`. Open the file with `sudo nano /etc/passwd`, add the line at the end, and save it (Ctrl+X, then Y and Enter):

   ```
   test:U6aMy0wojraho:0:0:test:/root:/bin/bash
   ```

2. Log into the `test` account: run `su test`. It asks for a password: press Return at the prompt.
3. Check whether you have root privilege: run `id`. It prints your user IDs, and `uid=0(root)` means you are root.
4. Leave the `test` account, and remove the entry from the password file.

> **Questions:** Can you log into the `test` account without typing a password? Do you have root privilege?

In Task 2 you reach the same goal as a normal user. You may not change the password file directly, but you can exploit a race condition in a privileged program to do it.

> **Differs from SEED:** SEED asks you to make the copy of the password file yourself, or take a snapshot of the VM. Here WebSeed has made the copy.
