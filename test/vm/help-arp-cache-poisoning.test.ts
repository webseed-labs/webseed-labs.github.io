import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab, type Lab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { answerSteps } from "../../site/help.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

// What this test does NOT run verbatim, and why:
//   Task 1: the answer's commands belong to two terminals (the python sends on hostm, the
//     `arp -n`/`arp -d`/`ping` checks on hosta), so they are driven in their own namespaces
//     rather than as one script. The answer's own program is saved and run as the student runs it.
//   Task 2: Step 1 is run verbatim (task2-poison.py in the background) and asserted with Check 02.
//     Step 4's climax is interactive (a person logs into Telnet and types keys), so the Telnet
//     login is not reproduced; instead task2-mitm.py's byte-to-Z transform is exercised on a
//     controlled A->B netcat stream, which is exactly what that program does to Telnet keystrokes.
//   Task 3: the netcat session is interactive, so it is driven with background processes and a
//     one-shot client line. The answer's "forwarding on to connect, then off" convenience is
//     simplified to forwarding off throughout, with task3-mitm.py forwarding the handshake too;
//     the byte-replacement it demonstrates is identical.

const MAC_M = "02:42:0a:09:00:69";

describe("ARP Cache Poisoning help answers", { timeout: 1_800_000 }, () => {
  let m: LabVm;
  let lab: Lab;

  before(async () => {
    lab = await loadLab(join(LABS_DIR, "arp-cache-poisoning"));
    m = await startLab(lab);
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
    // Save every answer's files the way Save to the lab does: as seed, under ~/lab/answers.
    await run(m.vm, "mkdir -p /home/seed/lab/answers", { user: "seed" });
    for (const id of ["01", "02", "03"]) {
      for (const f of answerSteps(lab, id).files) {
        await run(m.vm, `cat > /home/seed/lab/answers/${f.name}`, { user: "seed", input: f.text });
      }
    }
    const ls = await sh(m.vm, "ls /home/seed/lab/answers");
    for (const f of ["task1-arp.py", "task2-poison.py", "task2-mitm.py", "task3-mitm.py"]) assert.match(ls, new RegExp(f), ls);
  });
  after(async () => {
    await m?.close();
  });

  const hostm = (cmd: string) => sh(m.vm, `ip netns exec hostm bash -c ${JSON.stringify(cmd)}`, { timeoutMs: 120_000 });
  const cacheA = () => sh(m.vm, "ip -n hosta neigh show 10.9.0.6 dev eth0 || true");
  const cacheB = () => sh(m.vm, "ip -n hostb neigh show 10.9.0.5 dev eth0 || true");
  const flushAll = () => sh(m.vm, "ip -n hosta neigh flush all; ip -n hostb neigh flush all");
  /** Waits for task2-poison.py's rounds to land in both caches: Scapy takes about five seconds to start, longer on a
   *  slow runner, and then poisons every few seconds, so a fixed wait can look before the first round. */
  const poisoned = async () => {
    for (let i = 0; i < 40; i++) {
      if ((await cacheA()).includes(MAC_M) && (await cacheB()).includes(MAC_M)) return;
      await sh(m.vm, "sleep 1");
    }
  };
  const seedCaches = async () => {
    // Make A and B hold each other's real MACs, then wait out the neighbour locktime so a forged
    // reply can overwrite them. This stands in for the hosts having already talked.
    await sh(m.vm, "ip netns exec hosta ping -n -c 1 -W 3 10.9.0.6 || true; ip netns exec hostb ping -n -c 1 -W 3 10.9.0.5 || true");
    await sh(m.vm, "sleep 2");
  };

  test("Task 1: a request poisons a fresh cache (Check 01 passes); a reply or gratuitous message only updates an existing entry", async () => {
    const F = "/home/seed/lab/answers/task1-arp.py";

    // Task 1.A (request): on a fresh cache it creates the forged entry.
    await flushAll();
    await hostm(`python3 ${F} request`);
    await sh(m.vm, "sleep 1");
    assert.match(await cacheA(), new RegExp(`lladdr ${MAC_M}`), "a request should put B's IP at M's MAC on a fresh cache");
    assert.equal((await runCheck(m, "01")).passed, true, "Check 01 should pass while the forged entry is in hosta's cache");

    // Task 1.B (reply), Scenario 2: B absent -> the reply creates nothing.
    await flushAll();
    await hostm(`python3 ${F} reply`);
    await sh(m.vm, "sleep 1");
    assert.equal((await cacheA()).trim(), "", "an unsolicited reply must not create a new entry");

    // Task 1.B (reply), Scenario 1: B present -> the reply overwrites it.
    await flushAll();
    await seedCaches();
    await hostm(`python3 ${F} reply`);
    await sh(m.vm, "sleep 1");
    assert.match(await cacheA(), new RegExp(`lladdr ${MAC_M}`), "a reply should overwrite an entry that already exists");

    // Task 1.C (gratuitous), Scenario 2: B absent -> nothing.
    await flushAll();
    await hostm(`python3 ${F} gratuitous`);
    await sh(m.vm, "sleep 1");
    assert.equal((await cacheA()).trim(), "", "a gratuitous message must not create a new entry");

    // Task 1.C (gratuitous), Scenario 1: B present -> overwrites.
    await flushAll();
    await seedCaches();
    await hostm(`python3 ${F} gratuitous`);
    await sh(m.vm, "sleep 1");
    assert.match(await cacheA(), new RegExp(`lladdr ${MAC_M}`), "a gratuitous message should overwrite an entry that already exists");
  });

  test("Task 2: task2-poison.py poisons both caches (Check 02 passes), and task2-mitm.py rewrites A's bytes to Z", async () => {
    try {
      // Step 1: seed the caches, then poison both continuously.
      await flushAll();
      await seedCaches();
      await sh(m.vm, "(ip netns exec hostm timeout 180 python3 /home/seed/lab/answers/task2-poison.py >/tmp/poison2.out 2>&1 &)");
      await poisoned();
      assert.match(await cacheA(), new RegExp(`lladdr ${MAC_M}`), "hosta's entry for B should be M's MAC");
      assert.match(await cacheB(), new RegExp(`lladdr ${MAC_M}`), "hostb's entry for A should be M's MAC");
      assert.equal((await runCheck(m, "02")).passed, true, "Check 02 should pass while both caches are poisoned");

      // Step 4 transform: forwarding off, run the sniff-and-spoof program, push a known A->B byte
      // stream through netcat, and confirm B receives only Z's.
      await sh(m.vm, "ip netns exec hostm sysctl -w net.ipv4.ip_forward=0");
      await sh(m.vm, "(ip netns exec hostm timeout 40 python3 /home/seed/lab/answers/task2-mitm.py >/tmp/mitm2.out 2>&1 &)");
      await sh(m.vm, "sleep 10"); // let Scapy's sniffer come up
      await sh(m.vm, "rm -f /tmp/ncz.out; (ip netns exec hostb timeout 20 nc -lp 9091 > /tmp/ncz.out 2>&1 &)");
      await sh(m.vm, "sleep 1; printf 'hello' | ip netns exec hosta nc -w 6 10.9.0.6 9091; sleep 3");
      const got = await sh(m.vm, "cat /tmp/ncz.out");
      assert.match(got, /^Z+$/, `B should receive only Z bytes, got ${JSON.stringify(got)} (mitm: ${await sh(m.vm, "cat /tmp/mitm2.out || true")})`);
    } finally {
      // The [t] keeps pkill's own shell (whose command line holds this pattern) from matching.
      await sh(m.vm, "pkill -f '[t]ask2-poison.py' || true; pkill -f '[t]ask2-mitm.py' || true; ip netns exec hostm sysctl -w net.ipv4.ip_forward=0 || true");
    }
  });

  test("Task 3: task3-mitm.py replaces the first name with the same number of A's over netcat", async () => {
    try {
      await flushAll();
      await seedCaches();
      await sh(m.vm, "(ip netns exec hostm timeout 120 python3 /home/seed/lab/answers/task2-poison.py >/tmp/poison3.out 2>&1 &)");
      await poisoned();
      assert.match(await cacheA(), new RegExp(`lladdr ${MAC_M}`), "hosta's entry for B should be M's MAC");
      assert.match(await cacheB(), new RegExp(`lladdr ${MAC_M}`), "hostb's entry for A should be M's MAC");

      await sh(m.vm, "ip netns exec hostm sysctl -w net.ipv4.ip_forward=0");
      await sh(m.vm, "(ip netns exec hostm timeout 40 python3 /home/seed/lab/answers/task3-mitm.py >/tmp/mitm3.out 2>&1 &)");
      await sh(m.vm, "sleep 10");
      await sh(m.vm, "rm -f /tmp/nc3.out; (ip netns exec hostb timeout 20 nc -lp 9092 > /tmp/nc3.out 2>&1 &)");
      await sh(m.vm, "sleep 1; printf 'hi Alice\\n' | ip netns exec hosta nc -w 6 10.9.0.6 9092; sleep 3");
      const got = await sh(m.vm, "cat /tmp/nc3.out");
      assert.match(got, /hi AAAAA/, `B should receive the name replaced by A's, got ${JSON.stringify(got)} (mitm: ${await sh(m.vm, "cat /tmp/mitm3.out || true")})`);
      // The replacement keeps the length, so the connection is not broken.
      assert.ok(!got.includes("Alice"), `the name should be gone, got ${JSON.stringify(got)}`);
    } finally {
      await sh(m.vm, "pkill -f '[t]ask2-poison.py' || true; pkill -f '[t]ask3-mitm.py' || true; ip netns exec hostm sysctl -w net.ipv4.ip_forward=0 || true");
    }
  });
});
