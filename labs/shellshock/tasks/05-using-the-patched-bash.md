Now, let us use a bash program that has already been patched. The program `/bin/bash` is a patched version. Please replace the first line of the CGI programs with this program. Redo Task 3 and describe your observations.

> **Differs from SEED:** the CGI programs are in `/usr/lib/cgi-bin`, and you edit them with `sudo`. Your copies in `~/lab` are only for reading. **Check** passes when `vul.cgi` starts with `#!/bin/bash`, and a Shellshock request to it no longer makes a file in `/tmp`.
