`ciphertext.txt` 是用单表替换密码加密的。原来那篇英文文章的每个字母都换成了另一个字母，而且总是同一个。你的任务是用频率分析找回这篇文章。

SEED 在加密前简化了文章：大写字母改成了小写，标点和数字都删掉了。空格和换行保留了下来，所以你仍然看得出单词从哪里开始、到哪里结束。密钥是字母表的一个排列，是这样生成的：

```python
import random
s = "abcdefghijklmnopqrstuvwxyz"
key = "".join(random.sample(s, len(s)))
```

加密只替换字母：

```
tr 'abcdefghijklmnopqrstuvwxyz' 'sxtrwinqbedpvgkfmalhyuojzc' < plaintext.txt > ciphertext.txt
```

这个密钥只是个例子，不是加密 `ciphertext.txt` 用的那个。

`freq.py` 会打印 `ciphertext.txt` 中最常见的单个字母、双字母组合（bigram）和三字母组合（trigram）：

```
$ cd ~/lab
$ ./freq.py
```

把它们和英文文本的频率对比。维基百科的[频率分析](https://en.wikipedia.org/wiki/Frequency_analysis)、[双字母组合](https://en.wikipedia.org/wiki/Bigram)和[三字母组合](https://en.wikipedia.org/wiki/Trigram)页面列出了这些频率，用你自己的浏览器打开它们。知道了一些字母后，把它们换成大写的明文字母，这样就能分清哪些字母已经解密、哪些还没有。例如，下面的命令把 `a`、`e` 和 `t` 换成 `X`、`G` 和 `E`（不是正确答案），再显示开头几行：

```
$ tr 'aet' 'XGE' < ciphertext.txt > out.txt
$ head out.txt
```

每推出新的字母，就按相同的顺序把它们加到两个字符串里，再运行一次，直到文章读得通。

> **Questions:** 密钥是什么？文章讲的是什么？哪些字母是频率告诉你的，哪些是从周围的单词推出来的？
