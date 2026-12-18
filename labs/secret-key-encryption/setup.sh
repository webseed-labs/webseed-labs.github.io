#!/bin/bash
# Secret-Key Encryption: the student's files, and SEED's encryption oracle for
# Task 6.3 at its handout address, 10.9.0.80, port 3000.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_install /opt/seed/lab/prebuilt/oracle-server /opt/seed/run/oracle/server
seed_install /opt/seed/lab/prebuilt/known_iv /opt/seed/run/oracle/known_iv
seed_addr 10.9.0.80/24
seed_daemon oracle - /opt/seed/run/oracle ./server
seed_wait_tcp - 3000
