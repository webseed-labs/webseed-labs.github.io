Software alone finds it hard to create random numbers, so most systems take their randomness from the physical world. Here you watch how much randomness the Linux kernel says it has. It gathers randomness from these sources:

```c
   void add_keyboard_randomness(unsigned char scancode);
   void add_mouse_randomness(__u32 mouse_data);
   void add_interrupt_randomness(int irq);
   void add_blkdev_randomness(int major);
```

- The first uses the timing between key presses.
- The second uses mouse movement and interrupt timing.
- The third uses interrupt timing. Not every interrupt is a good source: the timer interrupt is predictable, so it is a poor choice, but disk interrupts are better.
- The last measures the finishing time of block device requests.

The kernel measures randomness as *entropy*. This differs from entropy in information theory: here it simply means how many bits of random numbers the system has at the moment.

1. See how much entropy the kernel has now:

   ```
   $ cat /proc/sys/kernel/random/entropy_avail
   ```

2. Watch it change. `watch` runs a program again and again, and shows its output full screen. This runs `cat` every `0.1` seconds:

   ```
   $ watch -n .1 cat /proc/sys/kernel/random/entropy_avail
   ```

3. While it runs, try some activities in another terminal (open one with **+**). SEED suggests moving and clicking the mouse, typing something, reading a large file and visiting a website. This machine has no mouse and no Internet, so try the ones you can.
4. Stop `watch` with Ctrl+C.

> **Note:** This machine's kernel is newer than the one SEED's handout describes (the Differs from SEED note says how), so a number that does not move is not a fault. The kernel's manual page [`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html) describes how the kernel's random number generator works today.

> **Questions:** What number does `entropy_avail` show, and does any activity change it? On the kernel SEED's handout describes, which activities would you expect to raise it most, and why?

> **Differs from SEED:** SEED's VM has a mouse and Internet access; this machine has neither. Its kernel is also newer than the one SEED's handout describes: Linux 5.18 changed how the kernel counts entropy, so what `entropy_avail` shows here differs from the handout. Once the kernel has collected 256 bits, the estimate stays at 256, and giving out random numbers does not lower it. `random(4)` describes the current behaviour.
