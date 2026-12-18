import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { diskPath } from "../../src/paths.ts";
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
    assert.ok(mb <= 350, `${mb} MB`);
  });

  test("has the seed account, password dees, with sudo", async () => {
    assert.equal(await sh(m.vm, "id -un; sudo -n id -un", { user: "seed" }), "seed\nroot\n");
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

  test("has the helpers", async () => {
    assert.equal(await sh(m.vm, "stat -c %a /usr/local/bin/seedsh /usr/local/bin/seedhosts /usr/local/bin/seedview"), "755\n755\n755\n");
    await sh(m.vm, "test -r /usr/local/lib/seed/lab.sh && test -r /usr/local/lib/seed/hostrc");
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
  });

  test("writes shell history after every command", async () => {
    // The shell is killed, so only PROMPT_COMMAND's "history -a" can have saved the line.
    await run(m.vm, "bash -i", { user: "seed", input: "echo webseed-history-marker\nkill -9 $$\n" });
    assert.match(await sh(m.vm, "cat ~/.bash_history", { user: "seed" }), /echo webseed-history-marker/);
  });

  test("left no build state behind", async () => {
    assert.equal((await sh(m.vm, "ls /etc/apt/sources.list.d")).trim(), "debian.sources");
    assert.equal(await sh(m.vm, "ls -A /opt"), "");
    assert.equal(await sh(m.vm, "ls /var/tmp"), "");
  });
});
