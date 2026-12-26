Bash in current Linux systems has been patched, so it is no longer vulnerable to the Shellshock attack. For this lab, a vulnerable version of bash is installed as `/bin/bash_shellshock`, and you use it throughout. It is also in SEED's lab files, as `bash_shellshock`.

1. Design an experiment that shows whether a bash is vulnerable to the Shellshock attack ([The parsing bug](#concepts-the-parsing-bug)).
2. Run it on the vulnerable bash, `/bin/bash_shellshock`.
3. Run the same experiment on the patched version, `/bin/bash`.

> **Note:** run both programs directly in this terminal.

> **Questions:** What does your experiment show for each bash? What makes the difference?

> **Differs from SEED:** SEED lets you run `bash_shellshock` in the server's container or on your VM. Here there is no container.
