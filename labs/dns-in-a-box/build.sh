#!/bin/bash
# DNS in a Box: the name servers' files (SEED's, with the WebSeed: changes) go into $1 (the bundle's
# prebuilt/), where setup.sh installs them in each host's /etc/netns/<host>/bind. Nothing is compiled.
set -euo pipefail
cp -R /opt/seed/lab-src/service/. "$1/"
