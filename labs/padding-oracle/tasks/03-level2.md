You did the attack by hand in Task 2. Now automate it, and this time recover every block of the plaintext. The Level 2 oracle listens on port 6000: talk to it with `nc 10.9.0.80 6000`.

Each new connection to the oracle generates a new key and IV to encrypt the secret message, so each time you see a different ciphertext of the same message. Within one connection, the key and IV do not change.

SEED's Level 2 server has its key and secret message in the oracle program's binary, hidden by obfuscation, so they are not easy to find. Learning the message that way would not help with the padding oracle attack at all: the task is to derive the message with the attack.

1. Write a program that derives all the blocks of the secret message in one run, or one that gets one block at a time. Either way, print all the blocks in the end. You can start from a copy of `manual_attack.py`: change the port, and count the blocks the oracle sends you.
2. Write the secret message, as text and without the padding bytes, to `~/lab/level2.txt`. In Python, `decode()` turns a bytearray into text.

> **Questions:** At most how many questions does your program ask the oracle for one block? How does it find the first block, which has no ciphertext block in front of it?

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task. The secret message is made when the lab is built, so it is not the one SEED uses.

> **Check:** the Check passes when `~/lab/level2.txt` holds the secret message of Level 2, as text rather than hexadecimal, and without the padding bytes. A newline at the end does not matter. The Check only reads the file: leave it in place while the Check runs.
