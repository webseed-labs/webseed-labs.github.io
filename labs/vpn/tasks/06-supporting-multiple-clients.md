In the real world, one VPN server often supports multiple VPN tunnels. The VPN server allows more than one client to connect to it simultaneously, each client having its own VPN tunnel (and its own TLS session). Your `miniVPN` should support multiple clients.

In a typical implementation, the VPN server process (the parent process) creates a child process for each tunnel. When a packet comes from a tunnel, its child process gets the packet and forwards it to the TUN interface. This direction is the same whether or not multiple clients are supported. It is the other direction that becomes challenging. When a packet arrives at the TUN interface (from the private network), the parent process gets the packet, and now it needs to figure out which tunnel the packet should go to. Think about how to implement this decision-making logic.

Once the decision is made and a tunnel is selected, the parent process needs to send the packet to the child process that the selected tunnel is attached to. This calls for IPC (Inter-Process Communication). A typical approach is to use pipes. The Guidelines section has a sample program that shows how to use pipes (`pipe.c` in your folder).

Child processes need to monitor this pipe interface, and read data from it if there is any. Since the child processes also need to watch for data coming from the socket interface, they need to monitor multiple interfaces at the same time. The Guidelines section shows how to do that with `select`.

> **Differs from SEED:** The second client is `client2`, `10.9.0.6`, a root shell like `client`. This task has no Check; Checks 02 and 03 still test `client` while a second client is connected.

## Guidelines

These are SEED's notes for Tasks 3 to 6. The sample programs are in `~/lab/volumes`.

### Authentication using the shadow file

The following program (`login.c`) shows how to authenticate a user using the account information stored in the shadow file. It uses `getspnam()` to get a given user's account information from the shadow file, including the hashed password. It then uses `crypt()` to hash a given password and checks whether the result matches the value fetched from the shadow file. If so, the user name and the password match, and the authentication is successful.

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

Compile it and run it with a user name and a password. Root privilege is needed to read the shadow file. Note that this is `-lcrypt`, whereas you use `-lcrypto` to compile your TLS programs. `crypt` and `crypto` are two different libraries; it is not a typo.

```
$ gcc login.c -lcrypt
$ sudo ./a.out seed dees
```

### Inter-process communication using a pipe

The following program (`pipe.c`) shows how a parent process sends data to its child process through a pipe. The parent creates the pipe with `pipe()` at (1). Each pipe has two ends: the input end's file descriptor is `fd[0]`, and the output end's is `fd[1]`. After the pipe is created, a child process is spawned with `fork()`. Both processes have the file descriptors of the pipe. They can send data to each other through it, but here it is used only to send data from the parent to the child, so the parent closes the input end `fd[0]`, and the child closes the output end `fd[1]`. This makes a one-directional pipe from the parent to the child. To send data, the parent writes to `fd[1]` (2). To receive data, the child reads from `fd[0]` (3).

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

### Using `select` to monitor multiple input interfaces

Your VPN program needs to monitor multiple interfaces: the TUN interface, the socket interface, and sometimes the pipe interface. All these interfaces are represented by file descriptors, so you need to monitor them to see whether data is coming from them. One way is to keep polling them and see whether there is data on each. The performance of this approach is undesirable, because the process keeps running in an idle loop when there is no data. Another way is to read from an interface. By default, `read` is blocking: the process is suspended if there is no data, and when data becomes available, it is unblocked and continues. This blocking works well for one interface. If a process is waiting on multiple interfaces, it cannot block on just one of them. It has to block on all of them together. Linux has a system call, `select()`, which allows a program to monitor multiple file descriptors simultaneously. To use `select()`, store all the file descriptors to be monitored in a set using the `FD_SET` macro (see (1) and (2) in the code below). Then give the set to the `select()` system call (3), which blocks the process until data is available on one of the file descriptors in the set. Then use the `FD_ISSET` macro to find out which file descriptor has received data. In the following code, `select()` monitors a TUN and a socket file descriptor.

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

### An example: using `telnet` in your VPN

To help you fully understand how packets from an application flow to their destination through `miniVPN`, picture the complete packet flow when a user runs `telnet 10.0.20.100` on a host, which is point A of a host-to-gateway VPN. The other end of the VPN is a gateway, point B, connected to the `10.0.20.0/24` network, where the `telnet` server `10.0.20.100` is. SEED's two figures show the flow from the `telnet` client to the server, and back. The steps of the first are:

1. The data of the packet starts from the `telnet` program.
2. The kernel constructs an IP packet, with the destination IP address `10.0.20.100`.
3. The kernel needs to decide which network interface the packet is routed through: `eth1` or `tun0`. You need to set up your routing table correctly for the kernel to pick `tun0`. Once the decision is made, the kernel sets the source IP address of the packet using the IP address of the network interface, which is `10.0.4.1`.
4. The packet reaches your VPN program (point A) through the virtual interface `tun0`, then it is encrypted, and then it is sent back to the kernel through a UDP port (not through the `tun0` interface). This is because the sample VPN program uses UDP for its tunnel.
5. The kernel treats the encrypted IP packet as UDP data, constructs a new IP packet, and puts the entire encrypted IP packet as its UDP payload. The new IP's destination address is the other end of the tunnel (decided by your VPN program); in SEED's figure it is `128.230.208.97`.
6. You need to set up your routing table correctly, so the new packet is routed through the interface `eth1`; the source IP address of this new packet is therefore `209.164.131.32`.
7. The packet flows through the Internet, with the original `telnet` packet entirely encrypted and carried in the payload of the packet. This is why it is called a tunnel.
8. The packet reaches your gateway `128.230.208.97` through its interface `eth1`.
9. The kernel gives the UDP payload (the encrypted IP packet) to the VPN program (point B), which is waiting for UDP data, through the UDP port.
10. The VPN program decrypts the payload, and feeds the decrypted payload, which is the original `telnet` packet, back to the kernel through the virtual network interface `tun0`.
11. Since it comes through a network interface, the kernel treats it as an IP packet, looks at its destination IP address, and decides where to route it. The destination IP address of this packet is `10.0.20.100`. If your routing table is set up correctly, the packet is routed through `eth2`, the interface that connects to the `10.0.20.0/24` network.
12. The `telnet` packet is delivered to its final destination `10.0.20.100`.

The return path follows the same steps in reverse. (In this lab, a TCP connection with TLS replaces the UDP port in steps 4 to 9, once you finish Task 3.)

> **Differs from SEED:** The Guidelines are SEED's, as part of this last task's page. SEED's section on showing TLS traffic in Wireshark is in Task 3, and the section on getting an IP address from a host name is in Task 4. SEED's `login.c` uses `void main`, which GCC 14 prefers as `int main`; the copy in your folder is fixed. The figures are left out. In your own hosts, the addresses are `client` `10.9.0.5`, `server` `10.9.0.11` and `192.168.60.11`, and `host-v` `192.168.60.5`.
