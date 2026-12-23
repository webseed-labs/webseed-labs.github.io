The objective of this task is to get familiar with SQL commands by playing with the provided database. The data used by our web application is stored in a MySQL database at `10.9.0.6`. We have created a database called `sqllab_users`, which contains a table called `credential`. The table stores the personal information (for example eid, password, salary and ssn) of every employee. In this task, you need to play with the database to get familiar with SQL queries.

Use the `mysql` client program in the `seed@VM` tab to interact with the database. The user name is `root` and the password is `dees`.

```
$ mysql -u root -pdees
```

After login, you can create a new database or load an existing one. As we have already created the `sqllab_users` database for you, you just need to load this existing database using the `use` command. To show what tables are there in the `sqllab_users` database, you can use the `show tables` command to print out all the tables of the selected database.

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

After running the commands above, you need to use a SQL command to print all the profile information of the employee Alice. Please provide the screenshot of your results.

> **Note:** For your report, a screenshot of the terminal works, and Export also saves the terminal's text.

> **Differs from SEED:** SEED gets a shell on the MySQL container; here there is no container, and you run `mysql` on this machine. MariaDB's prompt is `MariaDB [(none)]>`, and `MariaDB [sqllab_users]>` after `use`, where SEED shows `mysql>`.
