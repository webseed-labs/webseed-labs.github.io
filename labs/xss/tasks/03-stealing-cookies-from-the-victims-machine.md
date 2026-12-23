In the previous task, the malicious JavaScript code written by the attacker can print out the user's cookies, but only the user can see the cookies, not the attacker. In this task, the attacker wants the JavaScript code to send the cookies to himself/herself. To achieve this, the malicious JavaScript code needs to send an HTTP request to the attacker, with the cookies appended to the request.

We can do this by having the malicious JavaScript insert an `<img>` tag with its `src` attribute set to the attacker's machine. When the JavaScript inserts the `img` tag, the browser tries to load the image from the URL in the `src` field; this results in an HTTP GET request sent to the attacker's machine. Your JavaScript should send the cookies to port 5555 of the attacker's machine (with IP address `10.9.0.1`), where the attacker has a TCP server listening to the same port.

A commonly used program by attackers is `netcat` (or `nc`), which, if running with the `-l` option, becomes a TCP server that listens for a connection on the specified port. This server program basically prints out whatever is sent by the client and sends to the client whatever is typed by the user running the server. Type the command below to listen on port 5555:

```
$ nc -lknv 5555
```

The `-l` option is used to specify that `nc` should listen for an incoming connection rather than initiate a connection to a remote host. The `-nv` option is used to have `nc` give more verbose output. The `-k` option means when a connection is completed, listen for another one.

> **Note:** The attacker's machine, `10.9.0.1`, is this machine: run `nc` in the `seed@VM` tab, and open another terminal with **+** for other commands. `nc` never answers the browser, so a page that loads an image from it keeps loading until you stop `nc` (Ctrl+C); until then, that page's `onload` handlers do not run.

> **Differs from SEED:** SEED's handout shows the JavaScript program for this task; WebSeed leaves the code out.

> **Check:** the Check logs in as Alice in a hidden tab of your Firefox, opens Samy's profile, and watches port 5555 at `10.9.0.1` during that visit. It passes when a request there carries Alice's Elgg session cookie. Your `nc` can keep running: it sees the request as usual. If nothing listens on port 5555, the Check listens there itself during the visit.
