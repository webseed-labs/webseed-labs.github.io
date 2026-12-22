The objective of this lab is two-fold: (1) demonstrate how the DNS rebinding attack works, and (2) help students gain the first-hand experience on how to use the DNS rebinding technique to attack IoT devices. In the setup, we have a simulated IoT device, which can be controlled through a web interface (this is typical for many IoT devices). Many IoT devices do not have a strong protection mechanism, if attackers can directly interact with them, they can easily compromise these devices.

The IoT device simulated in this lab is a thermostat, which controls the room temperature. To successfully set the temperature, the client needs to be able to interact with the IoT server. Since the IoT device is behind the firewall, outside machines cannot interact with the IoT device, and will therefore not be able to control the thermostat. To defeat the firewall protection, the attacking code must get into the internal network first. This is not difficult. Any time when a user from the internal network visits the attacker's website, the attacker's code (JavaScript code) actually runs from the user's browser, and therefore runs inside the protected internal network. However, due to the sandbox protection implemented by browsers, the attacker's code still cannot interact with the IoT device, even though it is now inside the internal network.

The objective of this lab is to use the DNS rebinding attack to circumvent the sandbox protection, so the JavaScript code from the attacker can successfully get the essential information from the IoT device and then use the information to set the temperature of the thermostat to a dangerously high value. This lab covers the following topics:

- DNS server setup
- DNS rebinding attack
- Attacks on IoT devices
- Same Origin Policy

**Readings and videos.** Detailed coverage of the DNS protocol and attacks can be found in Chapter 18 of the SEED Book, *Computer & Internet Security: A Hands-on Approach*, 2nd Edition, by Wenliang Du, and in Section 7 of the SEED Lecture *Internet Security: A Hands-on Approach*.

## Background: IoT

Our attack target is an IoT device behind the firewall. We cannot directly access this IoT device from outside. Our goal is to get an inside user to run our JavaScript code, so we can use the DNS rebinding attack to interact with the IoT device.

Many IoT devices have a simple built-in web server, so users can interact with these devices via web APIs. Typically, these IoT devices are protected by a firewall, they cannot be accessed directly from outside. Due to this type of protection, many IoT devices do not implement a strong authentication mechanism. If attackers can find ways to interact with them, they can easily compromise its security.

We emulate such a vulnerable IoT device using a simple web server, which serves two APIs: `password` and `temperature`. The IoT device can set the room temperature. To do that, we need to send out an HTTP request to the server's `temperature` API; the request should include two pieces of data: the target temperature value and a password. The password is a secret that changes periodically, but it can be fetched using the `password` API. Therefore, to successfully set the temperature, users needs to first get the password, and then attach the password in the `temperature` API.

The password is not meant for the authentication purpose; it is used to defeat the Cross-Site Request Forgery (CSRF) attack. Without this protection, a simple CSRF attack is sufficient; there is no need to use the more sophisticated DNS rebinding attack. For the sake of simplicity, we hardcoded the password; in real systems, the password will be re-generated periodically.

## Lab environment

SEED's lab has two networks. The home network (`192.168.60.0/24`) simulates a typical network at home: the user machine and the IoT device are on it, protected by a firewall on a router. The outside network (`10.9.0.0/24`) simulates the outside world: the local DNS server, and the attacker's nameserver and web server. The attacker owns the `attacker32.com` domain, which is hosted by the attacker's nameserver. The web server hosts a malicious website used for the attack.

Everything already runs, here on this machine:

| Machine | Address | What it is | Tab |
|---|---|---|---|
| The user machine (this machine) | `10.9.0.1`, `192.168.60.1` | SEED's user VM: Firefox (the Browser tab) and your shell | `seed@VM` |
| `local-dns` | `10.9.0.53` | The local DNS server (BIND). It forwards `attacker32.com` to the attacker's nameserver. | `local-dns` |
| `attacker-ns` | `10.9.0.153` | The attacker's nameserver (BIND), with the zone `attacker32.com` | `attacker-ns` |
| `attacker-www` | `10.9.0.180` | The attacker's web server, `www.attacker32.com` | |
| `iot` | `192.168.60.80` | The IoT device's web server, `www.seedIoT32.com` | |

`seedhosts` lists them. The `local-dns` and `attacker-ns` tabs are root shells on those machines; each sees its server's configuration in `/etc/bind`, as in SEED's containers.

**The attacker's web server** runs SEED's Flask application from your copy of SEED's `Labsetup/volumes/rebind_server`, in `~/lab/volumes/rebind_server` (that is, `/home/seed/lab/volumes/rebind_server`), where SEED's container mounts it at `/app/rebind_server`. Its output is in `/var/log/seed/attacker-www.log`. **The IoT server** runs SEED's `rebind_iot` application, read-only in `/opt/seed/lab/lib/rebind_iot`.

**The user machine** is already configured as SEED's "Configure the User VM" asks:

- Step 0 and Step 1: Firefox's DNS over HTTPS is off, and its DNS caching time (`network.dnsCacheExpiration`) is 10 seconds. Firefox is set this way each time it starts.
- Step 2: `/etc/hosts` has the IoT server's name, and no entry that contains `attacker32.com`:

  ```
  192.168.60.80  www.seedIoT32.com
  ```

- Step 3: the local DNS server is the only `nameserver` in `/etc/resolv.conf`:

  ```
  nameserver 10.9.0.53
  ```

**Testing the lab setup.** Use the `dig` command to get the IP address of `www.attacker32.com` and `ns.attacker32.com`. You should get `10.9.0.180` and `10.9.0.153`, respectively.

```
$ dig www.attacker32.com
$ dig ns.attacker32.com
```

Point the browser to the following URLs, and you should see the thermostat and the attacker's website. We can also change the temperature setting by dragging the sliding bar. Please provide screenshots in your lab report.

```
http://www.seedIoT32.com
http://www.attacker32.com
```

## The Checks

Task 2 and Task 3 have a **Check** button. Task 2's asks the attacker's web server for `/js/change.js`. Task 3's plays the user who visits the attacker's website: a hidden tab of your Firefox (not in the tab strip), with its own cookies and no proxy, opens `http://www.attacker32.com/`; it is described in Task 3. To tell the victim's requests from any other, the IoT server writes each POST, and each request for a name that is not its own, to a log only root can read, and its reply to each of them carries a header, `X-WebSeed-Request`.

> **Differs from SEED:** There are no containers: every machine runs here, and the `local-dns` and `attacker-ns` tabs are their shells. SEED's router is left out: it only connects the home network to the outside (with NAT) and blocks the outside from the IoT device, which no task needs; so this machine is on both networks, and the attacker's machines cannot reach the IoT device at all. SEED's Steps 0 to 3 are done for you (above). The name servers are BIND 9.20; their files are in `/srv/local-dns` and `/srv/attacker-ns` (each tab sees its own as `/etc/bind`), and the local DNS server keeps no cache across restarts of the lab. Your edits to the zone files stay across restarts; **Reset lab** puts SEED's back. The servers are SEED's Flask applications on Debian's Flask 3.1, unchanged. Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which blocks add-ons (none can be installed) and locks a few settings.
