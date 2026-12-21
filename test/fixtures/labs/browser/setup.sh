#!/bin/bash
# Test fixture: a web lab. www.fixture-site.com at 10.9.0.5, one page served by
# Apache with PHP; lib/firefox.js makes it Firefox's home page.
set -euo pipefail
. /usr/local/lib/seed/lab.sh
. /usr/local/lib/seed/web.sh
seed_lab_files
seed_addr 10.9.0.5/24
grep -qF 'www.fixture-site.com' /etc/hosts || echo '10.9.0.5 www.fixture-site.com' >>/etc/hosts
install -D -m 0644 /opt/seed/lab/lib/index.html /var/www/fixture/index.html
install -m 0644 /opt/seed/lab/lib/fixture.conf /etc/apache2/sites-available/fixture.conf
a2ensite -q fixture >/dev/null
seed_apache_php
# Warm the page a victim visits (labs/README.md, "Web labs").
curl -s -o /dev/null --max-time 30 http://www.fixture-site.com/
