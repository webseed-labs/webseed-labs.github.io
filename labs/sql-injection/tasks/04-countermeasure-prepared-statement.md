SQL injection comes from a failure to keep code apart from data. While it builds a SQL statement, the program (a PHP program, say) knows which part is data and which is code. Once the statement reaches the database, that boundary is gone, and the SQL interpreter may draw it somewhere else than the developer did. The fix is to make the server-side code and the database see the same boundaries. The most secure way is a *prepared statement*.

To see how one works, look at what the database does with a query. It runs it in two steps, compilation and execution:

- Compilation starts with parsing and normalization, which check the query's syntax and semantics.
- Next the query is compiled: keywords such as SELECT, FROM and UPDATE become a form the machine understands. This is where the query is interpreted.
- In query optimization, the database considers several plans to run the query and picks the best. It keeps the plan in a cache: when a query that is already in the cache comes in again, parsing, compilation and optimization are skipped.
- The compiled query then goes to execution, where it runs.

A prepared statement goes through compilation, and becomes a pre-compiled query with empty placeholders for data. To run it, the program supplies the data, which skip compilation: they are plugged straight into the pre-compiled query and sent to the execution engine. So even if the data hold SQL code, it is never compiled. It is just part of the data, with no special meaning. This is how a prepared statement stops SQL injection.

This PHP code, with a SELECT statement, is open to SQL injection:

```php
$sql = "SELECT name, local, gender
        FROM USER_TABLE
        WHERE id = $id AND password ='$pwd' ";
$result = $conn->query($sql)
```

Here it is rewritten as a prepared statement:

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

The program sends the statement to the database in two steps. The prepare step sends only the code: the SQL statement, with question marks (`?`) in place of the data. Then `bind_param()` sends the data, which the database treats only as data, never as code, and binds to the question marks. The first argument of `bind_param()`, `"is"`, gives the types of the parameters: `"i"` means that `$id` holds an integer, and `"s"` that `$pwd` holds a string.

### Task

For simplicity, SEED made a smaller program, in the `defense` folder. Its page looks like the application's login page, and shows an employee's information when given the right user name and password. It sends what you type to the server program `getinfo.php`, which runs `unsafe.php`. The SQL query in `unsafe.php` is open to SQL injection.

1. Open the page in the Browser tab:

   ```
   URL: http://www.seed-server.com/defense/
   ```

2. Try your injection string from Task 2.1 on it.
3. Rewrite the SQL query in `unsafe.php` as a prepared statement, so that the program defeats SQL injection attacks. `unsafe.php` is in `/var/www/SQL_Injection/defense`. Edit it there with `sudo`, in the `seed@VM` tab, for example:

   ```
   $ sudo nano /var/www/SQL_Injection/defense/unsafe.php
   ```

   A copy of the original is in `~/lab/Code/defense/unsafe.php`.

4. Try your injection string again.

> **Questions:** What does the page show for your injection string now, and why?

> **Note:** PHP uses the changed file within two seconds, so there is nothing to restart. `nano` and `vi` are installed. Your edit stays when you stop the lab.

> **Differs from SEED:** SEED edits `unsafe.php` in the lab setup folder and rebuilds the container, or edits it inside the running container. Here you edit the one in `/var/www/SQL_Injection/defense` with `sudo`; there is nothing to rebuild or copy. SEED suggests `apt install` for another editor; the machine has no Internet, so `apt install` does not work.

> **Check:** the Check adds an employee to the database for a moment, with a made-up password and a made-up name that has a quote and other special characters in it, as real names such as O'Neil have quotes. It passes when `http://www.seed-server.com/defense/` shows that employee's information for the right password, and none for a wrong one. SEED's `unsafe.php` fails it, because the quote breaks its query. The Check removes the employee when it ends. Do not edit `unsafe.php` while it runs.
