攻击能成功，是因为服务器把密钥和消息连起来做哈希，以此生成 MAC。现在修复服务器：让它改用计算 MAC 的标准方法 HMAC，并想清楚攻击为什么因此失败。

1. 在 `~/lab/image_flask/app/www/lab.py` 里修改 `verify_mac()` 函数，让它用 Python 的 `hmac` 模块计算 MAC，这个文件已经导入了它。给定密钥和消息（都是字符串），下面的代码计算 HMAC。用它替换现在给 `real_mac` 赋值的那条语句，缩进与前后的行保持一致：

   ```python
   real_mac = hmac.new(bytearray(key.encode('utf-8')),
                msg=message.encode('utf-8', 'surrogateescape'),
                digestmod=hashlib.sha256).hexdigest()
   ```

2. 重启服务器，让它运行你的新代码：

   ```
   $ sudo restart-server
   ```

3. 重做任务 1：发送列出文件的请求，用 HMAC 作为它的 MAC。下面的程序用密钥 `123456` 计算 HMAC。把 `key` 和 `message` 设为你的请求的密钥和参数（任务 1 里的 `R`），再用 `python3` 运行它。可以保存为 `mac.py`，但不要叫 `hmac.py`，否则 `import hmac` 导入的就是你自己的文件：

   ```python
   #!/bin/env python3

   import hmac
   import hashlib

   key='123456'
   message='lstcmd=1'
   mac = hmac.new(bytearray(key.encode('utf-8')),
                  msg=message.encode('utf-8', 'surrogateescape'),
                  digestmod=hashlib.sha256).hexdigest()
   print(mac)
   ```

> **Note:** `restart-server` 用你改过的代码重启这台机器上的服务器。如果代码有错，它会打印出错误。有些错误要等请求到来时 Python 才会发现：这时 `curl` 显示 `Internal Server Error`，用 `tail /var/log/seed/hashlen-server.log` 可以看到哪里出了错。

> **Questions:** 一个恶意请求用长度扩展追加了额外的命令。客户端和服务器使用 HMAC 时，它为什么通不过 MAC 检查？把你的答案和 [HMAC](#concepts-hmac) 对照一下。

> **Differs from SEED:** SEED 停止容器，重建后再启动。这里你运行 `sudo restart-server`。

> **Check:** 检查用 `LabHome/key.txt` 里的第一个密钥，自己向运行中的服务器发两个请求。服务器拒绝 MAC 为 `sha256(key:message)` 的那个，并接受 MAC 为消息的 HMAC-SHA256 的那个，检查就通过。如果检查失败，确认你在编辑后运行了 `sudo restart-server`。
