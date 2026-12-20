#!/bin/bash
# Shellshock: copies SEED's two CGI programs and the site file from service/
# into $1 (the bundle's prebuilt/), because service/ itself is not in the
# bundle. Nothing is compiled.
set -euo pipefail
cp -R /opt/seed/lab-src/service/. "$1/"
