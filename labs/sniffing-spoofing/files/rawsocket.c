// From SEED's Task 2.2: the skeleton of a spoofing program with a raw socket.
// Compile it with: gcc -o rawsocket rawsocket.c
// WebSeed: SEED shows only the statements below. They are put in main() with
// the headers they need, so that the file compiles. ip_len and the packet
// are for you to fill in.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>

int main()
{
int sd;
struct sockaddr_in sin;
char buffer[1024]; // You can change the buffer size
int ip_len = 0;    // WebSeed: the size of your packet; set it when you build one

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
 * which the kernel uses to route the packet
 * (WebSeed: SEED's comment names only this one) */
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

return 0;
}
