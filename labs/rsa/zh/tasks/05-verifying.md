Bob 收到 Alice 发来的一条消息 `M = "Launch a missile."`，附有她的签名 `S`。Alice 的公钥是 `(e, n)`。检验这个签名是否真是 Alice 的。这些值用十六进制表示如下：

```
M = Launch a missile.
S = 643D6F34902D9C7EC90CB0B2BCA36C47FA37165C0005CAB026C0542CBDB6802F
e = 010001 (this hex value equals to decimal 65537)
n = AE1CD4DC432798D933779FBD46C6E1247F0CF1233595113AA51B450F18116115
```

1. 用 Alice 的公钥验证签名。
2. 损坏签名：把它的最后一个字节从 `2F` 改成 `3F`，只改动了一位。再验证一次。

> **Questions:** 这个签名是 Alice 的吗？你的程序从损坏的签名得到了什么？这告诉了 Bob 什么？
