Shellcode is the code an attacker injects to launch a shell ([Shellcode](#concepts-shellcode)). SEED gives a generic arm64 shellcode in binary form; how it works is the subject of SEED's Shellcode lab. It is in `~/lab/shellcode/shellcode_64.py`:

```python
shellcode= (
   "\x0b\x05\x01\x10\x0c\x04\x84\xd2\x73\x01\x0c\xcb\x29\x01\x09\x4a"
   ... (lines omitted) ...
   "\x94\x02\x14\xca\xe2\x03\x14\xaa\xa8\x1b\x80\xd2\xe1\x66\x02\xd4"
   "/bin/bash*"
   "-c****"
   "/bin/ls -l; echo Hello 64; /bin/tail -n 4 /etc/passwd          *"
   "AAAAAAAA"   # Placeholder for argv[0] --> "/bin/bash"
   "BBBBBBBB"   # Placeholder for argv[1] --> "-c"
   "CCCCCCCC"   # Placeholder for argv[2] --> the command string
   "DDDDDDDD"   # Placeholder for argv[3] --> NULL
).encode('latin-1')
```

The shellcode runs `/bin/bash` with two arguments, `-c` and a command string, so the shell runs that command. Each string must end with a zero byte, but shellcode cannot contain zeros. So each `*` is a placeholder, which the shellcode replaces with a zero when it runs. To run another command, change the command string but keep its length, because the position of its final `*` is fixed in the binary part. Add or delete spaces to keep the `*` in place.

1. Run the shellcode as it is. `shellcode_64.py` writes the binary shellcode to `codefile_64`, and `call_shellcode.c` runs it:

   ```
   $ cd ~/lab/shellcode
   $ ./shellcode_64.py     # writes codefile_64
   $ make                  # builds a64.out
   $ ./a64.out             # runs the shellcode in codefile_64
   ```

2. Change the shellcode so that it deletes a file, and run it again with the same commands.

> **Questions:** What command string did you use, and how did you keep its final `*` in place? How can you tell that the file was deleted?
