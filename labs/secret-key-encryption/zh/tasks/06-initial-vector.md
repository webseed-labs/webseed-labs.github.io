多数模式都需要初始向量（IV）。IV 选得不小心，即使用了强的密码算法和模式，加密的数据仍可能不安全。SEED 教材的第 21.5 节详细讲解了这个任务。

### 任务 6.1：IV 实验

在同一个密钥下，IV 绝不能重复使用。用同一段明文做两次加密：（1）用两个不同的 IV；（2）用同一个 IV。

> **Questions:** 两种情况下，密文各有什么异同？为什么 IV 必须唯一？

### 任务 6.2：常见错误：重复使用同一个 IV

你也许会说，只要明文从不重复，重复使用 IV 就是安全的。以输出反馈（OFB）模式为例。攻击者有一段明文 P1 和它的密文 C1。如果 IV 总是同一个，他们能解密别的消息吗？根据下面这些值求出 P2：

```
Plaintext  (P1): This is a known message!
Ciphertext (C1): a469b1c502c1cab966965e50425438e1bb1b5f9037a4c159
Plaintext  (P2): (unknown to you)
Ciphertext (C2): bf73bcd3509299d566c35b5d450337e1bb175f903fafc159
```

> **Questions:** 如果用 CFB（密码反馈）模式代替 OFB，P2 会泄露多少？这个问题只需回答即可。

这是已知明文攻击：攻击者有一段明文和它的密文。会这样泄露更多秘密的方案是不安全的。`sample_code.py` 演示了怎样在 Python 里对 ASCII 字符串和十六进制字符串做异或。读一读它，再用 `./sample_code.py` 运行它。

### 任务 6.3：常见错误：使用可预测的 IV

对许多方案来说，IV 还必须不可预测。Bob 刚发出一条加密消息，Eve 知道它不是 `Yes` 就是 `No`。Eve 能看到密文和 IV，但 AES 很强，所以她分辨不出是哪一个。不过 Bob 用的 IV 是可预测的，Eve 知道下一个 IV 是什么。

好的密码算法还必须经得起选择明文攻击：攻击者能拿到自己任选的明文所对应的密文。Eve 给 Bob 任何明文，Bob 都会加密，每次用一个新的 IV，但他的 IV 是可预测的。构造一条消息，让 Bob 加密它，再根据结果判断 Bob 的消息是 Yes 还是 No。

一个加密预言机扮演 Bob，使用 CBC 模式的 128 位 AES 和任务 4 里的填充。在第二个终端标签页 `seed@VM (2)` 里和它交互：

```
$ nc 10.9.0.80 3000
Bob's secret message is either "Yes" or "No", without quotations.
Bob's ciphertex: 54601f27c6605da997865f62765117ce
The IV used    : d27d724f59a84d9b61c0f2883efa7bbc

Next IV        : d34c739f59a84d9b61c0f2883efa7bbc
Your plaintext : 11223344aabbccdd
Your ciphertext: 05291d3169b2921f08fe34449ddc3611

Next IV        : cd9f1ee659a84d9b61c0f2883efa7bbc
Your plaintext : <your input>
```

预言机显示下一个 IV 后，会要你输入一段十六进制的明文，用那个 IV 加密它，再打印密文。IV 每次都变，但变化可以预测；为了让任务简单些，预言机把它打印了出来。按 Ctrl+C 退出；Ctrl+D 不能结束会话。

延伸阅读：<https://defuse.ca/cbcmodeiv.htm>。IV 要满足什么条件，取决于具体的方案。只要每次加密都用好的随机数生成器产生一个新 IV，让攻击者无法预测，你就是安全的。

> **Differs from SEED:** SEED 在容器里运行预言机，你要在做这个任务前启动它。这里它已经在运行了。
