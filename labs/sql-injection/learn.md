SQL injection is a code injection technique that exploits the interface between web applications and database servers. The vulnerability is there when a web application puts users' input into its SQL queries without checking it first. It is one of the most common attacks on web applications.

In this lab you attack a simple employee management web application that makes the mistakes many developers make. You log in as the administrator without the password, from the login page and from the command line. You change salaries and a password through the Edit Profile page. Last, you fix vulnerable code with a prepared statement.

### Web applications and databases

Most web applications keep their data in a database server. When you submit a form, your browser sends its fields to the web server as parameters of an HTTP request: in the URL for a GET request, in the body for a POST. A program on the server, in PHP here, reads them, builds a SQL query and sends it to the database. It turns the rows that come back into a web page.

The database runs each query that arrives on the application's connection, with the rights of the application's account. It does not know which user typed what. The application decides what each user may see or change, and those decisions hold only while users cannot change its queries.

### SQL basics

A relational database holds tables. A table has named columns, and each row is one record. Two statements matter most here:

```sql
SELECT title, year FROM books
  WHERE author = 'Austen';
UPDATE books SET year = 1813
  WHERE id = 42;
```

`SELECT` returns the chosen columns of every row that matches the `WHERE` condition. `UPDATE` changes the named columns in every row that matches. Text values are string literals, between single quotes; numbers need no quotes. In the `mysql` client, a semicolon ends each statement.

### Code and data in one string

A program that builds a query by joining strings mixes code and data. The developer writes the code: the keywords, the column names, the quotes. The user supplies the data that fills the slot between the quotes. The program sends the database one string, which the database parses from scratch. It cannot see where the user's part began or ended.

Ordinary input stays inside its quotes, as one value. But a single quote in the input ends the string literal early, and the database reads whatever follows as SQL. The input has changed the query's structure, not only its values. This is SQL injection.

![The program's query has a slot for input between quotes. Ordinary input fills it as one value. Input holding a quote ends the value early, and the rest is read as SQL.](figures/joined-query.svg "Joined into the query's text, a quote in the input ends the value, and what follows is read as SQL.")

### Prepared statements

The reliable fix keeps code and data apart all the way to the database. With a prepared statement, the program first sends the query with a placeholder, `?`, wherever a value goes. The database parses it and fixes its structure. The program then sends the values on their own, and the database binds each one to its placeholder. A bound value is never parsed as SQL, so a quote in it is just a character.

PHP's `mysqli`, which this lab's code uses, sends the query and the values separately. Some libraries only imitate this, by escaping values into the query's text.

### Other defences

- **Escaping**: mark each special character in the input, such as a quote, so that the database reads it as part of the value. PHP's `mysqli::real_escape_string()` does this. It protects only values inside quotes, and only if no input is missed.
- **Input validation**: check that input has the expected form, such as an ID of digits only.
- **Least privilege**: give the application's database account only the rights it needs, so an injected query can do less.

### Key terms

- **SQL**: the language programs use to read and change data in a relational database.
- **String literal**: a text value in a query, between single quotes.
- **SQL injection**: input that changes the structure of a query a program builds from strings.
- **Prepared statement**: a query sent with placeholders, whose values the database binds later, as data only.
- **Escaping**: marking special characters in input so that the database reads them as part of a value.

### Check yourself

```question
A library site builds `SELECT * FROM books WHERE title = '$title'` from its search box. A reader searches for Charlotte's Web and gets a database error. Why, and what does it tell you about the site?
---
The apostrophe ends the string literal early, so the database reads `s Web'` as SQL, which is not valid. The input changed the query's structure. What a reader does by accident, an attacker can do on purpose.
```

```question
A developer says their login form is safe from SQL injection because it sends a POST request, so users cannot type into the URL. Are they right?
---
No. The method only changes where the parameters travel. Anyone can send the server any parameters with a tool such as `curl`, and the program builds its query from whatever arrives.
```

```question
A shop's code joins a product number into `SELECT * FROM products WHERE id = $id`, with no quotes around it, after escaping every quote in the input. Is it safe?
---
No. Escaping protects only text inside quotes. This input needs no quote to end a value: whatever follows the number is read as SQL. A prepared statement, or a check that the input holds only digits, would stop it.
```

Chapter 12 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers SQL injection in detail.
