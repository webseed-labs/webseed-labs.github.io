Only authorised users may reach the machines inside a private network, so only they may set up a VPN tunnel with the VPN server. In this task the server checks each user's password before it builds a tunnel.

Here an authorised user is one with a valid account on the VPN server, checked with standard password authentication (see [Authenticating the client](#concepts-authenticating-the-client)). Make your programs do this:

1. When a user tries to set up a tunnel with the VPN server, ask the user for a user name and a password, and send them to the server.
2. On the server, look for a matching record in the shadow file, `/etc/shadow`.
3. If a record matches, the user is authenticated, and the server sets up the tunnel. If none does, the server breaks its connection with the user, and there is no tunnel.

`login.c`, in your folder, shows how to authenticate a user with the shadow file: see the Guidelines at the end of Task 6.

Test both cases: log in with the right password, and with a wrong one.

> **Questions:** Why should the client send the password only after it has checked the server, as in Task 4?

> **Note:** The account to log in with is `seed`, password `dees`, the one that `host-v`'s telnet server also uses.
