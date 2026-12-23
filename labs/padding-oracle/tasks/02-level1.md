Some systems, when decrypting a given ciphertext, check whether the padding is valid, and report an error if it is not. This looks harmless, but it makes a padding oracle attack possible. Serge Vaudenay published the attack in 2002. Many well-known systems were found vulnerable to it, including Ruby on Rails, ASP.NET and OpenSSL.

### 2.1 The oracle setup

The Level 1 oracle is on port 5000. It has a secret message inside, and it prints the ciphertext of this message. The encryption algorithm and mode are AES-CBC. The encryption key is `K`, which you do not know. You can talk to the oracle with `nc 10.9.0.80 5000`. It sends you hexadecimal data like the following. The first 16 bytes are the IV and the rest is the ciphertext. The ciphertext has 32 bytes, which is 2 blocks, but the length of the plaintext is not known because of the padding.

```
$ nc 10.9.0.80 5000
01020304050607080102030405060708a9b2554b094411...
```

The oracle accepts input from you. The format of the input is the same as the message above: the 16-byte IV followed by the ciphertext. The oracle decrypts the ciphertext with its secret key `K` and the IV you give it. It does not tell you the plaintext, but it does tell you whether the padding is valid. Use this information to find the secret message. You only need to find one block of the message. For debugging, SEED gives the secret message below. (It is in the source code of the oracle.)

```c++
static std::array<unsigned char, 29> PLAIN_TEXT = {
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0xaa, 0xbb, 0xcc, 0xdd, 0xee
};
```

The secret message is provided only for debugging. You cannot assume that you know the message. You need to use the padding oracle attack to derive it, and you need to show your steps.

### 2.2 Deriving the plaintext manually

The objective of this task is to figure out the plaintext of the secret message. It has two blocks, P1 and P2. You only need P2 (getting P1 is similar). SEED provides a skeleton program, `~/lab/manual_attack.py`. Use it as the basis of your attack. Each piece of it is explained below.

First, get the ciphertext from the oracle. The ciphertext here has two blocks. Two 16-byte bytearrays, `C1` and `C2`, hold them.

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

In CBC decryption, D1 and D2 are the outputs of the AES block cipher. If you get their values, you get the plaintext by XORing them with the previous ciphertext block (or the IV for the first block). This task is about the second block, P2. If you can work out D2, you can calculate P2 = C1 ⊕ D2.

SEED does not explain the details of the padding oracle attack in the lab description. You can find them in online resources, such as Wikipedia. The general idea is to send the oracle a ciphertext with a modified C1 (call it CC1). The oracle does not tell you the result of D2 ⊕ CC1, but it does tell you whether the result has valid padding. That lets you find the value of D2.

D2 has 16 bytes, and you can find them one at a time. The skeleton code has two arrays, D2 and CC1. Their initial values do not matter. Your task is to find the correct values of the D2 array by an iterative process. In each iteration you need to construct CC1 properly.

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

In each iteration you focus on one byte of CC1. Try all 256 possible values for that byte. Send the constructed ciphertext CC1 + C2 (plus the IV) to the oracle, and see which value makes the padding valid. If your construction is correct, exactly one value is valid. That value gives you one byte of D2. The code below is for K=1. It finds D2[15].

```python
K = 1
for i in range(256):
      CC1[16 - K] = i
      status = oracle.decrypt(IV + CC1 + C2)
      if status == "Valid":
          print("Valid: i = 0x{:02x}".format(i))
          print("CC1: " + CC1.hex())
```

Use the skeleton as your basis. Change the value of K by hand, use the result of each round to set D2, and run the program again with an updated CC1 to get the next byte of D2, that is D2[14]. Repeat to get D2[13], D2[12], ..., D2[0]. Once you have all of D2, you have the plaintext P2.

```python
# Once you get all the 16 bytes of D2, you can easily get P2
P2 = xor(C1, D2)
print("P2:  " + P2.hex())
```

**Note.** Finding all 16 bytes of D2 may be too tedious. You can stop after getting 6 bytes of D2. That unlocks the last 6 bytes of the plaintext P2 (including the padding). That is enough. You could write code to automate the whole process, but the lab intends you to do it by hand. So the lab report needs to include how you got each byte (at least 6 bytes) of D2. In the next task you automate the process.

There is no Check for this task.
