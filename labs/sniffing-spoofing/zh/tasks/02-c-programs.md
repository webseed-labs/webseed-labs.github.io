这组任务里，你要写嗅探和伪造数据包的 C 程序。在攻击者（也就是虚拟机）上、在 `seed@VM` 标签页里编译和运行它们；程序需要 root 权限时用 `sudo`。

> **Differs from SEED:** SEED 让你在虚拟机上编译，再把程序复制进攻击者容器。这里攻击者就是虚拟机，所以不用复制。

### 任务 2.1：编写数据包嗅探程序

有了 `pcap` 库，嗅探器很容易写，因为捕获数据包的所有细节都由它处理。嗅探器依次调用几个 `pcap` 函数。调用完之后，每个数据包一捕获到就放进缓冲区，交给程序处理。下面这个示例嗅探器出自 SEED 教材，在 `~/lab/sniff.c` 里：

```c
#include <pcap.h>
#include <stdio.h>
#include <stdlib.h>

/* This function will be invoked by pcap for each captured packet.
   We can process each packet inside the function.
 */
void got_packet(u_char *args, const struct pcap_pkthdr *header,
        const u_char *packet)
{
   printf("Got a packet\n");
}

int main()
{
  pcap_t *handle;
  char errbuf[PCAP_ERRBUF_SIZE];
  struct bpf_program fp;
  char filter_exp[] = "icmp";
  bpf_u_int32 net;

  // Step 1: Open live pcap session on NIC with name seednet.
  handle = pcap_open_live("seednet", BUFSIZ, 1, 1000, errbuf);

  // Step 2: Compile filter_exp into BPF pseudo-code
  pcap_compile(handle, &fp, filter_exp, 0, net);
  if (pcap_setfilter(handle, &fp) !=0) {
      pcap_perror(handle, "Error:");
      exit(EXIT_FAILURE);
  }

  // Step 3: Capture packets
  pcap_loop(handle, -1, got_packet, NULL);

  pcap_close(handle);   //Close the handle
  return 0;
}

// Note: don't forget to add "-lpcap" to the compilation command.
// For example: gcc -o sniff sniff.c -lpcap
```

Tim Carstens 写过用 `pcap` 库编写嗅探器的教程，见 <https://www.tcpdump.org/pcap.html>。

> **Differs from SEED:** 接口是 `seednet`；SEED 的示例里是 `eth3`，要改成 `br-<id>` 接口。`~/lab/sniff.c` 里 `net` 的初值是 0，这样 GCC 不会对它发出警告。

#### 任务 2.1A：理解嗅探器的工作方式

写一个嗅探器，对捕获的每个数据包，打印它的源 IP 地址和目的 IP 地址。可以把上面的代码敲进去，也可以从 `~/lab/sniff.c` 开始。

捕获的数据包以以太网头部开头，长 14 字节，后面是 IP 头部。本页末尾的[指南](#task-02-guidelines)说明怎样用 C 结构体读取头部的字段。

1. 修改 `got_packet()`，让它打印这两个地址。
2. 在 `seed@VM` 标签页里编译嗅探器：`cd ~/lab && gcc -o sniff sniff.c -lpcap`。
3. 用 `sudo ./sniff` 运行它，并在 `hosta` 标签页里运行 `ping 10.9.0.6` 制造一些 ICMP 流量。

> **Questions:**
>
> - **问题 1：** 用你自己的话描述嗅探器需要的库调用顺序。概括就行，不必像教程或教材那样详细解释。
> - **问题 2：** 为什么运行嗅探器需要 root 权限？如果不用 root 权限运行，程序会在哪里失败？示例程序不检查各个调用的返回值，所以只会崩溃：像教程那样加上检查，并把错误打印出来。
> - **问题 3：** 在你的嗅探器里打开和关闭混杂模式：`pcap_open_live()` 的第三个参数为 `1` 时打开，为 `0` 时关闭。你能演示打开和关闭的区别吗？说说你怎么做。[嗅探与混杂模式](#concepts-sniffing-and-promiscuous-mode)解释了这种模式。嗅探器运行时，在另一个终端（**+**）里运行下面的命令，它显示接口的混杂模式是开（`1`）还是关（`0`）：
>
>   ```
>   $ ip -d link show dev seednet | grep -o 'promiscuity [0-9]*'
>   promiscuity 1
>   ```

#### 任务 2.1B：编写过滤器

为你的嗅探器写出过滤表达式，分别捕获下面每一类数据包，并用每个表达式运行嗅探器。[`pcap` 过滤器的手册](https://www.tcpdump.org/manpages/pcap-filter.7.html)列出了过滤器能用的所有词。

- 两台特定主机之间的 ICMP 数据包。
- 目的端口号在 10 到 100 之间的 TCP 数据包。

测试过滤器时，既要制造它应该捕获的流量，也要制造它不该捕获的流量。例如在 `hosta` 标签页里 ping `10.9.0.6` 或 `8.8.8.8`，或者运行 `telnet 10.9.0.6`（端口 23）。

#### 任务 2.1C：嗅探密码

你监视的网络上有人正在用 `telnet`。用你的嗅探器截获这个人的密码。

数据在以太网、IP 和 TCP 头部之后。IP 头部和 TCP 头部的长度会变，它们各自写明了自己有多长，以 4 字节的字为单位：IP 头部里是 `ihl`，TCP 头部里是 `doff`。

1. 修改嗅探器，让它捕获 `telnet` 的数据包，并打印每个数据包的数据部分（`telnet` 使用 TCP）。
2. 启动嗅探器。然后制造一些 telnet 流量：在 `hosta` 标签页里以 `seed` 身份登录 `hostb`（密码 `dees`）：

   ```
   root@hosta:~# telnet 10.9.0.6
   ```

3. 在嗅探器打印的内容里找出密码。你可以打印整个数据部分，再手动标出密码或密码的一部分在哪里。

> **Questions:** 密码以什么形式穿过网络？怎样才能不让嗅探器拿到它？

### 任务 2.2：伪造

普通用户发送数据包时，操作系统通常不让他们设置头部（TCP、UDP、IP）的每个字段。大多数字段由操作系统设置，用户只能设置少数几个，比如目的 IP 地址和端口号。有 root 权限的用户可以把任何字段设成任何值。这就是数据包伪造。C 程序靠*原始套接字*做到这一点。

原始套接字让程序员完全控制数据包：每个头部字段，还有载荷。使用它分四步：（1）创建原始套接字，（2）设置套接字选项，（3）构造数据包，（4）通过原始套接字把它发出去。使用下面的 `IPPROTO_RAW` 时，第 2 步的选项已经设好了。Linux 的手册页 [raw(7)](https://man7.org/linux/man-pages/man7/raw.7.html) 介绍了原始套接字；本页末尾的[指南](#task-02-guidelines)说明怎样构造数据包和它的校验和。下面是这种程序的一个简单骨架，也放在 `~/lab/rawsocket.c` 里：

```c
int sd;
struct sockaddr_in sin;
char buffer[1024]; // You can change the buffer size

/* Create a raw socket with IP protocol. The IPPROTO_RAW parameter
 * tells the system that the IP header is already included;
 * this prevents the OS from adding another IP header.  */
sd = socket(AF_INET, SOCK_RAW, IPPROTO_RAW);
if(sd < 0) {
    perror("socket() error"); exit(-1);
}

/* This data structure is needed when sending the packets
 * using sockets. Normally, we need to fill out several
 * fields, but for raw sockets, we only need to fill out
 * two: this one and sin.sin_addr, the destination address,
 * which the kernel uses to route the packet */
sin.sin_family = AF_INET;

// Here you can construct the IP packet using buffer[]
//    - construct the IP header ...
//    - construct the TCP/UDP/ICMP header ...
//    - fill in the data part if needed ...
// Note: you should pay attention to the network/host byte order.


/* Send out the IP packet.
 * ip_len is the actual size of the packet. */
if(sendto(sd, buffer, ip_len, 0, (struct sockaddr *)&sin,
              sizeof(sin)) < 0) {
      perror("sendto() error"); exit(-1);
}
```

> **Differs from SEED:** 在 `~/lab/rawsocket.c` 里，这些语句放在 `main()` 中，并带上了它们需要的头文件，所以这个文件能编译通过。SEED 的注释说只需要填 `sin_family` 这一个字段，但不填 `sin_addr` 时 `sendto()` 会失败。

#### 任务 2.2A：编写伪造程序

用 C 写你自己的数据包伪造程序。用 `tcpdump` 抓包，确认它发出了伪造的 IP 数据包。例如，对发往 `hosta` 的数据包，在 `hosta` 标签页里运行 `tcpdump -i eth0 -n`。

#### 任务 2.2B：伪造 ICMP 回显请求

冒充另一台机器伪造 ICMP 回显请求：把另一台机器的 IP 地址作为它的源 IP 地址。把它发给互联网上一台存活的远程机器。运行 `tcpdump`，留意远程机器发回的回显应答：伪造成功的话，它就会出现。例如用 `hosta` 的地址作源地址时，在 `hosta` 标签页里运行 `tcpdump -i eth0 -n icmp`。

> **Note:** 存活的远程机器可以用 `8.8.8.8`（攻击者的一个地址），或者 `remote`，即 `192.168.60.5`。

> **Differs from SEED:** SEED 的远程机器在真正的互联网上，这个实验连不上。

> **Questions:**
>
> - **问题 4：** 无论数据包实际多大，你都能把 IP 数据包的长度字段设成任意值吗？
> - **问题 5：** 用原始套接字时，你必须自己计算 IP 头部的校验和吗？
> - **问题 6：** 为什么运行使用原始套接字的程序需要 root 权限？如果不用 root 权限运行，程序会在哪里失败？

### 任务 2.3：先嗅探后伪造

现在用 C 写任务 1.4 的先嗅探后伪造程序。它需要同一局域网上的两台机器。你从 `hosta` 用 `ping` 去 ping IP 地址 X，这会发出 ICMP 回显请求。如果 X 存活，`ping` 会收到回显应答并打印出来。你的程序运行在攻击者上，通过嗅探监视局域网。每当它看到 ICMP 回显请求，不管目标 IP 地址是什么，都立刻伪造回显应答发出去。所以 `ping` 总能收到应答，X 无论是否存活，看起来都是活的。

下面的指南帮你用 C 构造数据包。和任务 1.4 一样，在 `seed@VM` 标签页里运行你的程序，从 `hosta` 标签页里 ping。

### 指南

#### 在原始数据包里填入数据

要通过原始套接字发送数据包，你先在缓冲区里构造它，再把缓冲区和数据包的大小交给操作系统。直接操作缓冲区并不容易。常见的做法是把缓冲区或它的一部分强制转换成结构体，比如 IP 头部结构体。这样就能用结构体的字段引用缓冲区里的字节。在你的程序里定义 IP、ICMP、TCP、UDP 等头部结构体，或者用系统自带的：`struct iphdr`（包含 `<netinet/ip.h>`）、`struct icmphdr`（`<netinet/ip_icmp.h>`）、`struct tcphdr`（`<netinet/tcp.h>`）和 `struct udphdr`（`<netinet/udp.h>`）。`less +/iphdr /usr/include/netinet/ip.h` 可以查看字段的名字（按 `q` 退出）。下面的例子构造一个 UDP 数据包：

```c
struct ipheader {
   type  field;
   .....
}

struct udpheader {
   type field;
   ......
}

// This buffer will be used to construct raw packet.
char buffer[1024];

// Typecasting the buffer to the IP header structure
struct ipheader *ip = (struct ipheader *) buffer;

// Typecasting the buffer to the UDP header structure
struct udpheader *udp = (struct udpheader *) (buffer
                             + sizeof(struct ipheader));

// Assign value to the IP and UDP header fields.
ip->field = ...;
udp->field = ...;
```

#### 校验和

ICMP 消息有自己的校验和，覆盖 ICMP 头部和它后面的数据。使用原始套接字时，内核不会计算它；校验和不对的消息会被接收方悄悄丢弃。先构造好消息，把校验和字段设为 0，再把下面这个函数的返回值存进去，不需要转换字节序：

```c
/* The Internet checksum (RFC 1071) of the len bytes at data */
unsigned short checksum(const void *data, int len)
{
  const unsigned short *p = data;
  unsigned int sum = 0;

  for (; len > 1; len -= 2) sum += *p++;
  if (len == 1) sum += *(const unsigned char *)p;
  while (sum >> 16) sum = (sum & 0xffff) + (sum >> 16);
  return ~sum;
}
```

#### 网络字节序、主机字节序及其转换

注意网络字节序和主机字节序。在 x86 CPU 上，主机字节序是小端序，网络字节序是大端序。放进数据包缓冲区的数据必须是网络字节序，否则数据包就不对。你不需要知道自己的机器用哪种字节序，可移植的程序也不应依赖它。只要记住：数据放进缓冲区时，总是转成网络字节序；从缓冲区复制到你电脑上的数据结构时，总是转成主机字节序。单个字节不需要转换。`short`、`int`、`long` 或其他多于一个字节的类型都需要，用下面的某个函数转换：

```
htonl(): convert unsigned int from host to network byte order.
ntohl(): reverse of htonl().
htons(): convert unsigned short int from host to network byte order.
ntohs(): reverse of htons().
```

你可能还需要 `inet_addr()`、`inet_network()`、`inet_ntoa()` 和 `inet_aton()`，在点分十进制形式（字符串）和网络字节序或主机字节序的 32 位整数之间转换 IP 地址。它们的手册页是 [inet(3)](https://man7.org/linux/man-pages/man3/inet.3.html)。

> **Check:** 检查测试的是任务 2.3。它在你的程序运行时，从 `hosta` 向 `1.2.3.4` 运行 `ping -c 2`，ping 收到应答就通过。它先确认只有伪造的应答才能通过。以下情况它都不通过：`1.2.3.4` 是任何一台机器的地址；攻击者转发数据包；任何机器有防火墙或 NAT 规则；`hosta` 有固定的邻居条目，或者去往 `1.2.3.4` 的路由被改过。它分不出你的程序是 C 还是 Scapy 写的，所以要按任务的要求用 C 写。点 **检查任务 2** 之前先启动你的程序，并让它一直运行。
