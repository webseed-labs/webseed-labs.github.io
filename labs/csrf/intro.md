The objective of this lab is to help you understand the Cross-Site Request Forgery (CSRF) attack. A CSRF attack involves a victim user, a trusted site, and a malicious site. The victim user holds an active session with a trusted site while visiting a malicious site. The malicious site injects an HTTP request for the trusted site into the victim user's session, causing damage.

In this lab, you attack a social networking web application using the CSRF attack. The open-source social networking application is called Elgg. Elgg has countermeasures against CSRF, but we have turned them off for the purpose of this lab. The lab covers the Cross-Site Request Forgery attack, the CSRF countermeasures (secret token and SameSite cookie), HTTP GET and POST requests, and JavaScript and Ajax. Chapter 10 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the CSRF attack in detail.

## Lab environment

We use three websites. The first is the vulnerable Elgg site, `www.seed-server.com`. The second is the attacker's malicious website, `www.attacker32.com`, used for attacking Elgg. The third, `www.example32.com`, is for the defence tasks. All three are already running on this machine:

| Site | Address | What it serves |
|---|---|---|
| `www.seed-server.com` | `10.9.0.5` | Elgg, from `/var/www/elgg` |
| `www.example32.com` | `10.9.0.5` | the defence site, from `/var/www/defense` |
| `www.attacker32.com` | `10.9.0.105` | the attacker's site, from `/home/seed/lab/attacker` |

Elgg's MySQL database is at `10.9.0.6`. `/etc/hosts` already maps the three names, as SEED's DNS setup asks:

```
10.9.0.5        www.seed-server.com
10.9.0.5        www.example32.com
10.9.0.105      www.attacker32.com
```

**The Elgg site.** Apache's configuration for Elgg is SEED's `apache_elgg.conf`; it names the site's URL and the folder of its code:

```
<VirtualHost *:80>
     DocumentRoot /var/www/elgg
     ServerName   www.seed-server.com
     <Directory /var/www/elgg>
          Options FollowSymlinks
          AllowOverride All
          Require all granted
     </Directory>
</VirtualHost>
```

**The attacker's site.** The attacker's website serves the folder `~/lab/attacker` (that is, `/home/seed/lab/attacker`), so the web pages you put in that folder are hosted by the attacker's website at once. We have already placed some code skeletons in it: `addfriend.html` and `editprofile.html` for Tasks 2 and 3, `index.html`, which links to both, and `testing.html` for Task 5.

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

You are the attacker, Samy. The Checks play the victim, Alice.

**The Checks.** Checks 2 and 3 log Alice in to Elgg and open your page on `www.attacker32.com` in a hidden tab of your Firefox, with its own cookies: your own tabs and logins are left alone. Each takes 5 to 15 seconds. They first undo the change they look for (Samy as Alice's friend; Alice's profile, which they empty), so an earlier attack does not count, and only a change made from the Check's own visit does. While one of them runs, do not use Elgg: if anyone else uses it meanwhile (for example, adds a friend), the Check cannot tell what its visit did, and fails. Check 4 sends its own requests to Elgg, as Alice, and puts her profile back afterwards.

> **Differs from SEED:** SEED runs Elgg, the attacker's site and the database in three Docker containers. Here they run on this machine, with the containers' addresses, and there is nothing to build or start. There is no container to get a shell on: run `mysql` in the `seed@VM` tab, and edit Elgg's files with `sudo` (PHP uses a changed file within two seconds; restart Apache with `sudo apache2ctl graceful`). The attacker's site serves `~/lab/attacker`, where SEED mounts its `Labsetup/attacker` folder; it serves the files there as they are (no PHP, and no symbolic links), which is all the tasks need, and it also answers at `http://10.9.0.105/`. One Apache serves all three sites, by name. The database is MariaDB 11.8, not MySQL 8.0. Elgg is SEED's Elgg 3.3.3 with SEED's changes, but it runs on PHP 8.4, not 7.4, with three small fixes to Elgg's and its database library's code that PHP 8.4 needs; you see the same site. Firefox is Firefox ESR 153, set to accept all cookies (Task 2 says why). There is no "HTTP Header Live" add-on: the machine has no Internet, so no add-on can be installed. Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which also locks a few settings. Firefox's own Developer Tools do the same job, as SEED recommends. WebSeed logs every request to the three sites, with the cookies it came with, as soon as it arrives, in logs only root can read, for the Checks. The Check buttons are an extra: SEED has none.
