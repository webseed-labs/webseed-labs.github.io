In September 2014 a severe vulnerability was found in bash. It was nicknamed Shellshock, and it can be launched remotely or from the local machine. In this lab you attack it, so you understand how it works and what lessons it holds.

Many web servers run CGI programs, and many CGI programs are shell scripts. Before the script runs, the server starts a shell, and a remote user triggers that. If the shell is a vulnerable bash, the user can run commands on the server. You test bash first, then attack a web server, get a reverse shell from it, and try a patched bash.

### Environment variables

Every process has an environment: a list of strings of the form `NAME=value`, such as `HOME=/home/seed`. When a process starts a program, it gives the new program an environment, normally a copy of its own.

In bash, `NAME=value` sets a shell variable, which stays inside that shell. `export NAME` adds it to the environment of the programs the shell starts. When bash itself starts, it reads its environment and makes each variable a shell variable.

### Exported functions

A bash function is a named group of commands. After `greet() { echo "Hello, $1"; }`, the command `greet Kim` prints `Hello, Kim`. A function lives in the shell that defined it, but `export -f greet` passes it on to the bash processes that shell starts.

The environment holds only strings, so bash passes a function as a variable. An unpatched bash, such as this lab's `/bin/bash_shellshock`, names the variable after the function. Its value is the function's text without the name, so it starts with `() {`. A bash that starts and finds such a value turns it back into a function.

### The parsing bug

To do that, an unpatched bash puts the variable's name in front of its value and passes the whole string to its parser, the code that reads commands and runs them. The parser defines the function, but it does not stop at the definition's closing brace. If the value goes on with more commands, bash runs them too, as it starts, before it reads a line of its script.

An unpatched bash does not ask where a variable came from. Any variable whose value begins with `() {` counts, whatever its name. So anyone who can put a string into a bash process's environment can make that bash run commands.

### CGI programs

The Common Gateway Interface (CGI) is a standard way for a web server to make a page by running a program. For each request, the server starts the program and makes its answer from what the program prints.

The server passes the request's details to the program in environment variables. The server works out some itself, such as the client's IP address. Others hold data the client sent. Task 2 has you find out which.

Many CGI programs are shell scripts. A script's first line, such as `#!/bin/bash`, names the program that runs it, so each request starts a new bash, with the request's variables in its environment.

![A client's request reaches a web server, which starts a CGI program in bash. A variable from the request holds a function definition, then more commands. Bash defines the function and runs the commands.](figures/cgi-bash.svg "Request data reaches bash's environment, and an unpatched bash runs what follows a function definition.")

### Patches and lessons

Bash's maintainer released a patch on the day Shellshock was announced. It was incomplete: within days, researchers found more ways to reach the same parsing code, and more patches followed. They changed how bash imports functions from its environment.

Many programs hand outside data to bash in environment variables, so one bug in bash put many systems at risk. The lesson reaches past bash: a program that lets outside data reach the code that runs commands lets outsiders choose the commands.

### Key terms

- **Environment variable**: a `NAME=value` string that a process passes to the programs it starts.
- **Exported function**: a function that bash passes to the bash processes it starts, as an environment variable.
- **Parser**: the part of a shell that reads text and turns it into commands to run.
- **CGI program**: a program a web server runs to answer a request, with the request's details in its environment.
- **Shellshock**: the 2014 bug in which bash, as it starts, runs commands that follow a function definition in an environment variable.

### Check yourself

```question
You define `hi() { echo hi; }` in bash, then run `bash -c hi`. Why can the new bash not find `hi`, and what does `export -f hi` change?
---
A function lives in the shell that defined it, and the new bash gets only its parent's environment. `export -f hi` puts the function there as a variable, so the new bash defines `hi` as it starts.
```

```question
A DHCP client runs a bash script as root, passing it the DHCP server's options, such as the domain name, in environment variables. Why is that dangerous with an unpatched bash, even if the script never reads them?
---
Bash checks every variable in its environment as it starts, before the script runs. Any machine on the network that answers the DHCP request chooses those values, and one that looks like an exported function with commands after it makes bash run them, as root.
```

```question
A CGI program is written in Python. Can an unpatched bash on the server be attacked through it? What if the program starts a bash script?
---
Not through Python itself, which does not parse its environment as shell code. But a bash it starts normally gets a copy of its environment, request data included, so that bash is open to the attack.
```

Chapter 3 of the SEED book, *Computer & Internet Security: A Hands-on Approach* by Wenliang Du, covers the Shellshock attack in detail.
