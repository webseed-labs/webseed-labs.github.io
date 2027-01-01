Now launch the Shellshock attack. It does not depend on what is in the CGI program: it targets bash, which runs before the actual CGI script. Launch it through the URL `http://www.seed-server.com/cgi-bin/vul.cgi`, and get the server to run a command of your choice.

If your command prints plain text and you want that output sent back to you, it must follow a protocol: first `Content-type: text/plain`, then an empty line, then your plain-text output. For example, to get the server to send back a list of the files in its folder, your command looks like this:

```
echo Content-type: text/plain; echo; /bin/ls -l
```

> **Note:** measured on this machine: when `/bin/bash_shellshock` runs the injected text, it stops (it crashes) after the first external program (such as `/bin/id` or `/bin/ls`) that the text runs. Built-in commands such as `echo` do not count. So make each request run one external program. If a request does less than you expect, look at this first.

Use three different approaches, that is, three different HTTP header fields, to attack the CGI program. Reach each objective below with one approach; in total, use all three.

- **Task 3.A:** Get the server to send back the content of the `/etc/passwd` file.
- **Task 3.B:** Get the server to tell you its process' user ID. The `/bin/id` command prints out the ID information.
- **Task 3.C:** Get the server to create a file inside the `/tmp` folder. To see whether it did, look in `/tmp` on this machine, or list the `/tmp` folder with another Shellshock attack.
- **Task 3.D:** Get the server to delete the file that you just created inside the `/tmp` folder. Press Check before you do: it looks for that file.

> **Note:** a command that only makes or deletes a file sends nothing back, so if you leave out the `Content-type` line above, the server answers with an error page. That is expected: the command still ran. Confirm it by looking in `/tmp`.

> **Differs from SEED:** SEED has you get into the server's container to look at its `/tmp`. Here the server's `/tmp` is this machine's `/tmp`.

> **Questions:**
>
> - **Question 1:** Can you steal the content of the shadow file `/etc/shadow` from the server? Why or why not? What you learnt in Task 3.B gives a clue.
> - **Question 2:** HTTP GET requests usually attach data to the URL, after the `?` mark. That could be another way to launch the attack. In this example, data attached to the URL set this environment variable:
>
>   ```
>   $ curl "http://www.seed-server.com/cgi-bin/getenv.cgi?AAAAA"
>   ...
>   QUERY_STRING=AAAAA
>   ...
>   ```
>
>   Can you use this method to launch the Shellshock attack? Do the experiment, and draw your conclusion from its results.

> **Check:** the Check passes when `/tmp` holds a file or folder owned by the user the web server's CGI programs run as. Press it after Task 3.C, before Task 3.D deletes the file.
