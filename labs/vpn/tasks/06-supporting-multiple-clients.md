In the real world, one VPN server often serves several clients at the same time, each with its own VPN tunnel and its own TLS session. In this task you make your `miniVPN` server do that (see [Serving several clients](#concepts-serving-several-clients)).

In a typical design, the VPN server process (the parent process) creates a child process for each tunnel. Packets then flow two ways:

- From a tunnel: the tunnel's child process gets the packet and writes it to the TUN interface. This is the same with one client or many.
- To a tunnel: a packet from the private network arrives at the TUN interface, and the parent process gets it. The parent must then work out which tunnel the packet goes to. This is the hard direction.

> **Questions:** How can the parent tell which tunnel a packet from the private network belongs to? What must it keep about each client for that?

Once it has chosen a tunnel, the parent sends the packet to that tunnel's child process. This calls for IPC (Inter-Process Communication), and a typical way is a pipe. `pipe.c`, in your folder, shows how to use one: see the Guidelines below.

Each child process must watch its pipe and read any data from it. It must also watch its socket for data, so it watches several interfaces at the same time. The Guidelines below show how, with `select`.

> **Note:** The second client is `client2`, `10.9.0.6`, a root shell like `client`. Checks 02 and 03 still test `client` while a second client is connected.

To build this design:

1. Make the server create a child process for each client that connects.
2. Make the parent pass each packet from the TUN interface, through a pipe, to the child process of the right tunnel. A pipe is a stream of bytes, like a TCP connection, so mark where each packet ends here too.
3. Make each child process watch both its socket and its pipe.
4. Connect from `client` and from `client2`, and reach Host V, `192.168.60.5`, from both while both tunnels are up. Give `client2`'s TUN interface an address of its own, such as `192.168.53.6`.

### Guidelines

These are SEED's notes for Tasks 2 to 6.
 The sample programs are in `~/lab/volumes`.

#### Authentication using the shadow file

This program, `login.c`, authenticates a user with the account information in the shadow file. It gets the user's account information, including the hashed password, with `getspnam()`. Then it hashes the given password with `crypt()`, and checks whether the result matches the hash from the shadow file. If it does, the user name and the password match, and the authentication succeeds.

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

Compile it, and run it with a user name and a password. Reading the shadow file needs root privilege. This program links with `-lcrypt`, and your TLS programs with `-lcrypto`: `crypt` and `crypto` are two different libraries, not a typo.

```
$ gcc login.c -lcrypt
$ sudo ./a.out seed dees
```

#### Inter-process communication using a pipe

This program, `pipe.c`, shows how a parent process sends data to its child process through a pipe. The parent creates the pipe with `pipe()` at (1). A pipe has two ends: the input end's file descriptor is `fd[0]`, and the output end's is `fd[1]`. Then `fork()` spawns a child process, and both processes have the pipe's file descriptors. They could send data either way through it. Here only the parent sends, so the parent closes the input end, `fd[0]`, and the child closes the output end, `fd[1]`. That leaves a one-way pipe from the parent to the child. The parent writes to `fd[1]` to send data (2), and the child reads from `fd[0]` to receive it (3).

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

#### Using `select` to monitor multiple input interfaces

Your VPN program watches several interfaces: the TUN interface, the socket, and sometimes a pipe. Each is a file descriptor, and the program must see when data comes from any of them.

- It could keep polling them, to see whether each has data. That performs badly: the process runs in an idle loop when no data comes.
- It could read from one. By default `read` blocks: the process is suspended until data comes, then it continues. That works for one interface, but a process waiting on several cannot block on just one of them. It has to block on all of them together.

Linux's `select()` system call lets a program watch several file descriptors at once. Put the file descriptors to watch in a set with the `FD_SET` macro ((1) and (2) in the code below). Give the set to `select()` (3), which blocks the process until one of them has data. Then the `FD_ISSET` macro tells you which one. In this code, `select()` watches a TUN and a socket file descriptor:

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

#### An example: using `telnet` in your VPN

To see how a packet from an application reaches its destination through `miniVPN`, follow it the whole way. A user runs `telnet 10.0.20.100` on a host, which is point A of a host-to-gateway VPN. The other end of the VPN, point B, is a gateway on the `10.0.20.0/24` network, where the `telnet` server `10.0.20.100` is. SEED's two figures show the flow from the `telnet` client to the server, and back. The steps of the first are:

1. The packet's data starts in the `telnet` program.
2. The kernel builds an IP packet, with the destination IP address `10.0.20.100`.
3. The kernel decides which network interface to route the packet through: `eth1` or `tun0`. Your routing table must make it pick `tun0`. The kernel then sets the packet's source IP address to the interface's address, `10.0.4.1`.
4. The packet reaches your VPN program (point A) through the virtual interface `tun0`. The program encrypts it and sends it back to the kernel through a UDP port, not through `tun0`, because the sample VPN program's tunnel uses UDP.
5. The kernel treats the encrypted IP packet as UDP data. It builds a new IP packet, with the whole encrypted IP packet as its UDP payload. The new packet's destination address is the other end of the tunnel, which your VPN program decides; in SEED's figure it is `128.230.208.97`.
6. Your routing table must route the new packet through the interface `eth1`, so its source IP address is `209.164.131.32`.
7. The packet crosses the Internet, carrying the original `telnet` packet, all encrypted, as its payload. This is why it is called a tunnel.
8. The packet reaches your gateway, `128.230.208.97`, through its interface `eth1`.
9. The kernel gives the UDP payload (the encrypted IP packet), through the UDP port, to the VPN program (point B), which is waiting for UDP data.
10. The VPN program decrypts the payload, the original `telnet` packet, and feeds it back to the kernel through the virtual network interface `tun0`.
11. It came in through a network interface, so the kernel treats it as an IP packet and routes it by its destination IP address, `10.0.20.100`. If your routing table is right, the packet leaves through `eth2`, the interface on the `10.0.20.0/24` network.
12. The `telnet` packet reaches its final destination, `10.0.20.100`.

The return path follows the same steps in reverse. (In this lab, a TCP connection with TLS replaces the UDP port in steps 4 to 9, once you finish Task 3.)

> **Note:** In your own hosts, the addresses are `client` `10.9.0.5`, `server` `10.9.0.11` and `192.168.60.11`, and `host-v` `192.168.60.5`.

> **Differs from SEED:** The Guidelines are SEED's, as part of this last task's page. SEED's section on showing TLS traffic in Wireshark is in Task 3, and the section on getting an IP address from a host name is in Task 4. SEED's `login.c` uses `void main`, which GCC 14 prefers as `int main`; the copy in your folder is fixed. The figures are left out.
