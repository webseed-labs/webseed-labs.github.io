Now, let us use a bash program that has already been patched. The program `/bin/bash` is a patched version. Please replace the first line of the CGI programs with this program. Redo Task 3 and describe your observations.

> **Note:** the CGI programs are in `/usr/lib/cgi-bin`, and you edit them with `sudo` (for example `sudo nano /usr/lib/cgi-bin/vul.cgi`). Your copies in `~/lab` are only for reading.

> **Check:** the Check reads the first line of `/usr/lib/cgi-bin/vul.cgi`, which must be `#!/bin/bash`. Then it sends `vul.cgi` a Shellshock request of its own, which would make a file in `/tmp`. It passes when `vul.cgi` answers with `Hello World` and the file is not there, and it leaves no file behind.
