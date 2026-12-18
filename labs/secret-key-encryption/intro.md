In this lab you work with secret-key encryption. You break a substitution cipher with frequency analysis and encrypt files with different ciphers and modes. You also see what goes wrong when padding, corrupted ciphertext and initial vectors (IVs) are handled badly. The last task uses OpenSSL's crypto library from C.

Your files are in `~/lab` (`/home/seed/lab`): `ciphertext.txt`, `freq.py`, `pic_original.bmp`, `pic_shapes.bmp`, `sample_code.py` and `words.txt`. Everything you need is installed. The machine has no Internet access.

> **Differs from SEED:** this machine has no desktop. Show pictures in the terminal with `seedview FILE.bmp`, and change bytes with `xxd`, `dd` or Python instead of the bless hex editor. The encryption oracle for Task 6.3 is already running at `10.9.0.80`, so there is no container to start. `pic_shapes.bmp` is an extra picture for Task 3.
