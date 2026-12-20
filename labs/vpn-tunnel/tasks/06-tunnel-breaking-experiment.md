On Host U, `telnet` to Host V. While keeping the `telnet` connection alive, break the VPN tunnel by stopping the `tun_client.py` or `tun_server.py` program. Then type something in the `telnet` window. Do you see what you type? What happens to the TCP connection? Is the connection broken?

Now reconnect the VPN tunnel (do not wait for too long). Run the `./tun_client.py` and `./tun_server.py` programs again, and set up their TUN interfaces and routing (this is where you find that including the configuration commands in the programs makes your life much easier). Once the tunnel is re-established, what happens to the `telnet` connection? Describe and explain your observations.

> **Differs from SEED:** This task has no Check.
