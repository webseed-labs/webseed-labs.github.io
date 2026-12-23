### The web application

The web application runs on this machine at `10.9.0.5`, and its MySQL database at `10.9.0.6`. Both are already running. The URL of the web application is:

```
http://www.seed-server.com
```

`/etc/hosts` already maps this name to `10.9.0.5`. Firefox is in the Browser tab, and its home page is the application's login page. `curl` is installed too.

Firefox's settings say "Your browser is being managed by your organization": that is WebSeed's policy, which blocks add-ons (none can be installed) and locks a few settings.

### The application's code

The application's code is in `/var/www/SQL_Injection`, as in SEED's container. A copy for reading is in `~/lab/Code` (`/home/seed/lab/Code`).

Edit the application's files with `sudo`. PHP uses a changed file within two seconds; restart Apache with `sudo apache2ctl graceful` only if you change its configuration.

### MySQL database

Run `mysql` in the `seed@VM` tab. The database keeps its data when you stop the lab and come back to it. If you want to start again from a clean database, load SEED's table again:

```
$ mysql -u root -pdees sqllab_users < ~/lab/sqllab_users.sql
```

### About the web application

The web application is a simple employee management application. Employees can view and update their personal information in the database through this web application. There are mainly two roles in this web application: `Administrator` is a privileged role and can manage each individual employee's profile information; `Employee` is a normal role and can view or update their own profile information. The employees are:

| Name | Employee ID | Password | Salary | Birthday | SSN |
|---|---|---|---|---|---|
| Admin | 99999 | seedadmin | 400000 | 3/5 | 43254314 |
| Alice | 10000 | seedalice | 20000 | 9/20 | 10211002 |
| Boby | 20000 | seedboby | 50000 | 4/20 | 10213352 |
| Ryan | 30000 | seedryan | 90000 | 4/10 | 32193525 |
| Samy | 40000 | seedsamy | 40000 | 1/11 | 32111111 |
| Ted | 50000 | seedted | 110000 | 11/3 | 24343244 |

Their nicknames, emails, addresses and phone numbers are empty at the start. This list is SEED's table. Some salaries and SSNs in SEED's database differ from it: the database is what the application shows.

### The Checks

Tasks 2, 3 and 4 have a Check button. The Checks of Tasks 2 and 3 read a log of what the login and Edit Profile pages did. WebSeed keeps that log with a small file that runs before each page of the application, and only the web server and root can read it. For that log, these two pages take one request at a time. If a request is still running after three seconds, the next one does not run, and its page says so. The Check of Task 4 sends its own requests to the page it tests.

The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED runs the web server and the database in two Docker containers. Here they run on this machine, with the containers' addresses: there is nothing to build or start, and no container to get a shell on. The database is MariaDB 11.8, not MySQL 8.0, so its error messages are worded a little differently (they name MariaDB). PHP is 8.4, not 7.4. The small file that WebSeed runs before each page also makes PHP 8.4 report database errors as PHP 7.4 did, so you see SEED's error messages. SEED keeps no log of the pages; WebSeed does, for the Checks. The Check buttons are an extra: SEED has none.
