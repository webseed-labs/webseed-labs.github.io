#!/bin/bash
# Pseudo Random Number Generation: the student's files, and New York time, the
# zone of the handout's times (Task 2).
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
ln -sf /usr/share/zoneinfo/America/New_York /etc/localtime
echo America/New_York >/etc/timezone
