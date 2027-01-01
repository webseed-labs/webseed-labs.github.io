### Files

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's key generator `keygen.c` (Task 1), the `/dev/urandom` reader `urandom.c` (Task 5) and a `Makefile` that builds both: run `cd ~/lab && make`. `gcc`, `make`, `openssl`, `python3` (with PyCryptodome, its `Crypto` module), `watch` and `ent` are installed. The machine has no mouse and no Internet access.

### Time zone

The machine's time zone is New York (`America/New_York`), because the times in Task 2 are New York times. The `date` command reads and prints times in that zone.

### The Check

Task 2 has a Check button. Write the key you find in Task 2 to `~/lab/key.txt`: the Check reads that file and changes nothing. The Check box at the end of Task 2 says what it looks for.

> **Differs from SEED:** SEED's labs run on a virtual machine with a mouse and keyboard. This one runs in your browser, on a newer kernel whose randomness behaves differently from the one SEED's handout describes, so Tasks 3 and 4 differ. Each task says how. SEED does not ask for `~/lab/key.txt`, and the Check button is an extra: SEED has none.
