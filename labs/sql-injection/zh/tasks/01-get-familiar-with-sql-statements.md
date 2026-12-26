攻击 Web 应用之前，先用几条 SQL 查询熟悉一下它的数据。它的数据存在 `10.9.0.6` 上的 MySQL 数据库里，库名是 `sqllab_users`。其中的 `credential` 表保存每个员工的个人信息，比如 eid、password、salary 和 ssn。如果你没接触过 SQL，先读 [SQL 基础](#concepts-sql-basics)。

1. 在 `seed@VM` 标签页里，用 `mysql` 客户端登录数据库，用户 `root`，密码 `dees`：

   ```
   $ mysql -u root -pdees
   ```

2. 用 `use` 命令选择 `sqllab_users` 数据库（SEED 已经建好了它），再用 `show tables` 列出它的表：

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

3. 用一条 SQL 命令打印出员工 Alice 的全部个人信息。

> **Differs from SEED:** SEED 要进入 MySQL 容器的 shell；这里没有容器，你在这台机器上运行 `mysql`。MariaDB 的提示符是 `MariaDB [(none)]>`，`use` 之后是 `MariaDB [sqllab_users]>`，而 SEED 显示的是 `mysql>`。
