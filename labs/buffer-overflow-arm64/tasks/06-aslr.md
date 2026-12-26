So far, address-space layout randomisation (ASLR) has been off ([Countermeasures](#concepts-countermeasures)).

1. Turn ASLR on. The change affects every server, since they share this machine's kernel:

   ```
   $ sudo /sbin/sysctl -w kernel.randomize_va_space=2
   ```

2. Send a hello message to the Level 1 and Level 3 servers several times, and look at the addresses in their logs.
3. Turn it off again before the other tasks:

   ```
   $ sudo /sbin/sysctl -w kernel.randomize_va_space=0
   ```

> **Note:** restarting the lab also turns ASLR off.

> **Questions:** What do the addresses do from one hello to the next? Why does ASLR make buffer-overflow attacks harder?
