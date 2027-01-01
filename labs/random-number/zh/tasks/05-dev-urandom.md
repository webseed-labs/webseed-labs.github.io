`/dev/urandom` 是通往随机池的另一条路，它从不阻塞。两个设备都用池中的随机数据生成伪随机数。在 SEED 讲义描述的较旧内核上，熵不足时，`/dev/random` 会暂停，而 `/dev/urandom` 会继续生成新的数。可以把池里的数据看作种子：有了种子，生成器想生成多少伪随机数都行。这里你要测试 `/dev/urandom` 给出的数，并用它生成一个密钥。

1. 用 `cat` 从 `/dev/urandom` 读取伪随机数：

   ```
   $ cat /dev/urandom | hexdump
   ```

   SEED 问移动鼠标有没有影响；这里没有鼠标，所以只观察它打印的内容。用 Ctrl+C 停止 `cat`。

2. 用 `ent` 衡量这些数的质量，系统已装好它。它的手册说，它“对存放在文件中的字节序列施加各种测试，并报告这些测试的结果”。它的用途很多，其中之一是评估用于加密和统计抽样的伪随机数生成器。从 `/dev/urandom` 取 1 MB 存进一个文件，再对这个文件运行 `ent`：

   ```
   $ head -c 1M /dev/urandom > output.bin
   $ ent output.bin
   ```

   大多数结果旁边，`ent` 也打印了理想值。卡方（chi square）检验看百分比：低于 1 或高于 99，这些字节几乎肯定不是随机的。

3. 生成一个密钥。理论上 `/dev/random` 更安全，但实际上差别不大。`/dev/urandom` 用的种子是随机且不可预测的，而且一有新的随机数据，它就会重新设种子。`/dev/random` 的一个大问题是，它的阻塞可能导致拒绝服务攻击。所以用 `/dev/urandom` 获取随机数。程序只需读取这个设备文件，就像下面这段代码这样：

   ```c
     #define LEN 16  // 128 bits

     unsigned char *key = (unsigned char *) malloc(sizeof(unsigned char)*LEN);
     FILE* random = fopen("/dev/urandom", "r");
     fread(key, sizeof(unsigned char)*LEN, 1, random);
     fclose(random);
   ```

   这段代码在 `~/lab/urandom.c` 中，放在一个 `main()` 里，带有它需要的 `#include` 行。修改它，生成一个 256 位的加密密钥，并打印出来。用 `cd ~/lab && make` 编译，用 `./urandom` 运行。

> **Questions:** `ent` 对 `/dev/urandom` 给出的数报告了什么？这些数的质量好吗？它的哪些结果说明了这一点？

> **Differs from SEED:** SEED 只给出这段代码；WebSeed 把它放进一个带有所需 `#include` 行的 `main()` 里，让它能编译，还加了一个 `Makefile`。SEED 的虚拟机有鼠标；这台机器没有。
