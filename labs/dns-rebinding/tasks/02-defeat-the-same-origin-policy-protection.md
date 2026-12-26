Task 1 makes it look impossible to set the thermostat's temperature from the attacker's page: the browser's same-origin policy protection stops it. In this task you defeat that protection.

The idea: the policy goes by host name, not by IP address. As long as the page's requests use `www.attacker32.com` in the URL, they comply with the policy, but they need not reach the `www.attacker32.com` web server.

Before the user's browser sends a request to `www.attacker32.com`, it needs the name's IP address, so the user's machine sends a DNS request. If the local DNS server has not cached the address, the request ends up at `attacker32.com`'s nameserver, which the attacker controls. So the attacker decides the answer.

### Step 1: Modify the JavaScript code

The page `www.attacker32.com/change` comes from the `www.attacker32.com` server, so by the same-origin policy it can only interact with that server. On the attacker's web server, its JavaScript code is in `~/lab/volumes/rebind_server/templates/js/change.js`.

1. Change the first line of the code from `http://www.seediot32.com` to this one (`nano` is installed):

   ```
   let url_prefix = 'http://www.attacker32.com'
   ```

2. Reload the page in Firefox, and click the button again.

> **Questions:** Do you still see the error message in the Web Console? Why?

> **Note:** The attacker's web server sends the file as it is on the disk at each request, so there is nothing to restart. Reload the page without Firefox's cache (Ctrl+Shift+R) to be sure Firefox asks for it again.

> **Differs from SEED:** SEED's container has the file at `/app/rebind_server/templates/js/change.js`, and SEED has you restart the container after the change.

### Step 2: Conduct the DNS rebinding

The code now sends its requests to `www.attacker32.com`, so they come back to the attacker's web server. You want them to go to the IoT server, and DNS rebinding does that ([DNS rebinding](#concepts-dns-rebinding)). First, `www.attacker32.com` maps to the IP address of the attacker's web server, so the user gets the real page from `http://www.attacker32.com/change`. Then, before the button is clicked, you remap the name to the IP address of the IoT server, so the button's request goes there.

The mapping is in the zone file `zone_attacker32.com`, in the `/etc/bind` folder of the attacker's nameserver. Its first entry is the default time to live (`TTL`) of the answers, in seconds: how long an answer can stay in a DNS cache. You may need to change it. The zone file holds:

```
$TTL 3D
@       IN      SOA   ns.attacker32.com. admin.attacker32.com. (
                2008111001
                8H
                2H
                4W
                1D)

@       IN      NS    ns.attacker32.com.

@       IN      A     10.9.0.180
www     IN      A     10.9.0.180
ns      IN      A     10.9.0.153
*       IN      A     10.9.0.100
```

1. Edit the zone file in the `attacker-ns` tab (`nano /etc/bind/zone_attacker32.com`).
2. Ask the nameserver to reload the zone data:

   ```
   root@attacker-ns:~# rndc reload attacker32.com
   ```

3. The local DNS server has already cached the address of `www.attacker32.com` from the earlier tasks, and keeps it until its TTL has passed. To skip the wait, you may empty its cache, in the `local-dns` tab, but only before the attack starts. Once the attack starts, do not touch the local DNS server.

   ```
   root@local-dns:~# rndc flush
   ```

> **Note:** Your edits stay when the lab restarts.

With both steps done, the button on the `change` page from `www.attacker32.com` sets the thermostat's temperature.

> **Questions:** What TTL did you give the answers, and why does it matter? Where does the button's request go now, and why does the browser allow it?

> **Differs from SEED:** The handout's own copy of the zone file has another TTL (`1000`) and other addresses (`10.9.0.22` and `10.9.0.21`), from an older setup; the one above is the file the attacker's nameserver has here, as in SEED's container.

> **Check:** the Check asks the attacker's web server for `/js/change.js` by its address, `10.9.0.180`, whatever `www.attacker32.com` resolves to at the time. It passes when the file sets `url_prefix` to `http://www.attacker32.com`, as Step 1 asks. Step 2 has no Check of its own: Task 3's Check plays a user who visits the attacker's page.
