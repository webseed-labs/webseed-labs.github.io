In this set of tasks, you write C programs to sniff and spoof packets. Compile and run them on the attacker (the VM), with `sudo` when a program needs root.

> **Differs from SEED:** SEED has you compile on the VM and copy the program into the attacker container. Here the attacker is the VM, so there is nothing to copy.

### Task 2.1: Writing a packet sniffing program

Sniffer programs can be written easily with the `pcap` library. With `pcap`, the task of a sniffer becomes invoking a simple sequence of procedures in the `pcap` library. At the end of the sequence, packets are put in a buffer for further processing as soon as they are captured. All the details of packet capturing are handled by the `pcap` library. The SEED book provides sample code that shows how to write a simple sniffer program using `pcap`. The sample is in `~/lab/sniff.c`:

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

Tim Carstens has also written a tutorial on how to use the `pcap` library to write a sniffer program. It is available at <https://www.tcpdump.org/pcap.html>.

> **Differs from SEED:** the interface is `seednet`, where SEED's sample has `eth3` to be changed to the `br-<id>` interface. In `~/lab/sniff.c`, `net` starts at 0 so that GCC does not warn about it.

#### Task 2.1A: Understanding how a sniffer works

In this task, write a sniffer program to print out the source and destination IP addresses of each captured packet. You can type in the code above, or start from `~/lab/sniff.c`. Provide screenshots as evidence that your sniffer program runs successfully and produces the expected results.

> **Questions:** In addition, answer the following questions:
>
> - **Question 1.** Use your own words to describe the sequence of the library calls that are essential for sniffer programs. This is meant to be a summary, not a detailed explanation like the one in the tutorial or book.
> - **Question 2.** Why do you need root privilege to run a sniffer program? Where does the program fail if it is executed without root privilege?
> - **Question 3.** Turn the promiscuous mode on and off in your sniffer program. The value `1` of the third parameter in `pcap_open_live()` turns on the promiscuous mode (use `0` to turn it off). Can you show the difference when this mode is on and off? Describe how you can show it. You can use the following command to check whether an interface's promiscuous mode is on or off (look at the `promiscuity` value):
>
>   ```
>   $ ip -d link show dev seednet
>   12: seednet: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 ... promiscuity 1 ...
>   ```

#### Task 2.1B: Writing filters

Write filter expressions for your sniffer program to capture each of the following. You can find online manuals for `pcap` filters. In your lab report, include screenshots to show the results after applying each of these filters.

- Capture the ICMP packets between two specific hosts.
- Capture the TCP packets with a destination port number in the range from 10 to 100.

#### Task 2.1C: Sniffing passwords

Show how you can use your sniffer program to capture the password when somebody is using `telnet` on the network that you are monitoring. You may need to modify your sniffer code to print out the data part of a captured TCP packet (`telnet` uses TCP). It is acceptable if you print out the entire data part, and then manually mark where the password (or part of it) is. To make some telnet traffic, log in from `hosta` to `hostb` as `seed` (password `dees`):

```
root@hosta:~# telnet 10.9.0.6
```

### Task 2.2: Spoofing

When a normal user sends out a packet, operating systems usually do not allow the user to set all the fields in the protocol headers (such as TCP, UDP, and IP headers). The OS sets most of the fields, while only allowing users to set a few fields, such as the destination IP address and the destination port number. However, if users have root privilege, they can set any arbitrary field in the packet headers. This is called packet spoofing, and it can be done through *raw sockets*.

Raw sockets give programmers absolute control over the packet construction, allowing programmers to construct any arbitrary packet, including setting the header fields and the payload. Using raw sockets is quite straightforward; it involves four steps: (1) create a raw socket, (2) set socket option, (3) construct the packet, and (4) send out the packet through the raw socket. There are many online tutorials that can teach you how to use raw sockets in C programming. Read them, and learn how to write a packet spoofing program. This is a simple skeleton of such a program, also in `~/lab/rawsocket.c`:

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
 * this one field */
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

> **Differs from SEED:** in `~/lab/rawsocket.c` these statements are inside `main()`, with the headers they need, so that the file compiles.

#### Task 2.2A: Write a spoofing program

Write your own packet spoofing program in C. Provide evidence (for example a `tcpdump` packet trace) to show that your program successfully sends out spoofed IP packets.

#### Task 2.2B: Spoof an ICMP echo request

Spoof an ICMP echo request packet on behalf of another machine (that is, using another machine's IP address as its source IP address). This packet should be sent to a remote machine on the Internet (the machine must be alive). Run `tcpdump` so that, if your spoofing is successful, you can see the echo reply coming back from the remote machine.

> **Note:** for the alive remote machine, use `8.8.8.8` (an address of the attacker) or `remote`, `192.168.60.5`.

> **Differs from SEED:** SEED's remote machine is on the real Internet, which this lab cannot reach.

> **Questions:** Answer the following questions.
>
> - **Question 4.** Can you set the IP packet length field to an arbitrary value, regardless of how big the actual packet is?
> - **Question 5.** Using raw socket programming, do you have to calculate the checksum for the IP header?
> - **Question 6.** Why do you need root privilege to run programs that use raw sockets? Where does the program fail if executed without root privilege?

### Task 2.3: Sniff and then spoof

In this task, you combine the sniffing and spoofing techniques to implement the following sniff-and-then-spoof program. You need two machines on the same LAN. From machine `hosta`, you `ping` an IP X. This generates an ICMP echo request packet. If X is alive, the `ping` program receives an echo reply, and prints out the response. Your sniff-and-then-spoof program runs on the attacker machine, which monitors the LAN through packet sniffing. Whenever it sees an ICMP echo request, regardless of what the target IP address is, your program should immediately send out an echo reply using the packet spoofing technique. Therefore, regardless of whether machine X is alive or not, the `ping` program always receives a reply, indicating that X is alive. You need to write such a program in C, and include screenshots in your report to show that your program works. Also attach the code (with an adequate amount of comments) to your report.

### Guidelines

#### Filling in data in raw packets

When you send out a packet using raw sockets, you construct the packet inside a buffer, so when you need to send it out, you give the operating system the buffer and the size of the packet. Working directly on the buffer is not easy, so a common way is to typecast the buffer (or part of the buffer) into structures, such as an IP header structure, so you can refer to the elements of the buffer using the fields of those structures. You can define the IP, ICMP, TCP, UDP and other header structures in your program. The following example shows how you can construct a UDP packet:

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

#### Network and host byte order and the conversions

Pay attention to the network and host byte orders. If you use an x86 CPU, your host byte order is little endian, while the network byte order is big endian. Whatever data you put into the packet buffer has to use the network byte order; if you do not do that, your packet is not correct. You do not need to worry about what kind of endian your machine uses, and you should not worry about it if you want your program to be portable. What you need to do is always remember to convert your data to the network byte order when you place it in the buffer, and convert it to the host byte order when you copy it from the buffer to a data structure on your computer. If the data is a single byte, you do not need to worry about the order, but if the data is a `short`, `int`, `long`, or a data type that consists of more than one byte, you need to call one of the following functions to convert it:

```
htonl(): convert unsigned int from host to network byte order.
ntohl(): reverse of htonl().
htons(): convert unsigned short int from host to network byte order.
ntohs(): reverse of htons().
```

You may also need to use `inet_addr()`, `inet_network()`, `inet_ntoa()` and `inet_aton()` to convert IP addresses from the dotted decimal form (a string) to a 32-bit integer of network or host byte order. You can get their manuals from the Internet.

> **Check:** the Check tests Task 2.3. It runs `ping -c 2` from `hosta` to `1.2.3.4` while your program is running, and passes when the pings get replies. First it confirms that only a forged reply can pass: it fails if `1.2.3.4` is an address of any machine, if the attacker forwards packets, if any machine has firewall or NAT rules, or if `hosta` has fixed neighbour entries or a changed route to `1.2.3.4`. It cannot tell whether your program is C or Scapy, so write it in C, as the task asks. Start your program before you press Check, and leave it running.
