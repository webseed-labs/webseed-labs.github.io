In these tasks you write C programs that sniff and spoof packets. Compile and run them on the attacker (the VM), in the `seed@VM` tab, with `sudo` when a program needs root.

> **Differs from SEED:** SEED has you compile on the VM and copy the program into the attacker container. Here the attacker is the VM, so there is nothing to copy.

### Task 2.1: Writing a packet sniffing program

The `pcap` library makes a sniffer easy to write, because it handles all the details of capturing packets. A sniffer calls a short sequence of `pcap` functions. At the end of it, each packet is put in a buffer for the program to process as soon as it is captured. This sample sniffer, from the SEED book, is in `~/lab/sniff.c`:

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

Tim Carstens's tutorial on writing a sniffer with the `pcap` library is at <https://www.tcpdump.org/pcap.html>.

> **Differs from SEED:** the interface is `seednet`, where SEED's sample has `eth3` to be changed to the `br-<id>` interface. In `~/lab/sniff.c`, `net` starts at 0 so that GCC does not warn about it.

#### Task 2.1A: Understanding how a sniffer works

Write a sniffer that prints the source and destination IP addresses of each packet it captures. Type in the code above, or start from `~/lab/sniff.c`.

A captured packet starts with its Ethernet header, which is 14 bytes long, and the IP header follows it. [Guidelines](#task-02-guidelines), at the end of this page, shows how to read a header's fields through a C structure.

1. Change `got_packet()` to print the two addresses.
2. Build the sniffer in the `seed@VM` tab: `cd ~/lab && gcc -o sniff sniff.c -lpcap`.
3. Run it with `sudo ./sniff`, and in the `hosta` tab run `ping 10.9.0.6` to make some ICMP traffic.

> **Questions:**
>
> - **Question 1.** In your own words, describe the sequence of library calls a sniffer needs. A summary, not a detailed explanation like the tutorial's or the book's.
> - **Question 2.** Why do you need root privilege to run a sniffer? Where does the program fail if you run it without root privilege? The sample does not test what its calls return, so it only crashes: add the tests that the tutorial has, and print the error.
> - **Question 3.** Turn promiscuous mode on and off in your sniffer: `1` as the third argument of `pcap_open_live()` turns it on, and `0` turns it off. Can you show the difference between on and off? Describe how. [Sniffing and promiscuous mode](#concepts-sniffing-and-promiscuous-mode) explains the mode. While your sniffer runs, this command, in another terminal (**+**), shows whether the interface's promiscuous mode is on (`1`) or off (`0`):
>
>   ```
>   $ ip -d link show dev seednet | grep -o 'promiscuity [0-9]*'
>   promiscuity 1
>   ```

#### Task 2.1B: Writing filters

Write a filter expression for your sniffer to capture each of these, and run the sniffer with each one. The [manual for `pcap` filters](https://www.tcpdump.org/manpages/pcap-filter.7.html) lists every word they can use.

- The ICMP packets between two particular hosts.
- The TCP packets with a destination port number from 10 to 100.

To test a filter, make traffic it should catch and traffic it should not. From the `hosta` tab, for example, ping `10.9.0.6` or `8.8.8.8`, or run `telnet 10.9.0.6` (port 23).

#### Task 2.1C: Sniffing passwords

Use your sniffer to capture the password of someone using `telnet` on the network you are watching.

The data follows the Ethernet, IP and TCP headers. IP and TCP headers vary in length, and each says how long it is, in 4-byte words: `ihl` in the IP header, `doff` in the TCP header.

1. Change your sniffer to capture `telnet`'s packets and print the data part of each one (`telnet` uses TCP).
2. Start the sniffer. Then make some telnet traffic: in the `hosta` tab, log in to `hostb` as `seed` (password `dees`):

   ```
   root@hosta:~# telnet 10.9.0.6
   ```

3. Find the password in what your sniffer printed. You may print the whole data part and mark by hand where the password, or part of it, is.

> **Questions:** In what form does the password cross the network? What would keep it from a sniffer?

### Task 2.2: Spoofing

When a normal user sends a packet, the operating system usually does not let them set every field of its headers (TCP, UDP, IP). The OS sets most fields, and lets the user set only a few, such as the destination IP address and port number. A user with root privilege can set any field to any value. This is packet spoofing, and a C program does it through *raw sockets*.

A raw socket gives the programmer full control of the packet: every header field, and the payload. Using one takes four steps: (1) create a raw socket, (2) set a socket option, (3) build the packet, and (4) send it through the raw socket. With `IPPROTO_RAW`, as below, the option of step 2 is already set. Linux's manual page [raw(7)](https://man7.org/linux/man-pages/man7/raw.7.html) describes raw sockets, and [Guidelines](#task-02-guidelines), at the end of this page, shows how to build the packet and its checksum. This simple skeleton of one is also in `~/lab/rawsocket.c`:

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

> **Differs from SEED:** in `~/lab/rawsocket.c` these statements are inside `main()`, with the headers they need, so that the file compiles. SEED's comment says that `sin_family` is the only field to fill in, but `sendto()` fails without `sin_addr`.

#### Task 2.2A: Write a spoofing program

Write your own packet spoofing program in C. Check with a `tcpdump` packet trace that it sends out spoofed IP packets. For packets sent to `hosta`, for example, run `tcpdump -i eth0 -n` in the `hosta` tab.

#### Task 2.2B: Spoof an ICMP echo request

Spoof an ICMP echo request on behalf of another machine: give it another machine's IP address as its source IP address. Send it to a remote machine on the Internet that is alive. Run `tcpdump` to watch for the echo reply that comes back from the remote machine if your spoofing works. With `hosta`'s address as the source, for example, run `tcpdump -i eth0 -n icmp` in the `hosta` tab.

> **Note:** for the alive remote machine, use `8.8.8.8` (an address of the attacker) or `remote`, `192.168.60.5`.

> **Differs from SEED:** SEED's remote machine is on the real Internet, which this lab cannot reach.

> **Questions:**
>
> - **Question 4.** Can you set the IP packet length field to any value, whatever the actual size of the packet?
> - **Question 5.** With a raw socket, do you have to calculate the checksum of the IP header?
> - **Question 6.** Why do you need root privilege to run a program that uses raw sockets? Where does the program fail if you run it without root privilege?

### Task 2.3: Sniff and then spoof

Now write Task 1.4's sniff-and-then-spoof program in C. It needs two machines on the same LAN. From `hosta`, you `ping` an IP address X, which sends an ICMP echo request. If X is alive, `ping` gets an echo reply and prints it. Your program runs on the attacker and watches the LAN by sniffing. Whenever it sees an ICMP echo request, whatever the target IP address, it sends an echo reply at once, by spoofing. So `ping` always gets a reply, and X seems alive whether it is or not.

The guidelines below help with building packets in C. Run your program in the `seed@VM` tab, and ping from the `hosta` tab, as in Task 1.4.

### Guidelines

#### Filling in data in raw packets

To send a packet through a raw socket, you build it in a buffer, and give the operating system the buffer and the size of the packet. Working on the buffer directly is not easy. A common way is to typecast the buffer, or part of it, to a structure such as an IP header structure, and refer to the bytes of the buffer by the structure's fields. Define the IP, ICMP, TCP, UDP and other header structures in your program, or use the system's: `struct iphdr` (include `<netinet/ip.h>`), `struct icmphdr` (`<netinet/ip_icmp.h>`), `struct tcphdr` (`<netinet/tcp.h>`) and `struct udphdr` (`<netinet/udp.h>`). `less +/iphdr /usr/include/netinet/ip.h` shows the fields' names (`q` leaves it). This example builds a UDP packet:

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

#### Checksums

An ICMP message has a checksum of its own, over the ICMP header and the data after it. With a raw socket the kernel does not compute it, and the receiver silently drops a message whose checksum is wrong. Build the message, set its checksum field to 0, then store there what this function returns, with no byte order conversion:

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

#### Network and host byte order and the conversions

Mind the network and host byte orders. On an x86 CPU the host byte order is little endian, and the network byte order is big endian. Data you put into the packet buffer must be in network byte order, or the packet is not correct. You need not know which byte order your machine uses, and a portable program should not depend on it. Just always convert data to network byte order when you place it in the buffer, and to host byte order when you copy it from the buffer to a data structure on your computer. A single byte needs no conversion. A `short`, `int`, `long`, or any other type of more than one byte does, with one of these functions:

```
htonl(): convert unsigned int from host to network byte order.
ntohl(): reverse of htonl().
htons(): convert unsigned short int from host to network byte order.
ntohs(): reverse of htons().
```

You may also need `inet_addr()`, `inet_network()`, `inet_ntoa()` and `inet_aton()`, to convert IP addresses between the dotted decimal form (a string) and a 32-bit integer in network or host byte order. Their manual page is [inet(3)](https://man7.org/linux/man-pages/man3/inet.3.html).

> **Check:** the Check tests Task 2.3. It runs `ping -c 2` from `hosta` to `1.2.3.4` while your program is running, and passes when the pings get replies. First it confirms that only a forged reply can pass: it fails if `1.2.3.4` is an address of any machine, if the attacker forwards packets, if any machine has firewall or NAT rules, or if `hosta` has fixed neighbour entries or a changed route to `1.2.3.4`. It cannot tell whether your program is C or Scapy, so write it in C, as the task asks. Start your program before you press Check, and leave it running.
