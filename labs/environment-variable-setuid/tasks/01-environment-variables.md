Start with the commands that set and unset environment variables ([Environment variables](#concepts-environment-variables)). You use Bash, in the `seed` account. A user's default shell is set in `/etc/passwd`, in the last field of each entry, and `chsh` changes it; do not change it for this lab.

1. Print the environment variables with the `printenv` or `env` command. To see one variable, such as `PWD`, run `printenv PWD` or `env | grep PWD`. (The long block of codes is one variable, `LS_COLORS`: the colours `ls` uses.)
2. Set and unset environment variables with `export` and `unset`. These two are not separate programs: they are Bash's internal commands, and you will not find them outside Bash.
