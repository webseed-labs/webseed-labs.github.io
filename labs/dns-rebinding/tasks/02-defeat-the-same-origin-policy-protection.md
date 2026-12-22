From the previous task, it seems impossible to set the thermostat's temperature from the attacker's page, due to the browser's same-origin policy protection. The objective of this task is to defeat such a protection, so we can set the temperature from this page.

The main idea for defeating the same origin protection comes from the fact that the policy enforcement is based on the host name, not on the IP address, so as long as we use `www.attacker32.com` in the URL, we are complying with the SOP policy, but that does not mean we are restricted to communicate with the `www.attacker32.com` web server.

Before the user's browser sends out requests to `www.attacker32.com`, it first needs to know the IP address of `www.attacker32.com`. A DNS request will be sent out from the user's machine. If the IP address is not cached at the local DNS server, a DNS request will eventually be sent to `attacker32.com`'s nameserver, which is controlled by the attacker. Therefore, the attacker can decide what to put in the response.

### Step 1: Modify the JavaScript code

On the attacker's web server, the JavaScript code running inside the `www.attacker32.com/change` page is stored in the following file: `~/lab/volumes/rebind_server/templates/js/change.js`. Since this page comes from the `www.attacker32.com` server, according to the same-origin policy, it can only interact with the same server. Therefore, we need to change the first line of the code from `http://www.seediot32.com` to the following (`nano` is installed):

```
let url_prefix = 'http://www.attacker32.com'
```

After making the change, reload the page in Firefox, and click the button again. Do you still see the error message in the web console? Please explain your observation.

> **Differs from SEED:** The file is `~/lab/volumes/rebind_server/templates/js/change.js` on this machine (SEED's container has it at `/app/rebind_server/templates/js/change.js`), and there is no container to restart: the attacker's web server sends the file as it is on the disk at each request. Reload the page without Firefox's cache (Ctrl+Shift+R) to be sure Firefox asks for it again. **Check** asks the attacker's web server for `/js/change.js` and passes when its `url_prefix` is `http://www.attacker32.com`.

### Step 2: Conduct the DNS rebinding

Our JavaScript code sends requests to `www.attacker32.com`, i.e., the requests will come back to the Attacker's web server. That is not what we want; we want the requests to go to the IoT server. This can be achieved using the DNS rebinding technique. We first map `www.attacker32.com` to the IP address of the attacker's web server, so the user can get the actual page from `http://www.attacker32.com/change`. Before we click on the button on the page, we remap the `www.attacker32.com` hostname to the IP address of the IoT server, so the request triggered by the button will go to the IoT server. That is exactly what we want.

To change the DNS mapping, students can modify the `zone_attacker32.com` file inside attacker's nameserver container. The zone file can be found in the `/etc/bind` folder. The following shows the content of the zone file. The first entry is the default Time-To-Live (`TTL`) value (seconds) for the response, specifying how long the response can stay in the DNS cache. This value may need to be modified. The following is the content of the zone file:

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

After making the changes to the zone file, run the following command to ask the nameserver to reload the revised zone data.

```
root@attacker-ns:~# rndc reload attacker32.com
```

Because of the tasks conducted previously, the DNS mapping for the `www.attacker32.com` has already been cached by the local DNS server, it will not expire until the TTL has passed. To shorten the waiting, students are allowed to clean out the cache using the following command (on the local DNS server). However, this can only be conducted before the attack starts. Once the attack starts, students are not allowed to touch the local DNS server.

```
root@local-dns:~# rndc flush
```

If both steps in this task are done correctly, clicking the button on the `change` page from `www.attacker32.com` should be able to change the thermostat's temperature successfully. Please provide evidence in your report to demonstrate your success.

> **Differs from SEED:** Edit the zone file in the `attacker-ns` tab (`nano /etc/bind/zone_attacker32.com`), and run `rndc flush` in the `local-dns` tab. The handout's own copy of the zone file has other addresses (`1000` and `10.9.0.22` and `.21`, from an older setup); the one above is the file the attacker's nameserver has here, as in SEED's container. Your edits stay when the lab restarts. Step 2 has no Check of its own: Task 3's Check plays a user who visits the attacker's page.
