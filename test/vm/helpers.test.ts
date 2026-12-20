import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { ROOT } from "../../src/paths.ts";
import { bootVm, debianImage, run, sh, type Vm } from "../../src/vm/boot.ts";

const LIB = ". /usr/local/lib/seed/lab.sh; set -euo pipefail; ";
const PERL_LISTENER = `perl -MSocket -e 'socket(S, PF_INET, SOCK_STREAM, 0) or die; setsockopt(S, SOL_SOCKET, SO_REUSEADDR, 1); bind(S, sockaddr_in(4444, INADDR_ANY)) or die; listen(S, 5) or die; sleep 1000'`;

describe("lab.sh, seedsh and seedhosts on unkernel's Debian", { timeout: 900_000 }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({
      distro: await debianImage(),
      mounts: {
        "/opt/rootfs": { fs: nodeFs(join(ROOT, "disk", "rootfs")), readOnly: true },
        "/opt/seed/lab": { fs: { files: { "a.txt": "A\n", "run.py": "#!/usr/bin/env python3\n", sub: { "b.txt": "B\n" } } }, readOnly: true },
      },
    });
    // What provision.sh does on the real disk.
    await sh(m.vm, [
      "useradd --create-home --shell /bin/bash seed",
      "ln -sfn /opt/rootfs/usr/local/lib/seed /usr/local/lib/seed",
      "install -m 0755 /opt/rootfs/usr/local/bin/seedsh /opt/rootfs/usr/local/bin/seedhosts /usr/local/bin/",
      "printf 'seed ALL=(ALL:ALL) NOPASSWD: ALL\\n' > /etc/sudoers.d/seed",
      "chmod 440 /etc/sudoers.d/seed",
    ].join(" && "));
  });
  after(async () => {
    await m?.stop();
  });

  test("seed_lab_files copies once, owned by seed, with scripts executable", async () => {
    await sh(m.vm, LIB + "seed_lab_files");
    assert.equal(
      await sh(m.vm, "cd /home/seed/lab && stat -c '%n %U %a' . a.txt run.py sub sub/b.txt"),
      ". seed 755\na.txt seed 644\nrun.py seed 755\nsub seed 755\nsub/b.txt seed 644\n",
    );
    await sh(m.vm, "echo changed > /home/seed/lab/a.txt");
    await sh(m.vm, LIB + "seed_lab_files");
    assert.equal(await sh(m.vm, "cat /home/seed/lab/a.txt"), "changed\n");
  });

  test("seed_install replaces a program only when it differs", async () => {
    await sh(m.vm, "printf one > /tmp/p1; printf two > /tmp/p2");
    await sh(m.vm, LIB + "seed_install /tmp/p1 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "stat -c %a /opt/seed/run/x/prog; cat /opt/seed/run/x/prog"), "755\none");
    const inode = await sh(m.vm, "stat -c %i /opt/seed/run/x/prog");
    await sh(m.vm, LIB + "seed_install /tmp/p1 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "stat -c %i /opt/seed/run/x/prog"), inode);
    await sh(m.vm, LIB + "seed_install /tmp/p2 /opt/seed/run/x/prog");
    assert.equal(await sh(m.vm, "cat /opt/seed/run/x/prog"), "two");
  });

  test("seed_addr adds an address once", async () => {
    await sh(m.vm, LIB + "seed_addr 10.9.0.80/24; seed_addr 10.9.0.80/24; seed_addr 10.9.0.81/24");
    assert.equal((await sh(m.vm, "ip -4 -o addr show dev seed0 | grep -c ' 10.9.0.80/24 '")).trim(), "1");
    assert.match(await sh(m.vm, "ip -4 -o addr show dev seed0"), / 10\.9\.0\.81\/24 /);
  });

  test("seed_lan and seed_host build a LAN of namespaces, idempotently", async () => {
    const lan = LIB + "seed_lan seednet 10.9.0.1/24; seed_host hosta seednet 10.9.0.5/24 10.9.0.1; seed_host hostb seednet 10.9.0.6/24 10.9.0.1";
    await sh(m.vm, lan);
    await sh(m.vm, lan);
    assert.equal((await sh(m.vm, "ip -n hosta -4 -o addr show dev eth0 | wc -l")).trim(), "1");
    assert.match(await sh(m.vm, "ip -n hosta -4 -o addr show dev eth0"), / 10\.9\.0\.5\/24 /);
    assert.match(await sh(m.vm, "ip -n hosta route show default"), /default via 10\.9\.0\.1 dev eth0/);
    assert.match(await sh(m.vm, "ip -o link show v-hosta"), /master seednet/);
    // Through the bridge: a closed port answers with a reset, so ARP and IP work.
    const toB = await run(m.vm, "ip netns exec hosta bash -c 'exec 3<>/dev/tcp/10.9.0.6/9' 2>&1");
    assert.match(toB.stdout, /Connection refused/);
    assert.match(await sh(m.vm, "ip -n hosta neigh show 10.9.0.6"), /lladdr/);
    const toMain = await run(m.vm, "ip netns exec hosta bash -c 'exec 3<>/dev/tcp/10.9.0.1/9' 2>&1");
    assert.match(toMain.stdout, /Connection refused/);
  });

  test("seed_link gives a host a second interface, so it can route between two LANs", async () => {
    await sh(m.vm, LIB + [
      "seed_lan lk-a", "seed_lan lk-b",
      "seed_host lk-r lk-a 10.77.1.1/24",
      "seed_link lk-r eth1 lk-b 10.77.2.1/24",
      "seed_link lk-r eth1 lk-b 10.77.2.1/24",
      "seed_host lk-x lk-a 10.77.1.5/24 10.77.1.1",
      "seed_host lk-y lk-b 10.77.2.5/24 10.77.2.1",
      "ip netns exec lk-r sysctl -qw net.ipv4.ip_forward=1",
    ].join("; "));
    assert.equal(await sh(m.vm, "ip -n lk-r -4 -o addr show dev eth1 | awk '{print $4}'"), "10.77.2.1/24\n");
    assert.match(await sh(m.vm, "ip -d link show v1-lk-r"), /master lk-b/);
    // Stock Debian has no ping: a closed port's reset, routed through lk-r, shows the path works.
    const across = await run(m.vm, "ip netns exec lk-x bash -c 'exec 3<>/dev/tcp/10.77.2.5/9' 2>&1");
    assert.match(across.stdout, /Connection refused/);
    const bad = await run(m.vm, LIB + "seed_link lk-r wlan0 lk-b 10.77.3.1/24");
    assert.notEqual(bad.exitCode, 0);
    assert.match(bad.stderr, /seed_link: wlan0 must be eth1 to eth9/);
  });

  test("seed_daemon starts once, in the host, and outlives setup", async () => {
    const start = LIB + "seed_daemon sleeper hosta /tmp sleep 1000";
    await sh(m.vm, start);
    const pid = (await sh(m.vm, "cat /run/seed/sleeper.pid")).trim();
    await sh(m.vm, start);
    assert.equal((await sh(m.vm, "cat /run/seed/sleeper.pid")).trim(), pid);
    assert.equal((await sh(m.vm, `ps -o comm= -p ${pid}`)).trim(), "sleep");
    assert.equal((await sh(m.vm, "pgrep -c -f '^sleep 1000$'")).trim(), "1");
    assert.equal(await sh(m.vm, `readlink /proc/${pid}/ns/net`), await sh(m.vm, "ip netns exec hosta readlink /proc/self/ns/net"));
  });

  test("seed_daemon appends output to its log", async () => {
    await sh(m.vm, LIB + "seed_daemon echoer - / bash -c 'echo hello-log'");
    assert.match(
      await sh(m.vm, "for i in $(seq 50); do grep -q hello-log /var/log/seed/echoer.log && break; sleep 0.1; done; cat /var/log/seed/echoer.log"),
      /hello-log/,
    );
  });

  test("seed_wait_tcp waits for a listener, on an address if given", async () => {
    const none = await run(m.vm, LIB + "seed_wait_tcp hostb 4444", { timeoutMs: 30_000 });
    assert.equal(none.exitCode, 1);
    assert.match(none.stderr, /nothing listens on port 4444 in hostb/);
    await sh(m.vm, LIB + `seed_daemon listener hostb / ${PERL_LISTENER}`);
    await sh(m.vm, LIB + "seed_wait_tcp hostb 4444");
    await sh(m.vm, LIB + "seed_wait_tcp hostb 4444 0.0.0.0");
    const wrong = await run(m.vm, LIB + "seed_wait_tcp hostb 4444 10.9.0.77", { timeoutMs: 30_000 });
    assert.equal(wrong.exitCode, 1);
  });

  test("seedsh opens a root shell in the host's namespace", async () => {
    const out = await sh(m.vm, "seedsh hosta", {
      user: "seed",
      input: 'ip -4 -o addr show dev eth0\nid -un\necho "PS1=$PS1"\nexit\n',
    });
    assert.match(out, / 10\.9\.0\.5\/24 /);
    assert.match(out, /^root$/m);
    assert.match(out, /PS1=\\u@hosta:\\w\\\$ /);
    const bad = await run(m.vm, "seedsh nosuch", { user: "seed" });
    assert.equal(bad.exitCode, 1);
    assert.match(bad.stderr, /no host named nosuch/);
  });

  test("seedhosts lists the hosts and their addresses", async () => {
    const out = await sh(m.vm, "seedhosts", { user: "seed" });
    assert.match(out, /^main +.*10\.9\.0\.1/m);
    assert.match(out, /^hosta +10\.9\.0\.5$/m);
    assert.match(out, /^hostb +10\.9\.0\.6$/m);
  });
});
