SQL injection lets an attacker run SQL statements of their own, called a malicious payload, through a web application. With them, they can steal information from the database, or even change it. The login page of `www.seed-server.com`, "Employee Profile Login", asks for a user name and a password, so that only employees who know their password can log in. In this task you log in without knowing anyone's password.

> **Note:** The login page is Firefox's home page, in the Browser tab.

`unsafe_home.php`, in `/var/www/SQL_Injection`, authenticates users like this:

```php
$input_uname = $_GET['username'];
$input_pwd = $_GET['Password'];
$hashed_pwd = sha1($input_pwd);
...
$sql = "SELECT id, name, eid, salary, birth, ssn, address, email,
               nickname, Password
        FROM credential
        WHERE name= '$input_uname' and Password='$hashed_pwd'";
$result = $conn -> query($sql);

// The following is Pseudo Code
if(id != NULL) {
  if(name=='admin') {
     return All employees information;
  } else if (name !=NULL){
    return employee information;
  }
} else {
  Authentication Fails;
}
```

The query selects employee information, such as id, name, salary and ssn, from the `credential` table. It uses two variables. `input_uname` holds what the user typed in the username field, and `hashed_pwd` holds the `sha1` hash of the password they typed. If a record matches both, the user is logged in and given that employee's information. If none does, the login fails. [Code and data in one string](#concepts-code-and-data-in-one-string) explains what can go wrong.

### Guideline: test your SQL injection string

In real applications it can be hard to see whether your injection string has a syntax error, because servers usually do not return such error messages. So try it in the MySQL console (Task 1) first. Copy the SQL statement from the PHP code, such as this one:

```sql
SELECT * from credential
WHERE name='$name' and password='$pwd';
```

Replace `$name` with your injection string, and run it. This helps you build an injection string without syntax errors before the real attack.

### Task 2.1: SQL Injection Attack from webpage

From the login page, log in as the administrator, so that you see the information of all the employees. You know the administrator's account name, `admin`, but not the password. Decide what to type in the `Username` and `Password` fields.

> **Questions:** What query did the database run with your input? Why did it log you in?

### Task 2.2: SQL Injection Attack from command line

Repeat Task 2.1 without the webpage, with a command-line tool such as `curl`, which sends HTTP requests. Put the URL and its parameters between single quotes. Otherwise the shell interprets the special characters that separate parameters, such as `&`, and changes the meaning of the command. In the `seed@VM` tab, this sends the application a GET request with two parameters, `username` and `Password`:

```
$ curl 'www.seed-server.com/unsafe_home.php?username=alice&Password=11'
```

Encode any special characters in the `username` and `Password` fields, or they can change the meaning of your request: a single quote is `%27`, and a space is `%20`. In this task you do need this encoding.

### Task 2.3: Append a new SQL statement

The two attacks above only steal information. It would be better to change the database through the same hole. One idea is to turn one SQL statement into two, the second an update or delete statement. In SQL, a semicolon (`;`) separates two statements. Try to run two SQL statements through the login page.

A countermeasure stops you. Find out what it is, from the SEED book or the Internet.

> **Questions:** What is the countermeasure, and how does it stop the second statement?

> **Differs from SEED:** SEED shows a picture of the login page; WebSeed leaves it out, since the page itself is in the Browser tab. Error messages come from MariaDB, not MySQL: they say "check the manual that corresponds to your MariaDB server version". SEED's guideline gives an example injection string; WebSeed leaves it out.

> **Check:** the Check reads the lab's log of the login page. It passes once the login page has logged in as Admin with a password that is not Admin's, from Firefox (Task 2.1) or from `curl` (Task 2.2). Task 2.3 has no Check.
