#!/bin/bash
# Padding Oracle: SEED's server at its handout address, 10.9.0.80, as root in
# /opt/seed/run/oracle. It listens on port 5000 (Level 1) and 6000 (Level 2) and
# starts padding_oracle_L1 or padding_oracle_L2 for each connection. The Level 2
# program holds the secret, so only root can read it.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
dir=/opt/seed/run/oracle
seed_install /opt/seed/lab/prebuilt/server "$dir/server"
seed_install /opt/seed/lab/prebuilt/padding_oracle_L1 "$dir/padding_oracle_L1"
seed_install /opt/seed/lab/prebuilt/padding_oracle_L2 "$dir/padding_oracle_L2"
chmod 0700 "$dir" "$dir/padding_oracle_L2"
seed_addr 10.9.0.80/24
seed_daemon oracle - "$dir" ./server
seed_wait_tcp - 5000
seed_wait_tcp - 6000
