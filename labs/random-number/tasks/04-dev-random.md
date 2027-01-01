Linux keeps the random data it collects from physical sources in a random pool. Two devices turn that randomness into pseudo-random numbers, `/dev/random` and `/dev/urandom`, and they behave differently. In SEED's handout, `/dev/random` is a blocking device. Each random number it gives out lowers the pool's entropy, and when the entropy reaches zero, `/dev/random` blocks until it gains enough randomness. Here you observe how `/dev/random` behaves on this machine.

1. In one terminal, watch the entropy, as in Task 3, with `watch -n .1 cat /proc/sys/kernel/random/entropy_avail`.
2. In another (open one with **+**), keep reading pseudo-random numbers from `/dev/random` with `cat`, piped to `hexdump` for nice printing:

   ```
   $ cat /dev/random | hexdump
   ```

3. Watch both for a while, without typing anything. SEED then asks you to move the mouse and see whether anything changes; this machine has no mouse.
4. Stop `cat` with Ctrl+C.

> **Note:** This machine's kernel is newer than the one SEED's handout describes (the Differs from SEED note says how). The kernel's manual page [`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html) describes the current behaviour.

> **Questions:**
>
> - What do `cat` and the entropy estimate do? Why does that differ from the handout?
> - A server on an older kernel, where `/dev/random` blocks when the entropy runs out, uses `/dev/random` to generate the random session key with each client. How could you launch a denial-of-service (DoS) attack on it?
> - Would the same attack work on this machine? Why?

> **Differs from SEED:** the handout describes `/dev/random` as it behaved in older kernels. Since Linux 5.6, `/dev/random` blocks only until the kernel has collected enough randomness once, after it starts. This machine's kernel is newer than that, so what you see differs from the handout. `random(4)` describes the current behaviour.
