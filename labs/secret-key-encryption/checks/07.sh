#!/bin/bash
# Passes when ~/lab/task7-key.txt holds the key that encrypted the message.
# Only the key's SHA-256 is here. Reading the hash does not reveal the key, but
# finding the key from it takes the same word-list search the task asks for.
want=2fb59fa38a6a9d2e5a62199fd30b833448bcbf89ea35e28fd3c4b94994d5f900
file=/home/seed/lab/task7-key.txt
if [ ! -f "$file" ]; then
	echo "Write the key you find into ~/lab/task7-key.txt (the word, with or without its # padding)."
	exit 1
fi
key=$(tr -d ' \r\n' <"$file" | sed 's/#*$//')
if [ "$(printf '%s' "$key" | sha256sum | cut -d' ' -f1)" = "$want" ]; then
	echo "That is the key."
	exit 0
fi
echo "\"$key\" is not the key. Check that your program pads each word with # to 16 bytes."
exit 1
