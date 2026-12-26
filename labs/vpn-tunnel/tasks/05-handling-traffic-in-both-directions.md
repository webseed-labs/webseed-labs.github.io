One direction of your tunnel now works: packets go from Host U to Host V through it. A `tcpdump` trace on Host V shows that Host V sends out its replies, but they are dropped somewhere, because the tunnel carries packets one way only. In this task you add the other direction, so that the return traffic is tunnelled back to Host U.

For that, your client and server programs must each read from two interfaces: the TUN interface and the socket. Both are file descriptors, and each program must watch them to see when data comes from either.

- It could keep polling them, to see whether each has data. That performs badly: the process runs in an idle loop when no data comes.
- It could read from one. By default, read blocks: the process is suspended until data comes, then it continues. This way it wastes no CPU time while there is no data.

Blocking on a read works well for one interface. A process waiting on several cannot block on just one of them: it has to block on all of them together. Linux's `select()` system call lets a program watch several file descriptors at once. Give `select()` the set of file descriptors to watch, and it blocks the process until one of them has data. Then check which one received data. In this Python code, `select()` watches a TUN and a socket file descriptor:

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

1. Replace the `while` loop in both your TUN client and your TUN server with this code.
2. The code is incomplete: write the code for each line that says `(code needs to be added by students)`.
3. Run your client and server, and test the tunnel from Host U with `ping 192.168.60.5`, and with `telnet 192.168.60.5` (login `seed`, password `dees`).
4. Capture the packets with `tcpdump` while you test.

Once both work, your VPN tunnel (unencrypted) is complete.

> **Questions:** Follow one ping request and its reply in your capture. Which interfaces and programs does each pass through, on which machines?

> **Differs from SEED:** SEED asks for a Wireshark trace; here you use `tcpdump`.

> **Check:** The Check passes when `client` gets host1's telnet login prompt on port 23 and `host1` shows that same connection as established, and the route to `192.168.60.5` on `client` leaves through a TUN interface. The Check answers the server's telnet option requests as a minimal client would. While it runs, `router` drops packets it would forward directly between `10.9.0.0/24` and `192.168.60.0/24`, so a plain route does not pass. Run your client and server first. The Check looks for the connection from `client` itself at `host1`, so your tunnel must carry the packets unchanged, with no address or port translation, as SEED's design does.
