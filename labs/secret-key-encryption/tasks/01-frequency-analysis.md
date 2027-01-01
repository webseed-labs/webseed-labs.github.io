`ciphertext.txt` was encrypted with a monoalphabetic substitution cipher. Every letter of the original English article was replaced by another letter, always the same one. Your job is to recover the article by frequency analysis.

SEED simplified the article before encrypting it. Upper-case letters became lower case, and punctuation and numbers were removed. Spaces and line breaks were kept, so you can still see where words start and end. The key is a permutation of the alphabet, made like this:

```python
import random
s = "abcdefghijklmnopqrstuvwxyz"
key = "".join(random.sample(s, len(s)))
```

The encryption replaced only letters:

```
tr 'abcdefghijklmnopqrstuvwxyz' 'sxtrwinqbedpvgkfmalhyuojzc' < plaintext.txt > ciphertext.txt
```

That key is an example, not the one used for `ciphertext.txt`.

`freq.py` prints the most common single letters, two-letter sequences (bigrams) and three-letter sequences (trigrams) in `ciphertext.txt`:

```
$ cd ~/lab
$ ./freq.py
```

Compare them with the frequencies of English text. Wikipedia's pages on [frequency analysis](https://en.wikipedia.org/wiki/Frequency_analysis), [bigrams](https://en.wikipedia.org/wiki/Bigram) and [trigrams](https://en.wikipedia.org/wiki/Trigram) list them; open them in your own browser. Once you know some letters, replace them with their plaintext in upper case, so you can tell decrypted letters from encrypted ones. For example, this replaces `a`, `e` and `t` with `X`, `G` and `E` (not the right letters) and shows the first lines:

```
$ tr 'aet' 'XGE' < ciphertext.txt > out.txt
$ head out.txt
```

As you work out more letters, add them to both strings, in the same order, and run it again, until the article reads.

> **Questions:** What is the key, and what is the article about? Which letters did the frequencies give you, and which did you get from the words around them?
