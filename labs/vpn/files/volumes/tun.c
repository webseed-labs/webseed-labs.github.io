// WebSeed: a sample for Task 2, in place of SEED's vpnclient and vpnserver.
// It makes a TUN interface, and prints the size and addresses of each IP packet that comes out of it.
#include <arpa/inet.h>
#include <fcntl.h>
#include <linux/if_tun.h>
#include <net/if.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <unistd.h>

// Makes a TUN interface, prints its name (tun0, or the next free number), and returns its file descriptor.
int create_tun(void)
{
    struct ifreq ifr;
    int fd = open("/dev/net/tun", O_RDWR);
    if (fd < 0) {
        perror("open /dev/net/tun");
        exit(1);
    }
    memset(&ifr, 0, sizeof(ifr));
    ifr.ifr_flags = IFF_TUN | IFF_NO_PI;  // IP packets, with nothing in front of them
    if (ioctl(fd, TUNSETIFF, &ifr) < 0) {
        perror("ioctl TUNSETIFF");
        exit(1);
    }
    printf("Interface: %s\n", ifr.ifr_name);
    return fd;
}

int main(void)
{
    unsigned char packet[2048];
    char src[INET_ADDRSTRLEN], dst[INET_ADDRSTRLEN];
    int tunfd = create_tun();

    while (1) {
        // Each read gives one whole IP packet. In the same way, a write of one IP packet to tunfd gives it to the kernel.
        int n = read(tunfd, packet, sizeof(packet));
        if (n < 0) {
            perror("read");
            exit(1);
        }
        // In an IPv4 header, the source address starts at byte 12, and the destination address at byte 16.
        inet_ntop(AF_INET, packet + 12, src, sizeof(src));
        inet_ntop(AF_INET, packet + 16, dst, sizeof(dst));
        printf("%d bytes: %s --> %s\n", n, src, dst);
    }
}
