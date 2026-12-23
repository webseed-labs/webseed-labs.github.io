We can now launch the Shellshock attack. The attack does not depend on what is in the CGI program, as it targets the bash program, which is invoked before the actual CGI script is executed. Your job is to launch the attack through the URL `http://www.seed-server.com/cgi-bin/vul.cgi`, so you can get the server to run an arbitrary command.

If your command has a plain-text output, and you want the output returned to you, your output needs to follow a protocol: it should start with `Content_type: text/plain`, followed by an empty line, and then you can place your plain-text output. For example, if you want the server to return a list of files in its folder, your command will look like the following:

```
echo Content-type: text/plain; echo; /bin/ls -l
```

In this task, please use three different approaches (that is, three different HTTP header fields) to launch the Shellshock attack against the target CGI program. You need to achieve the following objectives. For each objective, you only need to use one approach, but in total, you need to use three different approaches.

- **Task 3.A:** Get the server to send back the content of the `/etc/passwd` file.
- **Task 3.B:** Get the server to tell you its process' user ID. You can use the `/bin/id` command to print out the ID information.
- **Task 3.C:** Get the server to create a file inside the `/tmp` folder. You can look in `/tmp` on this machine to see whether the file is created, or use another Shellshock attack to list the `/tmp` folder.
- **Task 3.D:** Get the server to delete the file that you just created inside the `/tmp` folder.

> **Note:** measured on this machine: when `/bin/bash_shellshock` runs the injected text, it stops (it crashes) after the first external program (such as `/bin/id` or `/bin/ls`) that the text runs. Built-in commands such as `echo` do not count. So make each request run one external program. If a request does less than you expect, look at this first.

> **Differs from SEED:** SEED has you get into the server's container to look at its `/tmp`. Here the server's `/tmp` is this machine's `/tmp`.

> **Questions:** Please answer the following questions:
>
> - **Question 1:** Will you be able to steal the content of the shadow file `/etc/shadow` from the server? Why or why not? The information obtained in Task 3.B should give you a clue.
> - **Question 2:** HTTP GET requests typically attach data in the URL, after the `?` mark. This could be another approach that we can use to launch the attack. In the following example, we attach some data in the URL, and we found that the data are used to set the following environment variable:
>
>   ```
>   $ curl "http://www.seed-server.com/cgi-bin/getenv.cgi?AAAAA"
>   ...
>   QUERY_STRING=AAAAA
>   ...
>   ```
>
>   Can we use this method to launch the Shellshock attack? Please conduct your experiment and derive your conclusions based on your experiment results.

> **Check:** the Check passes when `/tmp` holds a file or folder owned by the user the web server's CGI programs run as. Press it after Task 3.C, before Task 3.D deletes the file.
