In Task 2 only the victim sees their cookies. Now your script sends them to the attacker, in an HTTP request to the attacker's machine, `10.9.0.1`.

One way: have the script insert an `<img>` tag whose `src` attribute points to the attacker's machine. The browser tries to load the image from that URL, and so sends an HTTP GET request there. Send the cookies to port 5555.

1. In the `seed@VM` tab, start a TCP server on port 5555 with `netcat` (`nc`). It prints whatever a client sends it:

   ```
   $ nc -lknv 5555
   ```

   `-l` makes `nc` listen for an incoming connection instead of opening one to a remote host. `-k` makes it listen for another when a connection ends. `-nv` makes its output more verbose.

2. Change your script so that it sends the viewer's cookies to your server, and save it in Samy's profile.

> **Note:** The attacker's machine, `10.9.0.1`, is this machine: open another terminal with **+** for other commands while `nc` runs. `nc` never answers the browser, so a page that loads an image from it keeps loading until you stop `nc` (Ctrl+C); until then, that page's `onload` handlers do not run.

> **Questions:** What could the attacker do with the cookie `nc` prints? See [Cookies and sessions](#concepts-cookies-and-sessions).

> **Differs from SEED:** SEED's handout shows the JavaScript program for this task; WebSeed leaves the code out.

> **Check:** the Check logs in as Alice in a hidden tab of your Firefox, opens Samy's profile, and watches port 5555 at `10.9.0.1` during that visit. It passes when a request there carries Alice's Elgg session cookie. Your `nc` can keep running: it sees the request as usual. If nothing listens on port 5555, the Check listens there itself during the visit.
