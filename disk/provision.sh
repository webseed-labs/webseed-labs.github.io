#!/bin/bash
# provision.sh: runs as root in the first build boot of unkernel's Debian, with
# disk/ mounted read-only at /opt/build and a network (the only time a guest
# has one). What it changes lands in the root overlay's upper layer on the
# build's data disk, which pack.sh turns into seed.erofs.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
src=/opt/build
sources=/etc/apt/sources.list.d/debian.sources

# 1. apt reads a fixed date of snapshot.debian.org: the date unkernel's Debian
#    image was made from, which its debian.sources names. The same unkernel
#    version therefore always gives the same package versions. pack.sh puts
#    the image's own apt configuration back.
snapshot=$(sed -n 's|^# http://snapshot.debian.org/archive/debian/\([0-9]\{8\}T[0-9]\{6\}Z\)$|\1|p' "$sources" | head -n 1)
keyring=$(sed -n 's/^Signed-By: //p' "$sources" | head -n 1)
if [ -z "$snapshot" ] || [ -z "$keyring" ]; then
	echo "provision: cannot read the snapshot date and keyring from $sources" >&2
	exit 1
fi
echo "provision: Debian snapshot $snapshot"
rm -f "$sources"
cat >/etc/apt/sources.list.d/seed-snapshot.sources <<EOF
Types: deb
URIs: https://snapshot.debian.org/archive/debian/$snapshot/
Suites: trixie trixie-updates
Components: main
Signed-By: $keyring
Check-Valid-Until: no

Types: deb
URIs: https://snapshot.debian.org/archive/debian-security/$snapshot/
Suites: trixie-security
Components: main
Signed-By: $keyring
Check-Valid-Until: no
EOF
apt-get -o Acquire::Retries=5 update

# 2. Install, with services kept from starting now (policy-rc.d) and at boot
#    (every service the packages add to rc2.d is disabled).
started() { ls /etc/rc2.d | sed -n 's/^S[0-9][0-9]//p'; }
before=$(started)
printf '#!/bin/sh\nexit 101\n' >/usr/sbin/policy-rc.d
chmod 755 /usr/sbin/policy-rc.d
mapfile -t packages < <(sed 's/#.*//; s/[[:space:]]//g; /^$/d' "$src/packages.txt")
apt-get -o Acquire::Retries=5 install -y --no-install-recommends "${packages[@]}"
# Installing libapache2-mod-php8.4 switches Apache to the prefork MPM with PHP.
# Apache stays on its default, the event MPM, so the labs that already use it
# (PKI, Shellshock) get the Apache they were tested with. The web labs switch
# to prefork with PHP in their own setup.sh.
a2dismod -q -f php8.4 mpm_prefork && a2enmod -q mpm_event
mods=$(apache2ctl -M)
if ! grep -F mpm_event_module <<<"$mods" >/dev/null || grep -F php_module <<<"$mods" >/dev/null; then
	echo "provision: Apache must load mpm_event_module and not php_module" >&2
	exit 1
fi
# Programs Debian 13 does not have, each pinned by its sha256:
# - SEED's own static arm64 builds, from SEED's repository at the commit the
#   labs come from: md5collgen (MD5 Collision) and the Shellshock-vulnerable
#   bash 4.3 (Shellshock), at the paths SEED's handouts use.
# - rsh-redone 85-4 (Mitnick), from Debian 12, because Debian 13 dropped it.
#   Its packages come from the same snapshot.debian.org date as the rest.
seed_commit=8b961448e7929ff175ded62d9b557a3dcb9c9510
fetch() { # URL SHA256 FILE
	curl -fsSL --retry 5 -o "$3" "$1"
	echo "$2  $3" | sha256sum -c --quiet - || {
		echo "provision: $1 does not match its sha256" >&2
		exit 1
	}
}
dl=$(mktemp -d)
fetch "https://raw.githubusercontent.com/seed-labs/seed-labs/$seed_commit/category-crypto/Crypto_MD5_Collision/Labsetup-arm/md5collgen" \
	695cb15c167b89f566bba67ad6e9ff19c6d8ed30639099b346db309c54795f74 "$dl/md5collgen"
fetch "https://raw.githubusercontent.com/seed-labs/seed-labs/$seed_commit/category-software/Shellshock/Labsetup-arm/image_www/bash_shellshock" \
	948ad02d04396a8928545f3d18b392b78e34d96bdf23594f5a751a7fd160a650 "$dl/bash_shellshock"
install -m 0755 "$dl/md5collgen" /usr/local/bin/md5collgen
install -m 0755 "$dl/bash_shellshock" /usr/bin/bash_shellshock
rsh=https://snapshot.debian.org/archive/debian/$snapshot/pool/main/r/rsh-redone
fetch "$rsh/rsh-redone-client_85-4_arm64.deb" c3576cd49f26d8e02381f10f494befd4e9fc3a3a3a3432a9c580053435bf46cc "$dl/rsh-redone-client.deb"
fetch "$rsh/rsh-redone-server_85-4_arm64.deb" 22afeb60bba3fa705f79bf627c40a48ca205541ff5143d5454ae031c956609cc "$dl/rsh-redone-server.deb"
dpkg -i "$dl/rsh-redone-client.deb" "$dl/rsh-redone-server.deb"
rm -rf "$dl"
# SEED's Elgg site (the XSS and CSRF labs' server), as SEED's arm64 image has
# it (spec 5.1): images.sh fetches the image's layer from Docker Hub by digest
# and unpacks /var/www/elgg. It then applies elgg/php84.diff, the three small
# fixes Elgg 3.3.3 needs to run on PHP 8.4.
bash "$src/images.sh" "$src/images.json"
# inetutils-telnetd adds its inetd.conf line disabled ("#<off>#"); the network
# labs need it. update-inetd also tries to start inetd, so policy-rc.d stays
# until after it.
update-inetd --enable telnet
# rsh-redone-server adds rshd and rlogind to inetd.conf. Only the Mitnick lab
# wants them, and its setup.sh runs an inetd with its own configuration.
update-inetd --disable shell
update-inetd --disable login
rm -f /usr/sbin/policy-rc.d
# Disabling one service can renumber the others' links, so this goes by name.
for service in $(started); do
	grep -xF "$service" <<<"$before" >/dev/null || update-rc.d "$service" disable
done
if [ "$(started)" != "$before" ]; then
	echo "provision: services still start at boot: $(started | tr '\n' ' ')" >&2
	exit 1
fi
# Debian's python3-pycryptodome is PyCryptodome under the name Cryptodome
# (pycryptodomex). SEED's code imports it as Crypto, the name pip's
# pycryptodome uses.
site=$(python3 -c 'import site; print(site.getsitepackages()[0])')
mkdir -p "$site"
ln -sfn /usr/lib/python3/dist-packages/Cryptodome "$site/Crypto"

# 3. The seed account, as in SEED's VM and containers: password dees, and sudo
#    without a password.
# WebSeed: seed's uid is fixed, because students' saved files (on their data
# disks) keep it across disk updates. unkernel's own account, user, is 1000.
id -u seed >/dev/null 2>&1 || useradd --create-home --shell /bin/bash --groups sudo --uid 1001 seed
if [ "$(id -u seed)" != 1001 ]; then
	echo "provision: seed must have uid 1001, not $(id -u seed)" >&2
	exit 1
fi
echo 'seed:dees' | chpasswd
printf 'seed ALL=(ALL:ALL) NOPASSWD: ALL\n' >/etc/sudoers.d/seed
chmod 440 /etc/sudoers.d/seed

# WebSeed's helpers (disk/rootfs) are not installed here: pack.sh adds them in
# the second boot, so changing them does not rerun this script.

# 4. Shell history written after every command, so Export always has it.
if ! grep '^# WebSeed: history' /etc/bash.bashrc >/dev/null; then
	cat >>/etc/bash.bashrc <<'EOF'
# WebSeed: history is written after every command, so Export always has it.
shopt -s histappend
HISTSIZE=10000
HISTFILESIZE=10000
case ";${PROMPT_COMMAND:-};" in
*";history -a;"*) ;;
*) PROMPT_COMMAND="history -a${PROMPT_COMMAND:+;$PROMPT_COMMAND}" ;;
esac
EOF
fi

# 5. SEED's prompt. unkernel's /etc/profile.d/kw-prompt.sh sets "~ ⇒ " and wins
#    over Debian's: /etc/bash.bashrc ends by sourcing it (in non-login shells,
#    through /usr/lib/kw/shrc), and /etc/profile sources it after bash.bashrc.
#    It also sets LANG, so keep the file and swap only its PS1 line.
sed -i "s|^PS1=.*|. /usr/local/lib/seed/prompt.sh  # WebSeed: SEED's prompt|" /etc/profile.d/kw-prompt.sh
grep -F "WebSeed: SEED's prompt" /etc/profile.d/kw-prompt.sh >/dev/null || { echo "provision: kw-prompt.sh has no PS1 line to replace" >&2; exit 1; }
echo "provision: done"
