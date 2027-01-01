A tunnel can fail while connections run through it. In this experiment you find out what happens to a TCP connection when the tunnel under it goes away for a while.

1. On Host U, `telnet` to Host V (`telnet 192.168.60.5`, login `seed`, password `dees`).
2. Keep the `telnet` connection alive, and break the VPN tunnel: stop the `tun_client.py` or `tun_server.py` program.
3. Type something in the `telnet` window.
4. Reconnect the VPN tunnel, without waiting too long: run the `./tun_client.py` and `./tun_server.py` programs again, and set up their TUN interfaces and routing. This is where including the configuration commands in the programs makes your life much easier.
5. Watch the `telnet` window once the tunnel is back. Give it up to a minute.


> **Questions:** While the tunnel is down, do you see what you type? Is the TCP connection broken? Once the tunnel is back, what happens to the `telnet` connection, and why?
