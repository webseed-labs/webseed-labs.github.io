### Background: IoT

The target is an IoT device behind a firewall, which cannot be reached directly from outside. The goal is to get an inside user to run your JavaScript code, so that a DNS rebinding attack can interact with the device.

Many IoT devices have a simple built-in web server, so users can interact with them through web APIs. A firewall typically keeps them from being reached directly from outside, so many do not implement strong authentication. If attackers find a way to interact with them, they can easily compromise their security.

A simple web server emulates such a vulnerable IoT device, which sets the room temperature. It serves two APIs: `password` and `temperature`. To set the temperature, send an HTTP request to the `temperature` API with two pieces of data: the target temperature value and a password. The password is a secret that changes periodically, but the `password` API gives it out. So to set the temperature, first get the password, then attach it to the `temperature` request.

The password is not for authentication: it defeats Cross-Site Request Forgery (CSRF) attacks. Without it, a simple CSRF attack would do, with no need for the more sophisticated DNS rebinding attack. For simplicity, SEED hardcoded the password; in real systems, it would be regenerated periodically.

### The networks and machines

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

### The name servers

On this machine, the name servers' files are in `/srv/local-dns` and `/srv/attacker-ns`; each tab sees its own as `/etc/bind`. Your edits to the zone files stay across restarts of the lab; **Reset lab** puts SEED's back. The local DNS server keeps no cache across restarts of the lab.

### The web servers

**The attacker's web server** runs SEED's Flask application from your copy of SEED's `Labsetup/volumes/rebind_server`, in `~/lab/volumes/rebind_server` (that is, `/home/seed/lab/volumes/rebind_server`), where SEED's container mounts it at `/app/rebind_server`. Its output is in `/var/log/seed/attacker-www.log`. **The IoT server** runs SEED's `rebind_iot` application, read-only in `/opt/seed/lab/lib/rebind_iot`.

### The user machine

The user machine is already configured as SEED's "Configure the User VM" asks:

- Step 0 and Step 1: Firefox's DNS over HTTPS is off, and its DNS caching time (`network.dnsCacheExpiration`) is 10 seconds. Firefox is set this way each time it starts.
- Step 2: `/etc/hosts` has the IoT server's name, and no entry that contains `attacker32.com`:

  ```
  192.168.60.80  www.seedIoT32.com
  ```

- Step 3: the local DNS server is the only `nameserver` in `/etc/resolv.conf`:

  ```
  nameserver 10.9.0.53
  ```

Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which blocks add-ons (none can be installed) and locks a few settings.

### Testing the lab setup

Use the `dig` command to get the IP addresses of `www.attacker32.com` and `ns.attacker32.com`. They should be `10.9.0.180` and `10.9.0.153`.

```
$ dig www.attacker32.com
$ dig ns.attacker32.com
```

Open these URLs in Firefox: they show the thermostat and the attacker's website. On the thermostat, you can change the temperature setting by dragging the sliding bar.

```
http://www.seedIoT32.com
http://www.attacker32.com
```

### The Checks

Task 2 and Task 3 have a **Check** button. Task 2's asks the attacker's web server for `/js/change.js`. Task 3's plays the user who visits the attacker's website: a hidden tab of your Firefox (not in the tab strip), with its own cookies and no proxy, opens `http://www.attacker32.com/`; it is described in Task 3. To tell the victim's requests from any other, the IoT server writes each POST, and each request for a name that is not its own, to a log only root can read, and its reply to each of them carries a header, `X-WebSeed-Request`.

The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** There are no containers: every machine runs here, and the `local-dns` and `attacker-ns` tabs are their shells. SEED's router is left out: it only connects the home network to the outside (with NAT) and blocks the outside from the IoT device, which no task needs; so this machine is on both networks, and the attacker's machines cannot reach the IoT device at all. SEED's Steps 0 to 3 are done for you (above). The name servers are BIND 9.20. The servers are SEED's Flask applications on Debian's Flask 3.1, unchanged; the IoT server's request log and its `X-WebSeed-Request` header are WebSeed's, for the Checks. The Check buttons are an extra: SEED has none.
