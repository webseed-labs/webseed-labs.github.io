The fundamental problem of the SQL injection vulnerability is the failure to separate code from data. When constructing a SQL statement, the program (for example a PHP program) knows which part is data and which part is code. Unfortunately, when the SQL statement is sent to the database, the boundary has disappeared; the boundaries that the SQL interpreter sees may be different from the original boundaries that were set by the developers. To solve this problem, it is important to ensure that the view of the boundaries is consistent in the server-side code and in the database. The most secure way is to use a *prepared statement*.

To understand how a prepared statement prevents SQL injection, we need to understand what happens when the SQL server receives a query. A query is executed in two steps, compilation and execution. In the compilation step, queries first go through the parsing and normalization phase, where a query is checked against the syntax and semantics. The next phase is the compilation phase, where keywords (for example SELECT, FROM, UPDATE) are converted into a format understandable to machines. Basically, in this phase, the query is interpreted. In the query optimization phase, a number of different plans are considered to execute the query, out of which the best optimized plan is chosen. The chosen plan is stored in the cache, so whenever the next query comes in, it will be checked against the content in the cache; if it is already present in the cache, the parsing, compilation and query optimization phases will be skipped. The compiled query is then passed to the execution phase, where it is actually executed.

A prepared statement comes into the picture after the compilation but before the execution step. A prepared statement will go through the compilation step, and be turned into a pre-compiled query with empty placeholders for data. To run this pre-compiled query, data need to be provided, but these data will not go through the compilation step; instead, they are plugged directly into the pre-compiled query, and are sent to the execution engine. Therefore, even if there is SQL code inside the data, without going through the compilation step, the code will be simply treated as part of the data, without any special meaning. This is how a prepared statement prevents SQL injection attacks.

Here is an example of how to write a prepared statement in PHP. We use a SELECT statement in the following example. We show how to use a prepared statement to rewrite the code that is vulnerable to SQL injection attacks.

```php
$sql = "SELECT name, local, gender
        FROM USER_TABLE
        WHERE id = $id AND password ='$pwd' ";
$result = $conn->query($sql)
```

The above code is vulnerable to SQL injection attacks. It can be rewritten to the following:

```php
$stmt = $conn->prepare("SELECT name, local, gender
                        FROM USER_TABLE
                        WHERE id = ? and password = ? ");
// Bind parameters to the query
$stmt->bind_param("is", $id, $pwd);
$stmt->execute();
$stmt->bind_result($bind_name, $bind_local, $bind_gender);
$stmt->fetch();
```

Using the prepared statement mechanism, we divide the process of sending a SQL statement to the database into two steps. The first step is to only send the code part, that is, a SQL statement without the actual data. This is the prepare step. As we can see from the above code snippet, the actual data are replaced by question marks (`?`). After this step, we then send the data to the database using `bind_param()`. The database will treat everything sent in this step only as data, not as code anymore. It binds the data to the corresponding question marks of the prepared statement. In the `bind_param()` method, the first argument `"is"` indicates the types of the parameters: `"i"` means that the data in `$id` has the integer type, and `"s"` means that the data in `$pwd` has the string type.

### Task

In this task, we will use the prepared statement mechanism to fix the SQL injection vulnerabilities. For the sake of simplicity, we created a simplified program inside the `defense` folder. We will make changes to the files in this folder. If you point your browser to the following URL, you will see a page similar to the login page of the web application. This page allows you to query an employee's information, but you need to provide the correct user name and password.

```
URL: http://www.seed-server.com/defense/
```

The data typed in this page will be sent to the server program `getinfo.php`, which invokes a program called `unsafe.php`. The SQL query inside this PHP program is vulnerable to SQL injection attacks. Your job is to modify the SQL query in `unsafe.php` using the prepared statement, so the program can defeat SQL injection attacks.

The `unsafe.php` program is in `/var/www/SQL_Injection/defense`. Edit it there with `sudo`, for example:

```
$ sudo nano /var/www/SQL_Injection/defense/unsafe.php
```

A copy of the original is in `~/lab/Code/defense/unsafe.php`.

> **Note:** PHP uses the changed file within two seconds, so there is nothing to restart. `nano` and `vi` are installed. Your edit stays when you stop the lab.

> **Differs from SEED:** SEED edits `unsafe.php` in the lab setup folder and rebuilds the container, or edits it inside the running container. Here you edit the one in `/var/www/SQL_Injection/defense` with `sudo`; there is nothing to rebuild or copy. SEED suggests `apt install` for another editor; the machine has no Internet, so `apt install` does not work.

> **Check:** the Check adds an employee to the database for a moment, with a made-up password and a made-up name that has a quote and other special characters in it, as real names such as O'Neil have quotes. It passes when `http://www.seed-server.com/defense/` shows that employee's information for the right password, and none for a wrong one. SEED's `unsafe.php` fails it, because the quote breaks its query. The Check removes the employee when it ends. Do not edit `unsafe.php` while it runs.
