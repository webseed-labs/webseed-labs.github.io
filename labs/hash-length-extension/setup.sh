#!/bin/bash
# Hash Length Extension: SEED's Flask app as root at 10.9.0.80:80, from the
# student's copy in ~/lab/image_flask/app. A launcher imports the app unchanged
# and logs each request to a root-only file for Check 03. restart-server
# restarts it after the student edits www/lab.py.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
seed_lab_files
seed_install /opt/seed/lab/lib/restart-server /usr/local/bin/restart-server
seed_addr 10.9.0.80/24
grep -qF 'www.seedlab-hashlen.com' /etc/hosts || echo '10.9.0.80 www.seedlab-hashlen.com' >>/etc/hosts
install -d -m 0755 /var/log/seed
[ -e /var/log/seed/hashlen-requests.log ] || install -m 0600 /dev/null /var/log/seed/hashlen-requests.log
seed_daemon hashlen-server - /home/seed/lab/image_flask/app env PYTHONDONTWRITEBYTECODE=1 python3 -u /opt/seed/lab/lib/hashlen-server.py
seed_wait_tcp - 80 10.9.0.80
