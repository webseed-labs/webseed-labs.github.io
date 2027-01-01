Linux 把从物理来源收集到的随机数据保存在一个随机池里。有两个设备把这些随机性变成伪随机数：`/dev/random` 和 `/dev/urandom`，它们的行为不同。在 SEED 的讲义里，`/dev/random` 是一个阻塞设备。它每给出一个随机数，池里的熵就会减少；熵降到零时，`/dev/random` 会阻塞，直到获得足够的随机性。这里你要观察 `/dev/random` 在这台机器上的行为。

1. 在一个终端里，像任务 3 那样，用 `watch -n .1 cat /proc/sys/kernel/random/entropy_avail` 观察熵。
2. 在另一个终端里（用 **+** 打开一个），用 `cat` 不断从 `/dev/random` 读取伪随机数，并用管道交给 `hexdump`，让输出更好看：

   ```
   $ cat /dev/random | hexdump
   ```

3. 观察两个终端一段时间，什么也不要输入。SEED 接着要你移动鼠标，看看有没有变化；这台机器没有鼠标。
4. 用 Ctrl+C 停止 `cat`。

> **Note:** 这台机器的内核比 SEED 讲义描述的更新（“与 SEED 的不同”一节说明了区别）。内核的手册页 [`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html) 描述了现在的行为。

> **Questions:**
>
> - `cat` 和熵的估计值有什么表现？为什么和讲义不同？
> - 一台服务器的内核较旧，`/dev/random` 会在熵耗尽时阻塞。这台服务器用 `/dev/random` 为每个客户端生成随机的会话密钥。你怎样对它发起拒绝服务（DoS）攻击？
> - 同样的攻击在这台机器上行得通吗？为什么？

> **Differs from SEED:** 讲义描述的是 `/dev/random` 在较旧内核里的行为。从 Linux 5.6 起，`/dev/random` 只在内核启动后、第一次收集到足够的随机性之前阻塞。这台机器的内核比它更新，所以你看到的现象和讲义不同。`random(4)` 描述了现在的行为。
