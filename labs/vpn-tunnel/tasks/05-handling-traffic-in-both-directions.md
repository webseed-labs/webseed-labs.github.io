Now one direction of your tunnel is complete: you can send packets from Host U to Host V via the tunnel. If you look at a `tcpdump` trace on Host V, you see that Host V sent out the response, but the packet gets dropped somewhere. This is because the tunnel is only one-directional. You need to set up the other direction, so returning traffic can be tunnelled back to Host U.

To achieve that, your TUN client and server programs need to read data from two interfaces, the TUN interface and the socket interface. All these interfaces are represented by file descriptors, so you need to monitor them to see whether there is data coming from them. One way is to keep polling them, and see whether there is data on each. The performance of this approach is undesirable, because the process keeps running in an idle loop when there is no data. Another way is to read from an interface. By default, read is blocking: the process is suspended if there is no data. When data becomes available, the process is unblocked, and its execution continues. This way, it does not waste CPU time when there is no data.

The read-based blocking mechanism works well for one interface. If a process is waiting on multiple interfaces, it cannot block on just one of them. It has to block on all of them altogether. Linux has a system call called `select()`, which allows a program to monitor multiple file descriptors simultaneously. To use `select()`, you store all the file descriptors to be monitored in a set, and give the set to `select()`, which blocks the process until data is available on one of the file descriptors in the set. You can then check which file descriptor has received data. In the following Python code snippet, `select()` monitors a TUN and a socket file descriptor.

```python
# We assume that sock and tun file descriptors have already been created.

while True:
  # this will block until at least one interface is ready
  ready, _, _ = select.select([sock, tun], [], [])

  for fd in ready:
    if fd is sock:
       data, (ip, port) = sock.recvfrom(2048)
       pkt = IP(data)
       print("From socket <==: {} --> {}".format(pkt.src, pkt.dst))
       ... (code needs to be added by students) ...

    if fd is tun:
       packet = os.read(tun, 2048)
       pkt = IP(packet)
       print("From tun    ==>: {} --> {}".format(pkt.src, pkt.dst))
       ... (code needs to be added by students) ...
```

Use this code to replace the `while` loop in your TUN client and server programs. The code is incomplete; you are expected to complete it.

**Testing.** Once this is done, you should be able to communicate with Host V from Host U, and the VPN tunnel (unencrypted) is complete. Show your `tcpdump` proof using `ping` and `telnet` commands (`telnet 192.168.60.5`, login `seed`, password `dees`). In your proof, point out how your packets flow.

> **Differs from SEED:** SEED asks for a Wireshark trace; here you use `tcpdump`.

> **Check:** The Check passes when `client` gets host1's telnet login prompt on port 23 and `host1` shows that same connection as established, and the route to `192.168.60.5` on `client` leaves through a TUN interface. The Check answers the server's telnet option requests as a minimal client would. While it runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass. Run your client and server first. The Check looks for the connection from `client` itself at `host1`, so your tunnel must carry the packets unchanged, with no address or port translation, as SEED's design does.
