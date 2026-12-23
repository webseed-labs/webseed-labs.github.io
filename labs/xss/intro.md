### The sites

Elgg runs on this machine at `10.9.0.5`, and its MySQL database at `10.9.0.6`. Both are already running. Elgg's URL is:

```
http://www.seed-server.com
```

The CSP sites of Task 7 run at `10.9.0.5` too: `www.example32a.com`, `www.example32b.com`, `www.example32c.com`, `www.example60.com` and `www.example70.com`. `/etc/hosts` already maps all six names to `10.9.0.5`, as SEED's DNS setup asks:

```
10.9.0.5        www.seed-server.com
10.9.0.5        www.example32a.com
10.9.0.5        www.example32b.com
10.9.0.5        www.example32c.com
10.9.0.5        www.example60.com
10.9.0.5        www.example70.com
```

### Your machine

This machine is also the attacker's machine, `10.9.0.1`: commands you type in the `seed@VM` tab run there. Open another terminal with **+**, for example to keep a listener running in one and type commands in the other. `curl` is installed too.

The sites' files are on this machine: Elgg is in `/var/www/elgg`, and the CSP sites are in `/var/www/csp`. Edit them with `sudo`. PHP uses a changed file within two seconds. After you change Apache's configuration, restart Apache with `sudo apache2ctl graceful`.

`~/lab` holds copies of SEED's files: `elgg.sql`, the database, and `apache_csp.conf` and `csp/`, the CSP sites' configuration and pages.

### Firefox

Firefox is in the Browser tab, and its home page is Elgg. To inspect HTTP requests and debug JavaScript, use Firefox's own Developer Tools, as SEED recommends: the Preparation task shows how. Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which also locks a few settings.

### MySQL database

The database keeps its data when you stop the lab and come back to it. Run `mysql` in the `seed@VM` tab. If you want to start again from a clean database, load SEED's database again (this logs everyone out):

```
$ mysql -u root -pdees elgg_seed < ~/lab/elgg.sql
```

### User accounts

We have created several user accounts on the Elgg server; the user names and passwords are:

| User name | Password |
|---|---|
| admin | seedelgg |
| alice | seedalice |
| boby | seedboby |
| charlie | seedcharlie |
| samy | seedsamy |

You are the attacker, Samy: put your code in Samy's profile. The Checks play the victims, Alice and Boby.

### The Checks

Tasks 1 to 7 have a Check button. Each Check of Tasks 1 to 6 logs a victim in and opens a profile in a hidden tab of your Firefox, with its own cookies: your own tabs and logins are left alone. It takes 10 to 20 seconds; Check 6, whose two visits take longer, takes two runs about a minute apart (the first one says so). Check 7 opens the CSP sites in a hidden tab, without logging in.

Checks 4 to 6 first undo the change they look for (a friendship; a profile, which they empty), so an earlier attack does not count, and only a change made from the Check's own visit does. While one of them runs (or Check 6's visits), do not use Elgg: if anyone else uses it meanwhile (for example, saves a profile), the Check cannot tell what its visit did, and fails. To tell, the lab logs every request to its sites, with the cookies it came with, as soon as it arrives, in logs only root can read.

The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED runs Elgg and the database in two Docker containers. Here they run on this machine, with the containers' addresses: there is nothing to build or start, and no container to get a shell on. The database is MariaDB 11.8, not MySQL 8.0. Elgg is SEED's Elgg 3.3.3 with SEED's changes, but it runs on PHP 8.4, not 7.4, with three small fixes to Elgg's and its database library's code that PHP 8.4 needs; you see the same site. SEED's VM has the "HTTP Header Live" add-on; here the machine has no Internet, so no add-on can be installed. SEED does not log the requests; WebSeed does, for the Checks. The Check buttons are an extra: SEED has none.
