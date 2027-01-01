有些系统解密密文时检查填充是否有效，无效就报错。这看似无害，却让 padding oracle 攻击成为可能。Serge Vaudenay 在 2002 年发表了这种攻击，后来发现许多知名系统都有这个漏洞，包括 Ruby on Rails、ASP.NET 和 OpenSSL。在这个任务里，你手动实施这种攻击，一次一个字节。

### 2.1 Oracle 的设置

第 1 级 oracle 保存着一条秘密消息，用 AES-CBC 加密，密钥 `K` 你不知道。用 `nc 10.9.0.80 5000` 连接它：`nc` 打开一个 TCP 连接，显示收到的内容，并发送你输入的每一行。按 Ctrl+C 结束。Oracle 先发给你这样的十六进制数据：

```
$ nc 10.9.0.80 5000
01020304050607080102030405060708a9b2554b094411...
```

前 16 字节是 IV，其余是密文：32 字节，2 块。填充掩盖了明文的确切长度。

按同样的格式给 oracle 发数据：16 字节的 IV，后面跟着密文。它用 `K` 和你的 IV 解密你的密文。它不告诉你明文，只告诉你填充是否有效，而这就足以找出秘密消息。你只需要其中一块。

为了方便调试，SEED 给出了秘密消息，它就在 oracle 的源代码里：

```c++
static std::array<unsigned char, 29> PLAIN_TEXT = {
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0xaa, 0xbb, 0xcc, 0xdd, 0xee
};
```

只用它核对你的结果。不要假设你知道这条消息：用 padding oracle 攻击一步步推出它。

### 2.2 手动推出明文

消息有两块：P1 和 P2。求出 P2；求 P1 的方法类似。在 SEED 的框架程序 `~/lab/manual_attack.py` 上搭建你的攻击，用 `cd ~/lab && python3 manual_attack.py` 运行它。下面逐段说明这个程序。

它先从 oracle 拿到密文，把两个块放进两个 16 字节的 bytearray：`C1` 和 `C2`：

```python
oracle = PaddingOracle('10.9.0.80', 5000)

# Get the IV + Ciphertext from the oracle
iv_and_ctext = bytearray(oracle.ctext)
IV    = iv_and_ctext[00:16]
C1    = iv_and_ctext[16:32]  # 1st block of ciphertext
C2    = iv_and_ctext[32:48]  # 2nd block of ciphertext

print("C1:  " + C1.hex())
print("C2:  " + C2.hex())
```

在 CBC 解密中，D1 和 D2 是 AES 分组密码的输出。把它们分别和前一个密文块（第一块则是 IV）异或，就得到明文。所以只要求出 D2，就能算出 P2 = C1 ⊕ D2（[CBC 解密](#concepts-cbc-decryption)）。

SEED 的讲义没有解释攻击的细节，维基百科等网上资料有。思路是把改过的 C1（叫作 CC1）放在 C2 前面发给 oracle。Oracle 不会告诉你 D2 ⊕ CC1，但会告诉你这个结果的填充是否有效，你由此就能求出 D2。

每一轮开始前先问自己：oracle 回答 `Valid` 时，D2 ⊕ CC1 的末尾应该是怎样的填充？任务 1 展示了有效的填充是什么样子，[操纵明文](#concepts-steering-the-plaintext)说明了 CC1 的一个字节怎样改变结果里的同一个字节。

D2 有 16 个字节，你一次求一个。框架把 D2 和 CC1 放在两个数组里，它们的初始值无关紧要：

```python
# The initial value of D2 does not matter. Our job is to
# find its correct values.
D2 = bytearray(16)

D2[0]  = C1[0]
D2[1]  = C1[1]
...
D2[15] = C1[15]

# CC1 is used to replace the C1 block in the ciphertext
# Its values need to be set properly in each round
CC1 = bytearray(16)

CC1[0]  = 0x00
CC1[1]  = 0x00
...
CC1[15] = 0x00
```

每一轮求出 D2 的一个字节：正确构造 CC1，再试遍它某个字节的全部 256 个取值。对每个取值，把 CC1 + C2（连同 IV）发给 oracle，看哪个值让填充有效。构造正确的话，恰好有一个值有效，它给出 D2 的一个字节。下面的代码在 `K = 1` 时求出 D2[15]。（这个 `K` 从末尾数字节，不是密钥。）

```python
K = 1
for i in range(256):
      CC1[16 - K] = i
      status = oracle.decrypt(IV + CC1 + C2)
      if status == "Valid":
          print("Valid: i = 0x{:02x}".format(i))
          print("CC1: " + CC1.hex())
```

1. 运行程序，从有效的那个值推出 D2[15]。
2. 手动修改 `K`，用目前的结果设置 D2，并更新 CC1。
3. 再运行程序，得到下一个字节 D2[14]。
4. 对 D2[13]、D2[12]、……、D2[0] 重复这些步骤。

求出整个 D2 后，框架的最后部分会给出 P2：

```python
# Once you get all the 16 bytes of D2, you can easily get P2
P2 = xor(C1, D2)
print("P2:  " + P2.hex())
```

> **Note:** 手动求出 D2 的全部 16 个字节很繁琐，所以求出 6 个就可以停下。它们给出 P2 的最后 6 个字节（含填充），这就够了。你可以写代码把整个过程自动化，但这个任务就是要手动做，好让你看清每个字节是怎么得出的。任务 3 会把它自动化。

> **Questions:** 你求出的 D2 的每个字节，来自哪个有效值？是怎样得出的？P2 的最后 6 个字节是什么？其中哪些是填充？
