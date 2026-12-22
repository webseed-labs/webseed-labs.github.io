import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT, diskPath } from "../../src/paths.ts";
import { bootVm, run, sh, type Vm } from "../../src/vm/boot.ts";

/** A w x h 24-bit BMP; pixels[y][x] = [r, g, b], top row first. */
function bmp24(pixels: number[][][]): Uint8Array {
  const h = pixels.length;
  const w = pixels[0].length;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const out = new Uint8Array(54 + rowSize * h);
  const v = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  v.setUint32(2, out.length, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, w, true);
  v.setInt32(22, h, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixels[y][x];
      const i = 54 + (h - 1 - y) * rowSize + x * 3;
      out[i] = b;
      out[i + 1] = g;
      out[i + 2] = r;
    }
  }
  return out;
}

describe("the WebSeed disk", { timeout: 900_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 512, cpus: 2 });
  });
  after(async () => {
    await m?.stop();
  });

  test("is named seed and carries its build id", async () => {
    const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8"));
    assert.equal((await sh(m.vm, "cat /usr/lib/kw-distro")).trim(), "seed");
    assert.equal((await sh(m.vm, "cat /usr/lib/kw-image")).trim(), meta.id);
    assert.equal(meta.size, statSync(diskPath()).size);
  });

  test("is within the size estimate", () => {
    const mb = statSync(diskPath()).size / 1e6;
    console.log(`seed.erofs: ${mb.toFixed(1)} MB`);
    // 445 MB with the web labs' Firefox, PHP, MariaDB and Elgg (2026-12-21); the Pages artifact must stay under 1 GB (spec 5.3).
    assert.ok(mb <= 500, `${mb} MB`);
  });

  test("has the seed account, password dees, with sudo", async () => {
    assert.equal(await sh(m.vm, "id -un; sudo -n id -un", { user: "seed" }), "seed\nroot\n");
    assert.equal(await sh(m.vm, "id -u seed; id -u user"), "1001\n1000\n");
    assert.equal((await sh(m.vm, "getent passwd seed | cut -d: -f6,7")).trim(), "/home/seed:/bin/bash");
    const ok = await sh(m.vm, `h=$(getent shadow seed | cut -d: -f2); perl -e 'print crypt("dees", $ARGV[0]) eq $ARGV[0] ? "ok" : "bad"' "$h"`);
    assert.equal(ok, "ok");
  });

  test("has the tools the pilot labs use", async () => {
    await sh(m.vm, "for c in gcc g++ make gdb python3 openssl xxd hexdump file tcpdump nc telnet ping netstat ss iptables killall nano zsh mkfs.erofs; do command -v $c >/dev/null || { echo missing $c; exit 1; }; done");
    await sh(m.vm, "test -x /usr/sbin/inetd && test -x /usr/sbin/telnetd && grep -E '^telnet[[:space:]]' /etc/inetd.conf");
    await sh(m.vm, "python3 -c 'import scapy.all, Crypto.Cipher.AES'", { timeoutMs: 180_000 });
    await sh(m.vm, [
      "cd /tmp",
      "printf 'int main(void) { return 0; }\\n' > t.c",
      "gcc -static -o t t.c && ./t",
      "printf '#include <openssl/evp.h>\\nint main(void) { return EVP_aes_128_cbc() ? 0 : 1; }\\n' > e.c",
      "gcc -o e e.c -lcrypto && ./e",
    ].join(" && "), { timeoutMs: 180_000 });
  });

  test("has the tools the crypto, software and network labs use", async () => {
    await sh(m.vm, "for c in apache2ctl a2enmod a2ensite named named-checkconf rndc dig ent hexedit mtr conntrack arping ssh sshd rsh md5collgen bash_shellshock curl sudo watch sysctl; do command -v $c >/dev/null || { echo missing $c; exit 1; }; done");
    await sh(m.vm, "test -x /usr/sbin/in.rshd && test -x /bin/bash_shellshock");
    await sh(m.vm, "python3 -c 'import flask, socks'", { timeoutMs: 180_000 });
    await sh(m.vm, "test -e /usr/share/zoneinfo/America/New_York && test -d /etc/ssl/certs");
    await sh(m.vm, [
      "cd /tmp",
      "printf '#include <pcap.h>\\nint main(void) { return pcap_lib_version() ? 0 : 1; }\\n' > p.c",
      "gcc -o p p.c -lpcap && ./p",
    ].join(" && "), { timeoutMs: 180_000 });
    assert.equal(
      (await sh(m.vm, "sha256sum /usr/local/bin/md5collgen /usr/bin/bash_shellshock | cut -d' ' -f1")),
      "695cb15c167b89f566bba67ad6e9ff19c6d8ed30639099b346db309c54795f74\n948ad02d04396a8928545f3d18b392b78e34d96bdf23594f5a751a7fd160a650\n",
    );
  });

  test("bash_shellshock is vulnerable to Shellshock, and Debian's bash is not", async () => {
    const probe = (bash: string) => `env x='() { :;}; echo VULNERABLE' ${bash} -c 'echo ran'`;
    assert.equal(await sh(m.vm, probe("/bin/bash_shellshock")), "VULNERABLE\nran\n");
    assert.equal(await sh(m.vm, probe("/bin/bash")), "ran\n");
  });

  test("has the helpers", async () => {
    assert.equal(await sh(m.vm, "stat -c '%a %U:%G' /usr/local/bin/seedsh /usr/local/bin/seedhosts /usr/local/bin/seedview"), "755 root:root\n".repeat(3));
    assert.equal(
      await sh(m.vm, "cd /usr/local/lib/seed && stat -c '%a %U:%G' . lab.sh hostrc prompt.sh"),
      "755 root:root\n" + "644 root:root\n".repeat(3),
    );
    // pack.sh puts the helpers in a layer of their own: the directories they share with Debian keep Debian's owner and mode.
    assert.equal(await sh(m.vm, "stat -c '%a %U:%G' /usr /usr/local /usr/local/bin /usr/local/lib"), "755 root:root\n".repeat(4));
  });

  test("seedview shows a BMP in colour", async () => {
    const red = [255, 0, 0], green = [0, 255, 0], blue = [0, 0, 255], white = [255, 255, 255];
    await sh(m.vm, "cat > /tmp/t.bmp", { input: bmp24([[red, green], [blue, white]]) });
    const out = await sh(m.vm, "seedview /tmp/t.bmp 2");
    assert.equal(out, "\x1b[38;2;255;0;0m\x1b[48;2;0;0;255m▀\x1b[38;2;0;255;0m\x1b[48;2;255;255;255m▀\x1b[0m\n");
  });

  test("starts no services at boot", async () => {
    assert.equal(await sh(m.vm, "pgrep -x inetd || true"), "");
    assert.doesNotMatch(await sh(m.vm, "ls /etc/rc2.d"), /^S\d\dopenbsd-inetd$/m);
    assert.doesNotMatch(await sh(m.vm, "ls /etc/rc2.d"), /^S\d\d(apache2|mariadb|named|ssh)$/m);
    assert.equal(await sh(m.vm, "pgrep -x apache2 || pgrep -x named || pgrep -x sshd || pgrep -x mariadbd || true"), "");
    assert.doesNotMatch(await sh(m.vm, "cat /etc/inetd.conf"), /^(shell|login)\s/m);
  });

  test("writes shell history after every command", async () => {
    // The shell is killed, so only PROMPT_COMMAND's "history -a" can have saved the line.
    await run(m.vm, "bash -i", { user: "seed", input: "echo webseed-history-marker\nkill -9 $$\n" });
    assert.match(await sh(m.vm, "cat ~/.bash_history", { user: "seed" }), /echo webseed-history-marker/);
  });

  test("shows SEED's prompts: seed@VM:~$ and root@VM:~#, not unkernel's ~ ⇒", async () => {
    // ${PS1@P} expands the prompt as bash prints it. Non-login, as exec starts shells.
    assert.equal(await sh(m.vm, `bash -ic 'echo "\${PS1@P}"' 2>/dev/null`, { user: "seed" }), "seed@VM:~$ \n");
    assert.equal(await sh(m.vm, `sudo -i bash -ic 'echo "\${PS1@P}"' 2>/dev/null`, { user: "seed" }), "root@VM:~# \n");
    // A login shell sources /etc/profile.d after bash.bashrc.
    assert.equal(await sh(m.vm, `bash -lic 'echo "\${PS1@P}"' 2>/dev/null`, { user: "seed" }), "seed@VM:~$ \n");
    assert.doesNotMatch(await sh(m.vm, `bash -ic 'echo "$PS1"' 2>/dev/null`, { user: "seed" }), /⇒/);
    assert.equal((await sh(m.vm, "bash -ic 'echo \$LANG' 2>/dev/null", { user: "seed" })).trim(), "C.UTF-8");
  });

  test("shows the host's name in a namespace: a telnet login, and seedsh", async () => {
    await sh(m.vm, "ip netns add prompthost");
    try {
      // What telnetd starts: a login shell as seed, in the host's namespace.
      const login = await sh(m.vm, `ip netns exec prompthost su - seed -c 'bash -lic "echo \\"\\\${PS1@P}\\""' 2>/dev/null`);
      assert.equal(login, "seed@prompthost:~$ \n");
      const out = await sh(m.vm, "seedsh prompthost", { user: "seed", input: 'echo "${PS1@P}"\nexit\n' });
      assert.match(out, /^root@prompthost:~# $/m);
    } finally {
      await sh(m.vm, "ip netns delete prompthost");
    }
  });

  test("left no build state behind", async () => {
    assert.equal((await sh(m.vm, "ls /etc/apt/sources.list.d")).trim(), "debian.sources");
    assert.equal(await sh(m.vm, "ls -A /opt"), "");
    assert.equal(await sh(m.vm, "ls /var/tmp"), "");
  });
});

/** The files disk/elgg/php84.diff changes, with the lines it adds and removes. */
function elggFixes(): { file: string; added: string[]; removed: string[] }[] {
  const files: { file: string; added: string[]; removed: string[] }[] = [];
  for (const line of readFileSync(join(ROOT, "disk", "elgg", "php84.diff"), "utf8").split("\n")) {
    const target = /^\+\+\+ b(\/\S+)/.exec(line);
    if (target) files.push({ file: target[1], added: [], removed: [] });
    else if (line.startsWith("--- ")) continue;
    else if (line.startsWith("+")) files.at(-1)!.added.push(line.slice(1));
    else if (line.startsWith("-")) files.at(-1)!.removed.push(line.slice(1));
  }
  return files;
}

describe("web labs", { timeout: 900_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 2048, cpus: 2 });
  });
  after(async () => {
    await m?.stop();
  });

  test("has Firefox ESR 153, PHP 8.4, MariaDB 11.8 and Python's websockets", async () => {
    assert.match(await sh(m.vm, "firefox-esr --version", { timeoutMs: 120_000 }), /^Mozilla Firefox 153\./);
    assert.match(await sh(m.vm, "php -v"), /^PHP 8\.4\./);
    assert.match(await sh(m.vm, "mariadbd --version 2>/dev/null"), /\b11\.8\./);
    await sh(m.vm, "python3 -c 'import websockets'", { timeoutMs: 120_000 });
  });

  test("has no Mesa: Firefox draws in software", async () => {
    const installed = await run(m.vm, "dpkg-query -W -f '${db:Status-Abbrev}${Package}\\n' libgl1-mesa-dri libegl-mesa0 libglx-mesa0 libgbm1 2>/dev/null | grep '^ii' || true");
    assert.equal(installed.stdout.trim(), "");
  });

  test("has MariaDB's packaged data directory", async () => {
    assert.equal((await sh(m.vm, "stat -c %U /var/lib/mysql")).trim(), "mysql");
    await sh(m.vm, "test -d /var/lib/mysql/mysql");
  });

  test("has SEED's Elgg 3.3.3 with the PHP 8.4 fixes", async () => {
    // version.php reads the release from Elgg's composer.json.
    assert.equal(await sh(m.vm, `php -r 'require "/var/www/elgg/vendor/elgg/elgg/version.php"; echo $release;'`), "3.3.3");
    const fixes = elggFixes();
    assert.equal(fixes.length, 3);
    for (const { file, added, removed } of fixes) {
      await sh(m.vm, `php -l ${file}`);
      const lines = (await sh(m.vm, `cat ${file}`)).split("\n");
      assert.ok(lines.some((l) => l.includes("WebSeed:")), `${file} has no WebSeed: comment`);
      for (const l of added) assert.ok(lines.includes(l), `${file} lacks the line ${JSON.stringify(l)}`);
      for (const l of removed) assert.ok(!lines.includes(l), `${file} still has the line ${JSON.stringify(l)}`);
    }
    assert.ok(fixes.some((f) => f.added.includes("    public function query($query = null, $fetchMode = null, ...$fetchModeArgs)")));
  });

  test("keeps Apache on the event MPM, without PHP", async () => {
    const mods = await sh(m.vm, "apache2ctl -M 2>/dev/null");
    assert.match(mods, /^ mpm_event_module /m);
    assert.doesNotMatch(mods, /php_module/);
    await sh(m.vm, "test -f /etc/apache2/mods-available/php8.4.load");
  });

  test("has the web labs' helpers", async () => {
    assert.equal(await sh(m.vm, "stat -c '%a %U:%G' /usr/local/bin/seed-browser"), "755 root:root\n");
    assert.equal(
      await sh(m.vm, "cd /usr/local/lib/seed && stat -c '%a %U:%G' web.sh victim.py elgg.py twophase.py webseed-prepend.php firefox firefox/user.js firefox/userChrome.css"),
      "644 root:root\n".repeat(5) + "755 root:root\n" + "644 root:root\n".repeat(2),
    );
    // Firefox's policy (no add-on, locked preferences) is root's: seed can neither change it nor put another in its place.
    assert.equal(await sh(m.vm, "stat -c '%a %U:%G' /etc/firefox /etc/firefox/policies /etc/firefox/policies/policies.json"), "755 root:root\n".repeat(2) + "644 root:root\n");
    await sh(m.vm, `python3 -c 'import sys; sys.path.insert(0, "/usr/local/lib/seed"); import victim, elgg; victim._load()'`, { timeoutMs: 120_000 }); // _load: websockets, imported by the first Victim
  });

  test("has unkernel's Wayland launcher and relay", async () => {
    const out = await sh(m.vm, "/usr/lib/kw/wlandr --version");
    assert.match(out, /^wlandr 0\.1\.0-261208-e72f4c9$/m);
    assert.match(out, /^features: .*\blink-on-demand\b/m);
    await sh(m.vm, "test -x /usr/lib/kw/bin/wland");
  });

  test("disk.json records SEED's image layers", () => {
    const meta = JSON.parse(readFileSync(join(dirname(diskPath()), "disk.json"), "utf8"));
    const images = JSON.parse(readFileSync(join(ROOT, "disk", "images.json"), "utf8")).map(({ patch: _, ...image }: Record<string, unknown>) => image);
    assert.deepEqual(meta.images, images);
  });
});
