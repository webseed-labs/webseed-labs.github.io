### Files

Your files are in `~/lab` (`/home/seed/lab`): `ciphertext.txt`, `freq.py`, `pic_original.bmp`, `pic_shapes.bmp`, `sample_code.py` and `words.txt`. `pic_shapes.bmp` is an extra picture for Task 3. Everything you need is installed. The machine has no Internet access.

### Pictures and bytes

This machine has no desktop. Show a picture in the terminal with `seedview FILE.bmp`; a wider terminal shows more detail. Change bytes in a file with `xxd`, `dd` or Python.

### The encryption oracle

The encryption oracle for Task 6.3 is already running at `10.9.0.80`, port 3000, so there is nothing to start. Talk to it with `nc 10.9.0.80 3000` in the second terminal tab, `seed@VM (2)`, and work out your next plaintext in the first.

### The Checks

Tasks 3 and 7 have a Check button. Each Check reads your files in `~/lab` and changes nothing. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED's virtual machine has a desktop, with the image viewer `eog` and the bless hex editor. Here `seedview` shows pictures, and `xxd`, `dd` or Python change bytes. SEED runs the encryption oracle in a container, which you start for Task 6.3. Here it runs on this machine, at the container's address, from the start. SEED asks you to choose your own second picture for Task 3; WebSeed adds `pic_shapes.bmp`. The Check buttons are an extra: SEED has none.
