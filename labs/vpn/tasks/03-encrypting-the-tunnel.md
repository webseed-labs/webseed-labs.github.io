Your tunnel carries packets, but it does not protect them. In this task you secure it with TLS; only a secured tunnel is a VPN tunnel.

A secure tunnel needs two things. Confidentiality: what goes through the tunnel is encrypted. Integrity: no one can tamper with the traffic in the tunnel, or replay it, which a Message Authentication Code (MAC) ensures. The Transport Layer Security protocol (TLS) gives you both: see [TLS for the tunnel](#concepts-tls-for-the-tunnel).

1. TLS is usually built on top of TCP. SEED's sample VPN client and server use UDP, so if yours do too, first replace the UDP channel in your code with a TCP channel. TCP carries a stream of bytes, not packets: one `read()` can return half a packet, or two packets together. The receiver must know where each packet ends, so send each packet's length before it, for example in two bytes.
2. Try WebSeed's small TLS server and client, `tlsserver.c` and `tlsclient.c`, and read them: they show the OpenSSL calls you need. A TLS server must have a certificate and its private key. The second command makes a pair for testing, and Task 4 replaces it. In the `seed@VM` tab:

   ```
   $ cd ~/lab/volumes
   $ openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=test" -keyout server.key -out server.crt
   $ gcc -o tlsserver tlsserver.c -lssl -lcrypto
   $ gcc -o tlsclient tlsclient.c -lssl -lcrypto
   ```

   Run `./tlsserver` in the `server` tab, then `./tlsclient 10.9.0.11` in the `client` tab.
3. Set up a TLS session between the two ends of your tunnel, and send the tunnel's packets through it. Write the TLS part yourself with OpenSSL (`gcc ... -lssl -lcrypto`). [OpenSSL's manual](https://docs.openssl.org/3.5/man3/) describes each call. Chapter 25 of the SEED book, *Computer & Internet Security: A Hands-on Approach, 2nd Edition*, explains a sample TLS client and server (`tlsclient` and `tlsserver`).
4. Capture the traffic inside the tunnel, and see that it is encrypted: run `sudo tcpdump -i seednet -n -X` in the `seed@VM` tab, or use `-w` to save a capture. The `seed@VM` tab can sniff the whole `10.9.0.0/24` network through the `seednet` bridge.

A traffic analyser identifies TLS/SSL traffic by port number: it knows `443` is the default port for HTTPS, but your VPN server listens on a different, non-standard port. SEED's steps for adding your port in Wireshark, and for decrypting the traffic with the server's private key, are for Wireshark. `tcpdump` shows packets as they are, and does not decrypt them.

> **Questions:** In your capture, which parts of each packet can you still read, and which look random? What can someone on `seednet` still learn about your tunnel?

> **Differs from SEED:** SEED's sample `tlsclient` and `tlsserver` are not in its repository, so they are not here; the programs with these names in your folder are WebSeed's.
 SEED shows the traffic in Wireshark.

> **Check:** Check 03 does the same ping as Check 02 and passes only if the tunnel's traffic on `seednet` between `10.9.0.5` and `10.9.0.11` is TLS. It captures every IP packet on `seednet` while a ping with a random pad pattern and size crosses the tunnel. It passes if all of the following hold. Every packet between the two machines is TCP, and no ICMP echo packet crosses `seednet`. The data of the TCP connection is a sequence of TLS records (the handshake does not need to be in the capture, because your tunnel is already up). The pattern of the ping and the address `192.168.60.5` appear in no packet on `seednet`. The bytes of the application-data records look random, in both directions. A tunnel that sends the packets in the clear, even behind TLS-looking headers, does not pass. Leave your client and server running, and do not run your own `ping` until the Check finishes.
