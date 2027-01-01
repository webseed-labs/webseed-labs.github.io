Some systems check, when they decrypt a ciphertext, whether its padding is valid, and report an error if it is not. That looks harmless, but it allows a padding oracle attack. Serge Vaudenay published the attack in 2002, and many well-known systems turned out to be vulnerable, including Ruby on Rails, ASP.NET and OpenSSL. In this task you carry it out by hand, one byte at a time.

### 2.1 The oracle setup

The Level 1 oracle holds a secret message, encrypted with AES-CBC under a key `K` that you do not know. Connect to it with `nc 10.9.0.80 5000`: `nc` opens a TCP connection, shows what arrives, and sends each line you type. Ctrl+C ends it. The oracle first sends you hexadecimal data like this:

```
$ nc 10.9.0.80 5000
01020304050607080102030405060708a9b2554b094411...
```

The first 16 bytes are the IV, and the rest is the ciphertext: 32 bytes, 2 blocks. The padding hides the plaintext's exact length.

Send the oracle data in the same form, a 16-byte IV followed by ciphertext. It decrypts your ciphertext with `K` and your IV. It does not tell you the plaintext, only whether the padding is valid, and that is enough to find the secret message. You only need one block of it.

For debugging, SEED gives the secret message, which is in the oracle's source code:

```c++
static std::array<unsigned char, 29> PLAIN_TEXT = {
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88,
    0xaa, 0xbb, 0xcc, 0xdd, 0xee
};
```

Use it only to check your results. Do not assume you know the message: derive it with the padding oracle attack, step by step.

### 2.2 Deriving the plaintext manually

The message has two blocks, P1 and P2. Find P2; getting P1 is similar. Build your attack on SEED's skeleton program, `~/lab/manual_attack.py`, which you run with `cd ~/lab && python3 manual_attack.py`. Its pieces are explained below.

First it gets the ciphertext from the oracle, and puts its two blocks in two 16-byte bytearrays, `C1` and `C2`:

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

In CBC decryption, D1 and D2 are the outputs of the AES block cipher. XOR each with the previous ciphertext block (or the IV, for the first block) and you have the plaintext. So if you find D2, you can calculate P2 = C1 ⊕ D2 ([CBC decryption](#concepts-cbc-decryption)).

SEED's handout does not explain the details of the attack; online resources such as Wikipedia do. The idea is to send the oracle a modified C1, called CC1, in front of C2. The oracle does not tell you D2 ⊕ CC1, but it does tell you whether that result has valid padding, and from that you can find D2.

Before each round, ask yourself which padding D2 ⊕ CC1 should end with when the oracle says `Valid`. Task 1 shows what valid padding looks like, and [Steering the plaintext](#concepts-steering-the-plaintext) how a byte of CC1 changes the same byte of the result.

D2 has 16 bytes, and you find them one at a time. The skeleton holds D2 and CC1 in two arrays, whose starting values do not matter:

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

Each round finds one byte of D2: construct CC1 properly, then try all 256 values of one of its bytes. For each value, send CC1 + C2 (with the IV) to the oracle, and see which value makes the padding valid. If your construction is correct, exactly one value is valid, and it gives you one byte of D2. The code for this, with `K = 1`, finds D2[15]. (This `K` counts bytes from the end; it is not the key.)

```python
K = 1
for i in range(256):
      CC1[16 - K] = i
      status = oracle.decrypt(IV + CC1 + C2)
      if status == "Valid":
          print("Valid: i = 0x{:02x}".format(i))
          print("CC1: " + CC1.hex())
```

1. Run the program, and work out D2[15] from the valid value.
2. Change `K` by hand, use the results so far to set D2, and update CC1.
3. Run the program again to get the next byte, D2[14].
4. Repeat for D2[13], D2[12], ..., D2[0].

With all of D2, the end of the skeleton gives you P2:

```python
# Once you get all the 16 bytes of D2, you can easily get P2
P2 = xor(C1, D2)
print("P2:  " + P2.hex())
```

> **Note:** Finding all 16 bytes of D2 by hand is tedious, so you can stop after 6. They give the last 6 bytes of P2, padding included, and that is enough. You could write code to automate the whole process, but this task is meant to be done by hand, so that you see how each byte comes out. Task 3 automates it.

> **Questions:** For each byte of D2 you found, which valid value gave it, and how? What are the last 6 bytes of P2, and which of them are padding?
