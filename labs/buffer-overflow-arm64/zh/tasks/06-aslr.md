到目前为止，地址空间布局随机化（ASLR）一直是关闭的（[防御措施](#concepts-countermeasures)）。

1. 打开 ASLR。这个改动影响所有服务器，因为它们共用这台机器的内核：

   ```
   $ sudo /sbin/sysctl -w kernel.randomize_va_space=2
   ```

2. 给第 1 级和第 3 级服务器各发几次 hello 消息，看看它们日志里的地址。
3. 做其他任务之前，再把它关掉：

   ```
   $ sudo /sbin/sysctl -w kernel.randomize_va_space=0
   ```

> **Note:** 重启实验也会关闭 ASLR。

> **Questions:** 每发一次 hello，地址有什么变化？ASLR 为什么让缓冲区溢出攻击更难？
