从 RSA 的起点，也就是密钥开始：持有者用两个秘密的素数算出私钥（[RSA 密钥](#concepts-rsa-keys)）。

设 `p`、`q` 和 `e` 是三个素数，`n = p*q`。`(e, n)` 是公钥。用十六进制表示如下：

```
p = F7E75FDC469067FFDC4E847C51F452DF
q = E85CED54AF57E53E092113E62F436F4F
e = 0D88C3
```

`p` 和 `q` 很大，但还没有大到安全的程度：为了简单，它们只有 128 位。实际中它们至少应该有 512 位。

1. 用 `cd ~/lab && make` 编译 SEED 演示 BIGNUM 函数的示例 `bn_sample.c`，用 `./bn_sample` 运行它。读一读它的代码，看看这些函数怎么用：`BN_new()` 创建一个数，`ctx` 是某些函数需要的工作空间，`printBN` 以十六进制打印一个数。本实验要用的函数有这些：

   ```c
   BN_hex2bn(&a, "2A3B4C55");      // a = a number written in hexadecimal
   BN_sub(res, a, b);              // res = a - b
   BN_mul(res, a, b, ctx);         // res = a * b
   BN_mod_exp(res, a, b, n, ctx);  // res = a^b mod n
   BN_mod_inverse(res, a, n, ctx); // res = the inverse of a mod n
   BN_value_one()                  // the number 1, as a BIGNUM to pass to the others
   ```

2. 用这些函数写你自己的程序 `task1.c`，算出私钥 `d`。可以从示例的一份副本开始改。用 `gcc task1.c -o task1 -lcrypto` 编译，用 `./task1` 运行。
3. 把 `d` 以十六进制写进 `~/lab/task1.txt`。

> **Questions:** 你用到了哪些不在公钥里的值？为什么只有 `(e, n)` 的人不能用同样的方法算出 `d`？

> **Differs from SEED:** SEED 不要求写答案文件。这是 WebSeed 加的，好让检查能测试这个任务。

> **Check:** 只要 `~/lab/task1.txt` 里是正确的 `d`（十六进制），检查就会通过。大写还是小写、前面有没有 `0x`、有没有空格或换行都没关系。
