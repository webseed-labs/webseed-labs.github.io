UPDATE 语句里的 SQL 注入危害更大，因为攻击者可以修改数据库。应用的 Edit Profile 页面让已登录的员工更新自己的昵称、电子邮件、地址、电话号码和密码。保存时，`/var/www/SQL_Injection` 里的 `unsafe_edit_backend.php` 会运行这条 UPDATE 查询：

```php
$hashed_pwd = sha1($input_pwd);
$sql = "UPDATE credential SET
	nickname='$input_nickname',
	email='$input_email',
	address='$input_address',
	Password='$hashed_pwd',
	PhoneNumber='$input_phonenumber'
	WHERE ID=$id;";
$conn->query($sql);
```

Edit Profile 页面（Alice 登录后是“Alice's Profile Edit”）有 NickName、Email、Address、Phone Number 和 Password 这几个字段，还有一个 Save 按钮。

> **Note:** 登录之后，Edit Profile 页面就在“浏览器”标签页里。

### 任务 3.1：修改你自己的工资

Edit Profile 页面不允许员工修改工资。你是心怀不满的员工 Alice：你的老板 Boby 今年没给你涨工资。以 Alice 的身份登录（密码 `seedalice`），通过 Edit Profile 页面的 SQL 注入漏洞给自己涨工资。你知道工资存在名为 `salary` 的列里。

### 任务 3.2：修改别人的工资

现在惩罚 Boby：把他的工资降到 1 美元。

### 任务 3.3：修改别人的密码

你还是不满，于是把 Boby 的密码改成一个你知道的密码。然后用新密码登录他的账户。数据库保存的是每个密码的哈希，不是密码本身：`unsafe_edit_backend.php` 用 SHA1 哈希函数生成它。

> **Questions:** 在每个子任务里，你的输入进入的是查询的某一个字段。它是怎样改动另一列，或者另一个员工的那一行的？

> **Differs from SEED:** SEED 给出了 Edit Profile 页面的截图；WebSeed 省掉了它，因为页面本身就在“浏览器”标签页里。SEED 的文字有一处把文件夹写成 `/var/www/SQLInjection`；实际是 `/var/www/SQL_Injection`。

> **Check:** 检查读取本实验的 Edit Profile 页面和登录页面日志。它把每个子任务显示为已完成或尚未完成，三个都完成时通过。它只算已登录员工向 Edit Profile 页面发出的请求所做的修改：你自己的工资改了（3.1）；由 Boby 以外的人把 Boby 的工资改成 1（3.2），并改了 Boby 的密码（3.3）。对于 3.3，之后还必须有人用新密码以 Boby 的身份登录。只用 `mysql` 做的修改不算。
