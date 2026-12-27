#!/bin/bash
# How secret.hpp and level2.sha256 were made: a random sentence for Level 2, which
# SEED's secret_generator writes obfuscated, and its SHA-256 for the Check. The
# sentence itself is kept nowhere. No build runs this: students save Level 2's
# plaintext in ~/lab, so a new secret would fail their work. To make another, run in
# a lab machine, in a copy of this directory: bash make-secret.sh
set -euo pipefail
cd "$(dirname "$0")"

# Six words from a list, then a random token. Over 32 bytes.
words=(amber anchor basil bridge candle copper delta ember falcon garden harbour island jasper kettle lantern meadow nectar orchard pepper quartz river saddle timber velvet willow yonder zephyr marble thistle walnut cobalt)
sentence=$(printf '%s\n' "${words[@]}" | shuf -n 6 --random-source=<(openssl rand 4096) | tr '\n' ' ')
secret="${sentence}$(openssl rand -hex 6)"
[ "${#secret}" -ge 32 ]

make secret_generator >/dev/null
./secret_generator "$secret" >/dev/null
rm secret_generator
printf '%s' "$secret" | sha256sum | cut -d' ' -f1 >level2.sha256
