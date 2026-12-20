#!/bin/bash
# Local DNS Attack: the name servers' configurations and zone files (SEED's, with the WebSeed: changes) and
# the relay go into $1 (the bundle's prebuilt/), where setup.sh installs them in /srv/<host>/.
# Nothing is compiled: this is how a lab's service/ directory reaches the guest.
set -euo pipefail
cp -R /opt/seed/lab-src/service/. "$1/"
