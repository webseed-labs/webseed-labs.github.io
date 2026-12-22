Cross-site scripting (XSS) is a type of vulnerability commonly found in web applications. This vulnerability makes it possible for attackers to inject malicious code (for example JavaScript programs) into a victim's web browser. Using this malicious code, attackers can steal a victim's credentials, such as session cookies. The access control policies (that is, the same origin policy) employed by browsers to protect those credentials can be bypassed by exploiting XSS vulnerabilities.

To demonstrate what attackers can do by exploiting XSS vulnerabilities, we have set up a web application named Elgg. Elgg is a very popular open-source web application for social networks, and it has implemented a number of countermeasures to remedy the XSS threat. To demonstrate how XSS attacks work, we have commented out these countermeasures in Elgg in our installation, intentionally making Elgg vulnerable to XSS attacks. Without the countermeasures, users can post any arbitrary message, including JavaScript programs, to the user profiles.

In this lab, you exploit this vulnerability to launch an XSS attack on the modified Elgg, in a way that is similar to what Samy Kamkar did to MySpace in 2005 through the notorious Samy worm. The ultimate goal of this attack is to spread an XSS worm among the users, such that whoever views an infected user profile will be infected, and whoever is infected will add you (the attacker) to their friend list. The lab covers cross-site scripting, XSS worms and self-propagation, session cookies, HTTP GET and POST requests, JavaScript and Ajax, and Content Security Policy (CSP). Chapter 10 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the XSS attack in detail.

## Lab environment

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

This machine is also the attacker's machine, `10.9.0.1`: commands you type in the `seed@VM` tab run there. Firefox is in the Browser tab, and its home page is Elgg. `curl` is installed too.

**MySQL database.** The database keeps its data when you stop the lab and come back to it. If you want to start again from a clean database, load SEED's database again (this logs everyone out):

```
$ mysql -u root -pdees elgg_seed < ~/lab/elgg.sql
```

**User accounts.** We have created several user accounts on the Elgg server; the user names and passwords are:

| User name | Password |
|---|---|
| admin | seedelgg |
| alice | seedalice |
| boby | seedboby |
| charlie | seedcharlie |
| samy | seedsamy |

You are the attacker, Samy: put your code in Samy's profile. The Checks play the victims, Alice and Boby.

**The Checks.** Each Check of Tasks 1 to 6 logs a victim in and opens a profile in a hidden tab of your Firefox, with its own cookies: your own tabs and logins are left alone. It takes 10 to 20 seconds; Check 6, whose two visits take longer, takes two runs about a minute apart (the first one says so). Checks 4 to 6 first undo the change they look for (a friendship; a profile, which they empty), so an earlier attack does not count, and only a change made from the Check's own visit does. While one of them runs (or Check 6's visits), do not use Elgg: if anyone else uses it meanwhile (for example, saves a profile), the Check cannot tell what its visit did, and fails.

> **Differs from SEED:** SEED runs Elgg and the database in two Docker containers. Here they run on this machine, with the containers' addresses, and there is nothing to build or start. There is no container to get a shell on: run `mysql` in the `seed@VM` tab. The database is MariaDB 11.8, not MySQL 8.0. Elgg is SEED's Elgg 3.3.3 with SEED's changes, but it runs on PHP 8.4, not 7.4, with three small fixes to Elgg's and its database library's code that PHP 8.4 needs; you see the same site. Edit the site's files with `sudo`; PHP uses a changed file within two seconds, and you restart Apache with `sudo apache2ctl graceful`. The attacker's machine, `10.9.0.1`, is this machine too, so you run the attacker's listener in the `seed@VM` tab (open another terminal with **+**). There is no "HTTP Header Live" add-on: the machine has no Internet, so no add-on can be installed. Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which also locks a few settings. Firefox's own Developer Tools do the same job, as SEED recommends. WebSeed logs every request to the lab's sites, with the cookies it came with, as soon as it arrives, in logs only root can read, for the Checks. The Check buttons are an extra: SEED has none.
