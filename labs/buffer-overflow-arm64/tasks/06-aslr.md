So far, address-space layout randomisation (ASLR) has been off. Turn it on. The change affects every server, since they share this machine's kernel:

```
$ sudo /sbin/sysctl -w kernel.randomize_va_space=2
```

Send a hello message to the Level 1 and Level 3 servers several times, and look at the addresses in their logs. Report what you see, and explain why ASLR makes buffer-overflow attacks harder.

Turn it off again before the other tasks:

```
$ sudo /sbin/sysctl -w kernel.randomize_va_space=0
```

> **Differs from SEED:** when you restart the lab, ASLR is off again.
