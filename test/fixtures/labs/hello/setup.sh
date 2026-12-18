#!/bin/bash
# Test fixture: the student's files, a prebuilt program, an address and a daemon.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_install /opt/seed/lab/prebuilt/hello /opt/seed/run/hello/hello
seed_addr 10.9.0.99/24
seed_daemon hello-listener - /opt/seed/run/hello nc -lk 10.9.0.99 7777
seed_wait_tcp - 7777 10.9.0.99
