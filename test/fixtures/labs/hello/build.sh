#!/bin/bash
# Test fixture: compiles service/hello.c into $1.
set -euo pipefail
gcc -O2 -o "$1/hello" /opt/seed/lab-src/service/hello.c
