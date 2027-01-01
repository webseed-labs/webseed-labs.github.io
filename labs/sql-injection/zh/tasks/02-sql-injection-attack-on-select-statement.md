SQL 注入让攻击者能通过 Web 应用运行自己的 SQL 语句，这些语句叫作恶意载荷。攻击者可以用它们窃取数据库里的信息，甚至修改数据库。`www.seed-server.com` 的登录页面“Employee Profile Login”要求输入用户名和密码，这样只有知道自己密码的员工才能登录。在这个任务里，你要在不知道任何人密码的情况下登录。

> **Note:** 登录页面就是 Firefox 的主页，在“浏览器”标签页里。

`/var/www/SQL_Injection` 里的 `unsafe_home.php` 这样验证用户：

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

这条查询从 `credential` 表中选出员工信息，比如 id、name、salary 和 ssn。它用到两个变量。`input_uname` 保存用户在 username 字段里输入的内容，`hashed_pwd` 保存用户所输密码的 `sha1` 哈希。如果有一条记录两者都匹配，用户就登录成功，并得到这个员工的信息。如果没有，登录就失败。[一个字符串里的代码和数据](#concepts-code-and-data-in-one-string)解释了这里会出什么问题。

### 指南：测试你的 SQL 注入字符串

在真实的应用里，你很难看出注入字符串有没有语法错误，因为服务器通常不返回这类错误消息。所以先在 MySQL 控制台（任务 1）里试一试。从 PHP 代码里复制 SQL 语句，比如这一条：

```sql
SELECT * from credential
WHERE name='$name' and password='$pwd';
```

把 `$name` 换成你的注入字符串，然后运行它。这样，在真正发动攻击之前，你就能构造出没有语法错误的注入字符串。

### 任务 2.1：从网页发动 SQL 注入攻击

在登录页面上以管理员身份登录，看到所有员工的信息。你知道管理员的账户名是 `admin`，但不知道密码。想好在 `Username` 和 `Password` 字段里输入什么。

> **Questions:** 数据库用你的输入执行了什么查询？为什么它让你登录了？

### 任务 2.2：从命令行发动 SQL 注入攻击

不用网页，改用 `curl` 这样能发送 HTTP 请求的命令行工具，重复任务 2.1。把 URL 和它的参数放在单引号之间。否则 shell 会解释分隔参数的特殊字符（比如 `&`），改变命令的含义。在 `seed@VM` 标签页里，下面这条命令给应用发送一个 GET 请求，带两个参数 `username` 和 `Password`：

```
$ curl 'www.seed-server.com/unsafe_home.php?username=alice&Password=11'
```

把 `username` 和 `Password` 字段里的特殊字符编码，否则它们可能改变请求的含义：单引号是 `%27`，`#` 是 `%23`。这个任务确实需要这种编码。

### 任务 2.3：附加一条新的 SQL 语句

上面两种攻击只能窃取信息。能通过同一个漏洞修改数据库就更好了。一种思路是把一条 SQL 语句变成两条，第二条是更新或删除语句。在 SQL 里，分号（`;`）分隔两条语句。试着通过登录页面运行两条 SQL 语句。

有一种防御措施会挡住你。从 SEED 教材或互联网上查出它是什么。

> **Questions:** 这种防御措施是什么？它怎样挡住第二条语句？

> **Differs from SEED:** SEED 给出了登录页面的截图；WebSeed 省掉了它，因为页面本身就在“浏览器”标签页里。错误消息来自 MariaDB，不是 MySQL：它们写的是“check the manual that corresponds to your MariaDB server version”。SEED 的指南给出了一个注入字符串示例；WebSeed 省掉了它。

> **Check:** 检查读取本实验的登录页面日志。只要登录页面用一个不是 Admin 的密码以 Admin 身份登录过，检查就通过，无论是从 Firefox（任务 2.1）还是从 `curl`（任务 2.2）。任务 2.3 没有检查。
