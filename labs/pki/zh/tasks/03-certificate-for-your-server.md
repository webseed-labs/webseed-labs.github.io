CSR 需要 CA 的签名才能成为证书。在现实中，CSR 通常发给可信的 CA 签名；在这个实验里，由你自己的 CA 签名。

1. 让 CA 复制备用名称。出于安全考虑，`openssl.cnf` 的默认设置不允许 `openssl ca` 命令把扩展字段从请求复制到证书。要启用它，在你的配置文件副本里取消注释这一行：

   ```
   # Extension copying option: use with caution.
   copy_extensions = copy
   ```

2. 用 CA 的 `ca.crt` 和 `ca.key`，把证书签名请求（`server.csr`）变成 X509 证书（`server.crt`）：

   ```
   openssl ca -config myCA_openssl.cnf -policy policy_anything \
              -md sha256 -days 3650 \
              -in server.csr -out server.crt -batch \
              -cert ca.crt -keyfile ca.key
   ```

   `myCA_openssl.cnf` 是你在任务 1 中从 `/usr/lib/ssl/openssl.cnf` 复制并修改过的配置文件。这条命令使用其中的 `policy_anything` 策略。它不是默认策略：默认策略更严格，要求请求中的部分主体信息与 CA 证书中的一致。`policy_anything` 正如其名，不强制任何匹配规则。

3. 打印证书解码后的内容，检查备用名称是否包含在内：

   ```
   openssl x509 -in server.crt -text -noout
   ```

> **Questions:** 为什么复制扩展可能默认是关闭的？如果 CA 把它签署的任何请求中的每个扩展都复制过去，可能会出什么问题？

> **Check:** 当 `~/lab` 下名为 `server.crt` 的文件能用你自己 CA 的 `ca.crt`（任务 1）验证通过，并且它的主体备用名称中至少有三个 DNS 名称时，检查通过。
