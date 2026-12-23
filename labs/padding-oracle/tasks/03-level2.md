In the previous task you did the attack by hand. In this task you automate it, and this time you need all the blocks of the plaintext. The oracle for this task is Level 2. It listens on port 6000, and you can talk to it with `nc 10.9.0.80 6000`.

SEED's Level 2 server has its key and secret message in the binary of the oracle program, hidden by obfuscation, so they are not easy to find. Learning the secret message does not help the padding oracle attack at all. Your grade depends on how you derive the secret message with the padding oracle attack, not on whether you know the message.

Every time you make a new connection to the oracle, it generates a new key and IV to encrypt the secret message. (The message is still the same.) That is why you see a different ciphertext each time. If you stay inside one connection, the key and IV do not change.

You can write a program that derives all the blocks of the secret message in one run, or a program that gets one block at a time. In the end you need to print all the blocks. In your report, include your code and screenshots of the execution results.

Write the secret message, as text and without the padding bytes, to `~/lab/level2.txt`.

> **Differs from SEED:** SEED does not ask for the answer file. It is WebSeed's addition, so Check can test the task. The secret message is made when the lab is built, so it is not the one SEED uses.

> **Check:** the Check passes when `~/lab/level2.txt` holds the secret message of Level 2, as text rather than hexadecimal, and without the padding bytes. A newline at the end does not matter. The Check only reads the file: leave it in place while the Check runs.
