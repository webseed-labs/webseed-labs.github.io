### Files and tools

Your work folder is `~/lab` (`/home/seed/lab`). It starts empty. `md5collgen`, `gcc`, `xxd`, `hexedit`, `head`, `tail`, `cat`, `diff`, `cmp`, `md5sum` and `python3` are installed. `md5collgen` is SEED's own build for arm64. The machine has no Internet access.

### Binary files

This machine has no desktop. View and edit binary files in the terminal with `hexedit FILE` or `xxd FILE`. Press Ctrl+X to leave `hexedit`.

### How long a collision takes

In the browser `md5collgen` takes much longer than on a normal computer: from about 7 seconds to about 3 minutes for one collision, depending on the prefix. It may print nothing for a minute or two. Be patient, and do not interrupt it.

### The Checks

Tasks 1 and 3 have a Check button. Each Check looks for files in `~/lab` and changes nothing there. Task 3's Check also runs the programs it finds, from a temporary copy. The Check box at the end of each task says what its Check looks for.

> **Differs from SEED:** SEED's virtual machine has a desktop, with the bless hex editor. Here you use `hexedit` or `xxd` in the terminal. `md5collgen` runs much more slowly in the browser than in SEED's virtual machine. The Check buttons are an extra: SEED has none.
