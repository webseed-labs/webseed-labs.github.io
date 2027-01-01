单靠软件很难生成随机数，所以大多数系统从物理世界获取随机性。这里你要观察 Linux 内核说自己有多少随机性。它从以下来源收集随机性：

```c
   void add_keyboard_randomness(unsigned char scancode);
   void add_mouse_randomness(__u32 mouse_data);
   void add_interrupt_randomness(int irq);
   void add_blkdev_randomness(int major);
```

- 第一个利用按键之间的时间间隔。
- 第二个利用鼠标移动和中断时间。
- 第三个利用中断时间。并不是每种中断都是好的来源：定时器中断是可预测的，所以是差的选择，而磁盘中断要好一些。
- 最后一个测量块设备请求的完成时间。

内核用*熵*衡量随机性。这和信息论里的熵不同：这里它只表示系统此刻有多少比特的随机数。

1. 看看内核现在有多少熵：

   ```
   $ cat /proc/sys/kernel/random/entropy_avail
   ```

2. 观察它的变化。`watch` 会反复运行一个程序，并全屏显示它的输出。下面的命令每 `0.1` 秒运行一次 `cat`：

   ```
   $ watch -n .1 cat /proc/sys/kernel/random/entropy_avail
   ```

3. 让它运行着，同时在另一个终端里做一些操作（用 **+** 打开一个终端）。SEED 建议移动和点击鼠标、输入一些内容、读取一个大文件、访问一个网站。这台机器没有鼠标，也没有互联网，所以试试你能做的那些。
4. 用 Ctrl+C 停止 `watch`。

> **Note:** 这台机器的内核比 SEED 讲义描述的更新（“与 SEED 的不同”一节说明了区别），所以数字不变并不是出了故障。内核的手册页 [`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html) 描述了内核的随机数生成器现在怎样工作。

> **Questions:** `entropy_avail` 显示的是什么数字？有没有哪种操作会改变它？在 SEED 讲义描述的内核上，你预计哪些操作最能提高它？为什么？

> **Differs from SEED:** SEED 的虚拟机有鼠标，也能访问互联网；这台机器两样都没有。它的内核也比 SEED 讲义描述的更新：Linux 5.18 改变了内核计算熵的方式，所以这里 `entropy_avail` 显示的值和讲义不同。内核一旦收集到 256 比特，估计值就停在 256，给出随机数也不会让它下降。`random(4)` 描述了现在的行为。
