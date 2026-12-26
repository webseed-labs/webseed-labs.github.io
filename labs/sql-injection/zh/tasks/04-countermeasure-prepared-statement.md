SQL 注入的根源是没能把代码和数据分开。程序（比如一个 PHP 程序）在构造 SQL 语句时，知道哪部分是数据、哪部分是代码。语句一到数据库，这条边界就没了，SQL 解释器划出的边界可能和开发者划的不一样。修复办法是让服务器端代码和数据库看到相同的边界。最安全的办法是使用*预处理语句*。

要理解它怎样工作，先看数据库怎样处理一条查询。它分两步执行查询：编译和执行。

- 编译从解析和规范化开始，检查查询的语法和语义。
- 接着编译查询：SELECT、FROM、UPDATE 这样的关键字变成机器能理解的形式。查询就是在这一步被解释的。
- 在查询优化中，数据库考虑执行查询的几种方案，选出最好的一种。它把方案存进缓存：缓存里已有的查询再次到来时，就跳过解析、编译和优化。
- 编译好的查询接着进入执行阶段，在那里运行。

预处理语句经过编译，成为一条预编译的查询，数据的位置是空的占位符。要运行它，程序提供数据，这些数据跳过编译：它们直接插进预编译的查询，送到执行引擎。所以，即使数据里有 SQL 代码，这些代码也永远不会被编译。它只是数据的一部分，没有特殊含义。预处理语句就是这样阻止 SQL 注入的。

下面这段带 SELECT 语句的 PHP 代码容易受到 SQL 注入：

```php
$sql = "SELECT name, local, gender
        FROM USER_TABLE
        WHERE id = $id AND password ='$pwd' ";
$result = $conn->query($sql)
```

把它改写成预处理语句：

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

程序分两步把语句发给数据库。prepare 这一步只发送代码：SQL 语句，数据的位置用问号（`?`）代替。然后 `bind_param()` 发送数据，数据库只把它们当作数据，绝不当作代码，并把它们绑定到问号上。`bind_param()` 的第一个参数 `"is"` 给出参数的类型：`"i"` 表示 `$id` 是整数，`"s"` 表示 `$pwd` 是字符串。

### 任务

为了简单，SEED 在 `defense` 文件夹里做了一个更小的程序。它的页面看起来像应用的登录页面，用户名和密码正确时显示员工的信息。它把你输入的内容发给服务器程序 `getinfo.php`，后者运行 `unsafe.php`。`unsafe.php` 里的 SQL 查询容易受到 SQL 注入。

1. 在“浏览器”标签页里打开这个页面：

   ```
   URL: http://www.seed-server.com/defense/
   ```

2. 在它上面试一试你在任务 2.1 里用的注入字符串。
3. 把 `unsafe.php` 里的 SQL 查询改写成预处理语句，让程序能抵御 SQL 注入攻击。`unsafe.php` 在 `/var/www/SQL_Injection/defense` 里。在 `seed@VM` 标签页里用 `sudo` 在那里编辑它，比如：

   ```
   $ sudo nano /var/www/SQL_Injection/defense/unsafe.php
   ```

   `~/lab/Code/defense/unsafe.php` 里有原文件的副本。

4. 再试一次你的注入字符串。

> **Questions:** 现在页面对你的注入字符串显示了什么？为什么？

> **Note:** PHP 在 2 秒内就会用上改过的文件，所以不用重启任何东西。`nano` 和 `vi` 都已安装。停止实验后，你的修改会保留。

> **Differs from SEED:** SEED 在实验的配置文件夹里编辑 `unsafe.php` 并重新构建容器，或者在运行中的容器里编辑它。这里你用 `sudo` 编辑 `/var/www/SQL_Injection/defense` 里的那一份，不用重新构建，也不用复制。SEED 建议用 `apt install` 安装别的编辑器；这台机器不能上网，所以 `apt install` 用不了。

> **Check:** 检查会临时往数据库里加一个员工，密码和名字都是编造的。名字里有一个引号和其他特殊字符，因为 O'Neil 这样的真实名字里就有引号。当 `http://www.seed-server.com/defense/` 在密码正确时显示这个员工的信息、在密码错误时什么也不显示，检查就通过。SEED 的 `unsafe.php` 通不过，因为引号会破坏它的查询。检查结束时会删除这个员工。检查运行期间不要编辑 `unsafe.php`。
