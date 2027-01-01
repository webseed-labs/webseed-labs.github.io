为了遵循最小权限原则，Set-UID 程序一旦不再需要 root 权限，常常会永久放弃它们。而当程序把控制权交给用户时，它必须放弃这些权限。`setuid()` 系统调用就是做这件事的。手册上说：“`setuid()` 设置调用进程的有效用户 ID。如果调用者的有效 UID 是 root，它还会设置真实 UID 和保存的 set-user-ID”。所以，如果一个有效 UID 为 0 的 Set-UID 程序调用 `setuid(n)`，这个进程就变成普通进程，它的所有 UID 都设为 `n`。

放弃权限时的一个常见错误是能力泄露。进程在有特权时，可能获得了一些特权能力。如果程序在降级时没有清理掉它们，非特权进程可能仍然能使用它们。进程的有效用户 ID 不再有特权，但进程本身仍然有特权，因为它持有特权能力。

下面的程序调用 `open()`，它返回一个文件描述符：一个小的数字，进程用它读写那个文件。描述符 0 是进程的输入，1 是输出，2 是错误输出。shell 也能使用这些数字：`echo oops >&2` 写入描述符 2。

这个程序是 `~/lab/cap_leak.c`。你的目标是利用它的能力泄露漏洞，以普通用户的身份写入文件 `/etc/zzz`。

```c
void main()
{
  int fd;
  char *v[2];

  /* Assume that /etc/zzz is an important system file,
   * and it is owned by root with permission 0644.
   * Before running this program, you should create
   * the file /etc/zzz first. */
  fd = open("/etc/zzz", O_RDWR | O_APPEND);
  if (fd == -1) {
     printf("Cannot open /etc/zzz\n");
     exit(0);
  }

  // Print out the file descriptor value
  printf("fd is %d\n", fd);

  // Permanently disable the privilege by making the
  // effective uid the same as the real uid
  setuid(getuid());

  // Execute /bin/sh
  v[0] = "/bin/sh"; v[1] = 0;
  execve(v[0], v, 0);
}
```

> **Note:** 上面的代码省略了 `#include` 行，SEED 的讲义也是这样。`~/lab/cap_leak.c` 里有这些行，所以构建那个文件。在 `~/lab` 里构建程序并设为 Set-UID，因为这台机器上的 `/tmp` 会忽略 Set-UID 位。

1. 创建文件 `/etc/zzz`，属主为 root，权限为 0644，正如程序的注释所说：`sudo touch /etc/zzz` 就能做到，`ls -l /etc/zzz` 会显示出来。
2. 编译程序，把它的属主改为 root，并把它设为 Set-UID 程序。
3. 以普通用户的身份运行程序，利用它泄露的能力写入 `/etc/zzz`。程序最后会启动一个新的 shell，提示符只有一个 `$`。在那里，`cat /etc/zzz` 显示文件的内容，`exit` 让你回到原来的 shell。
