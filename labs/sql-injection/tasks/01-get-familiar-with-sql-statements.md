Before you attack the web application, get to know its data with a few SQL queries. It keeps its data in the MySQL database at `10.9.0.6`, in a database called `sqllab_users`. Its table `credential` holds the personal information of every employee, such as eid, password, salary and ssn. If SQL is new to you, read [SQL basics](#concepts-sql-basics) first.

1. In the `seed@VM` tab, log in to the database with the `mysql` client, as user `root` with password `dees`:

   ```
   $ mysql -u root -pdees
   ```

2. Select the `sqllab_users` database, which SEED has already made, with the `use` command. Then list its tables with `show tables`:

   ```
   mysql> use sqllab_users;
   Database changed
   mysql> show tables;
   +------------------------+
   | Tables_in_sqllab_users |
   +------------------------+
   | credential             |
   +------------------------+
   ```

3. With one SQL command, print all the profile information of the employee Alice.

> **Differs from SEED:** SEED gets a shell on the MySQL container; here there is no container, and you run `mysql` on this machine. MariaDB's prompt is `MariaDB [(none)]>`, and `MariaDB [sqllab_users]>` after `use`, where SEED shows `mysql>`.
