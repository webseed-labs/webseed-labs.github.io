Linux stores the random data collected from the physical resources into a random pool, and then uses two devices to turn the randomness into pseudo random numbers. These two devices are `/dev/random` and `/dev/urandom`. They have different behaviors. The `/dev/random` device is a blocking device. Namely, every time a random number is given out by this device, the entropy of the randomness pool will be decreased. When the entropy reaches zero, `/dev/random` will block, until it gains enough randomness.

Let us design an experiment to observe the behavior of the `/dev/random` device. We will use the `cat` command to keep reading pseudo random numbers from `/dev/random`. We pipe the output to `hexdump` for nice printing.

```
$ cat /dev/random | hexdump
```

Please run the above command and at the same time use the `watch` command to monitor the entropy. What happens if you do not move your mouse or type anything. Then, randomly move your mouse and see whether you can observe any difference. Please describe and explain your observations.

> **Note:** This machine has no mouse, and its kernel is newer than the one SEED's handout describes (the Differs from SEED note says how). Run the commands above in two terminals (open another with **+**; stop `cat` with Ctrl+C), and describe what you see. Then explain why it differs from the handout. The kernel's manual page [`random(4)`](https://man7.org/linux/man-pages/man4/random.4.html) describes the current behaviour. Then answer the question below for a server on an older kernel, where `/dev/random` blocks when the entropy runs out. Say whether the same attack would work on this machine, and why.

> **Questions:** If a server uses `/dev/random` to generate the random session key with a client. Please describe how you can launch a Denial-Of-Service (DOS) attack on such a server.

> **Differs from SEED:** the handout describes `/dev/random` as it behaved in older kernels. Since Linux 5.6, `/dev/random` does not block once the kernel's random pool is ready. This machine's kernel is newer than that, and `entropy_avail` always reads 256 (see Task 3). So, with `cat /dev/random | hexdump` running, you will not see it stall, and moving a mouse (which this machine does not have) would make no difference.
