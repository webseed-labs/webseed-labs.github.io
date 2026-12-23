### Files

Your work folder is `~/lab` (`/home/seed/lab`). It holds SEED's skeleton program `manual_attack.py`. `openssl`, `xxd`, `nc` and `python3` are installed. The machine has no Internet access.

### The oracle

The oracle runs on this machine at `10.9.0.80`. Level 1 listens on port 5000 and Level 2 on port 6000. It is already running, so there is nothing to start.

### The Check

Task 3 has a Check button. In Task 3 you write the plaintext to `~/lab/level2.txt`, so Check can test it. The Check reads that file and changes nothing. The Check box at the end of Task 3 says what it looks for.

> **Differs from SEED:** SEED runs the oracle in a container. Here it is a plain process on this machine, at its handout address. The secret of Level 2 is made when this lab is built, so it is not the one SEED uses. SEED does not ask for `~/lab/level2.txt`, and the Check button is an extra: SEED has none.
