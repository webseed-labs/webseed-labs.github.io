在现实中，一台 VPN 服务器常常同时服务多个客户端，每个客户端有自己的 VPN 隧道和 TLS 会话。在这个任务里，你让 `miniVPN` 服务器做到这一点（见[服务多个客户端](#concepts-serving-several-clients)）。

在典型的设计中，VPN 服务器进程（父进程）为每条隧道创建一个子进程。数据包于是有两个流向：

- 来自隧道：隧道的子进程拿到数据包，把它写入 TUN 接口。不管有一个客户端还是多个，这一步都一样。
- 去往隧道：来自私有网络的数据包到达 TUN 接口，由父进程拿到。父进程接着必须判断这个数据包该去哪条隧道。这是难的那个方向。

> **Questions:** 父进程怎样判断一个来自私有网络的数据包属于哪条隧道？为此，它必须记下每个客户端的什么信息？

选好隧道后，父进程把数据包发给那条隧道的子进程。这需要进程间通信（IPC），典型的方法是管道。你文件夹里的 `pipe.c` 演示了怎样使用管道：见下面的指南。

每个子进程都必须监视自己的管道，读取其中的数据。它还必须监视自己的套接字有没有数据，所以它要同时监视多个接口。下面的指南用 `select` 演示了做法。

> **Note:** 第二个客户端是 `client2`，地址 `10.9.0.6`，和 `client` 一样是一个 root shell。有第二个客户端连着时，检查 02 和检查 03 仍然测试 `client`。

按这个设计：

1. 让服务器为每个连上来的客户端创建一个子进程。
2. 让父进程通过管道，把来自 TUN 接口的每个数据包交给对应隧道的子进程。管道和 TCP 连接一样是字节流，所以这里也要标明每个数据包在哪里结束。
3. 让每个子进程同时监视自己的套接字和管道。
4. 从 `client` 和 `client2` 分别连接，在两条隧道都建立时，从两台机器访问主机 V `192.168.60.5`。给 `client2` 的 TUN 接口分配它自己的地址，比如 `192.168.53.6`。

### 指南

这些是 SEED 为任务 2 到任务 6 写的说明。
示例程序在 `~/lab/volumes` 中。

#### 用 shadow 文件认证

这个程序 `login.c` 用 shadow 文件里的账户信息认证用户。它用 `getspnam()` 获取用户的账户信息，其中包括哈希后的密码。然后它用 `crypt()` 对给定的密码求哈希，检查结果是否和 shadow 文件里的哈希一致。如果一致，用户名和密码就匹配，认证成功。

```c
#include <stdio.h>
#include <string.h>
#include <shadow.h>
#include <crypt.h>

int login(char *user, char *passwd)
{
    struct spwd *pw;
    char *epasswd;

    pw = getspnam(user);
    if (pw == NULL) {
        return -1;
    }

    printf("Login name: %s\n", pw->sp_namp);
    printf("Passwd    : %s\n", pw->sp_pwdp);

    epasswd = crypt(passwd, pw->sp_pwdp);
    if (strcmp(epasswd, pw->sp_pwdp)) {
        return -1;
    }

    return 1;
}

void main(int argc, char** argv)
{
   if (argc < 3) {
       printf("Please provide a user name and a password\n");
       return;
   }

   int r = login(argv[1], argv[2]);
   printf("Result: %d\n", r);
}
```

编译它，再带上用户名和密码运行。读取 shadow 文件需要 root 权限。这个程序链接 `-lcrypt`，而你的 TLS 程序链接 `-lcrypto`：`crypt` 和 `crypto` 是两个不同的库，不是笔误。

```
$ gcc login.c -lcrypt
$ sudo ./a.out seed dees
```

#### 用管道做进程间通信

这个程序 `pipe.c` 演示父进程怎样通过管道向子进程发送数据。父进程在（1）处用 `pipe()` 创建管道。管道有两端：输入端的文件描述符是 `fd[0]`，输出端的是 `fd[1]`。然后 `fork()` 派生出子进程，两个进程都持有管道的文件描述符。它们可以通过管道向任一方向发送数据。这里只有父进程发送，所以父进程关闭输入端 `fd[0]`，子进程关闭输出端 `fd[1]`。这样就留下一条从父进程到子进程的单向管道。父进程写 `fd[1]` 来发送数据（2），子进程读 `fd[0]` 来接收数据（3）。

```c
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>

int main(void)
{
  int     fd[2], nbytes;
  pid_t   pid;
  char    string[] = "Hello, world!\n";
  char    readbuffer[80];

  pipe(fd);                                                  // (1)

  if((pid = fork()) == -1) {
       perror("fork");
       exit(1);
  }

  if(pid>0) { //parent process
       close(fd[0]); // Close the input end of the pipe.

       // Write data to the pipe.
       write(fd[1], string, (strlen(string)+1));             // (2)
       exit(0);
  }
  else { //child process
       close(fd[1]); // Close the output end of the pipe.

       // Read data from the pipe.
       nbytes = read(fd[0], readbuffer, sizeof(readbuffer)); // (3)
       printf("Child process received string: %s", readbuffer);
  }
  return(0);
}
```

#### 用 `select` 监视多个输入接口

你的 VPN 程序要监视多个接口：TUN 接口、套接字，有时还有管道。每个接口都是一个文件描述符，程序必须察觉到数据从其中任何一个到来。

- 它可以不停地轮询，看每个接口有没有数据。这样性能很差：没有数据时，进程在空循环里空转。
- 它可以从其中一个读取。默认情况下 `read` 会阻塞：进程被挂起，直到数据到来才继续。只有一个接口时，这行得通；但进程要等待多个接口，就不能只阻塞在其中一个上。它必须同时阻塞在所有接口上。

Linux 的 `select()` 系统调用让程序能同时监视多个文件描述符。用 `FD_SET` 宏把要监视的文件描述符放进一个集合，即下面代码中的（1）和（2）。把这个集合交给 `select()`（3），它会阻塞进程，直到其中某个有数据。然后用 `FD_ISSET` 宏查出是哪一个。在这段代码里，`select()` 监视一个 TUN 文件描述符和一个套接字文件描述符：

```c
fd_set readFDSet;
int ret, sockfd, tunfd;

FD_ZERO(&readFDSet);
FD_SET(sockfd, &readFDSet);                                // (1)
FD_SET(tunfd, &readFDSet);                                 // (2)
ret = select(FD_SETSIZE, &readFDSet, NULL, NULL, NULL);    // (3)

if (FD_ISSET(sockfd, &readFDSet)) {
        // Read data from sockfd, and do something.
}

if (FD_ISSET(tunfd, &readFDSet)) {
        // Read data from tunfd, and do something.
}
```

#### 例子：在你的 VPN 中使用 `telnet`

要弄清一个应用程序的数据包怎样经过 `miniVPN` 到达目的地，就从头到尾跟着它走一遍。用户在一台主机上运行 `telnet 10.0.20.100`，这台主机是一个主机到网关 VPN 的 A 点。VPN 的另一端 B 点是 `10.0.20.0/24` 网络上的一个网关，`telnet` 服务器 `10.0.20.100` 就在这个网络上。SEED 的两张图展示了从 `telnet` 客户端到服务器、再返回的流程。第一张图的步骤是：

1. 数据包的数据从 `telnet` 程序开始。
2. 内核构造一个 IP 数据包，目的 IP 地址是 `10.0.20.100`。
3. 内核决定从哪个网络接口路由这个数据包：`eth1` 还是 `tun0`。你的路由表必须让它选 `tun0`。然后内核把数据包的源 IP 地址设为这个接口的地址 `10.0.4.1`。
4. 数据包经过虚拟接口 `tun0` 到达你的 VPN 程序（A 点）。程序把它加密，再通过一个 UDP 端口（而不是 `tun0`）交还给内核。这是因为示例 VPN 程序的隧道用的是 UDP。
5. 内核把加密后的 IP 数据包当作 UDP 数据。它构造一个新的 IP 数据包，把整个加密后的 IP 数据包作为 UDP 载荷。新数据包的目的地址是隧道的另一端，由你的 VPN 程序决定；在 SEED 的图里，它是 `128.230.208.97`。
6. 你的路由表必须让新数据包从接口 `eth1` 出去，所以它的源 IP 地址是 `209.164.131.32`。
7. 数据包穿过互联网，载荷是原来的 `telnet` 数据包，全部经过加密。这就是它叫作隧道的原因。
8. 数据包经过接口 `eth1` 到达你的网关 `128.230.208.97`。
9. 内核把 UDP 载荷（加密后的 IP 数据包）通过 UDP 端口交给正在等待 UDP 数据的 VPN 程序（B 点）。
10. VPN 程序解密载荷，得到原来的 `telnet` 数据包，再通过虚拟网络接口 `tun0` 把它交还给内核。
11. 它是从一个网络接口进来的，所以内核把它当作 IP 数据包，按目的 IP 地址 `10.0.20.100` 路由。如果你的路由表正确，数据包会从 `eth2` 出去，也就是 `10.0.20.0/24` 网络上的那个接口。
12. `telnet` 数据包到达最终目的地 `10.0.20.100`。

返回的路径按相反的顺序走同样的步骤。（在这个实验里，完成任务 3 之后，第 4 到第 9 步中的 UDP 端口换成了带 TLS 的 TCP 连接。）

> **Note:** 在你自己的主机上，地址是：`client` `10.9.0.5`，`server` `10.9.0.11` 和 `192.168.60.11`，`host-v` `192.168.60.5`。

> **Differs from SEED:** 指南是 SEED 的，这里放在最后一个任务的页面上。SEED 中在 Wireshark 里显示 TLS 流量的部分放在了任务 3，由主机名获取 IP 地址的部分放在了任务 4。SEED 的 `login.c` 用的是 `void main`，GCC 14 更希望写成 `int main`；你文件夹里的副本已经改好了。SEED 的图略去了。
