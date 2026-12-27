import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { nodeFs } from "unkernel/node";
import { BUDGET, SLACK } from "../../src/budgets.ts";
import { record } from "../../src/measure.ts";
import { ROOT } from "../../src/paths.ts";
import { bootVm, run, sh, type Vm } from "../../src/vm/boot.ts";

describe("S5: compute under emulation", { timeout: 1_800_000 * SLACK }, () => {
  let m: Vm;
  before(async () => {
    m = await bootVm({ memoryMiB: 512, cpus: 2, mounts: { "/opt/labs": { fs: nodeFs(join(ROOT, "labs")), readOnly: true } } });
  });
  after(async () => {
    await m?.stop();
  });

  test("compiling a lab program takes under 10 s", async () => {
    const dynamic = await run(m.vm, "cd /tmp && gcc -o synflood /opt/labs/tcp-attacks/files/volumes/synflood.c", { timeoutMs: 300_000 });
    assert.equal(dynamic.exitCode, 0, dynamic.stderr);
    const staticBuild = await run(m.vm, "cd /tmp && gcc -static -o synflood-static /opt/labs/tcp-attacks/files/volumes/synflood.c", { timeoutMs: 300_000 });
    assert.equal(staticBuild.exitCode, 0, staticBuild.stderr);
    const stack = await run(m.vm, "cd /tmp && gcc -DBUF_SIZE=100 -DSHOW_FP -z execstack -fno-stack-protector -static -o stack-L1 /opt/labs/buffer-overflow-arm64/files/server-code/stack.c", { timeoutMs: 300_000 });
    assert.equal(stack.exitCode, 0, stack.stderr);
    const ms = { synflood: dynamic.ms, synfloodStatic: staticBuild.ms, stackStatic: stack.ms };
    console.log("gcc (ms):", ms);
    record("s5", "compile", ms);
    assert.ok(dynamic.ms <= BUDGET.compileMs * SLACK, `gcc synflood.c took ${Math.round(dynamic.ms)} ms`);
  });

  test("records scapy's import time", async () => {
    const cold = await run(m.vm, "python3 -c 'import scapy.all'", { timeoutMs: 300_000 });
    assert.equal(cold.exitCode, 0, cold.stderr);
    const warm = await run(m.vm, "python3 -c 'import scapy.all'", { timeoutMs: 300_000 });
    console.log(`import scapy.all: ${Math.round(cold.ms)} ms cold, ${Math.round(warm.ms)} ms warm`);
    record("s5", "scapyImport", { coldMs: cold.ms, warmMs: warm.ms });
  });

  test("records how fast Scapy sends packets", async () => {
    // A dummy interface gives the packets a route; nothing receives them. Nothing answers ARP
    // either, and send() would wait about 2 s per packet for a reply, so the cache holds the
    // address (a real LAN's peer answers once).
    const r = await sh(m.vm, `ip link add seed0 type dummy && ip link set seed0 up && ip addr add 10.9.0.1/24 dev seed0 && python3 -c '
import time
from scapy.all import IP, TCP, conf, send
conf.netcache.arp_cache["10.9.0.5"] = "02:00:00:00:00:05"
pkt = IP(src="10.9.0.99", dst="10.9.0.5")/TCP(dport=23, flags="S")
t = time.time()
send(pkt, count=200, verbose=0)
print(round(200 / (time.time() - t), 1))'`, { timeoutMs: 300_000 });
    const perSecond = Number(r.trim());
    console.log(`scapy send(): ${perSecond} packets/s`);
    record("s5", "scapySend", { perSecond, arpCached: true });
    assert.ok(perSecond > 0);
  });

  test("gdb can stop a program at a breakpoint", async () => {
    const out = await sh(m.vm, "cd /tmp && printf 'int main(void) { return 0; }\\n' > g.c && gcc -g -o g g.c && gdb -batch -ex 'break main' -ex run -ex 'info registers pc' ./g 2>&1", { timeoutMs: 300_000 });
    assert.match(out, /Breakpoint 1, main/);
  });

  test("md5collgen makes a collision in under 5 minutes, as a rule", { timeout: 1_200_000 * SLACK }, async () => {
    // SEED's static build, on the disk. Spec S5: a collision under 5 minutes (times SLACK on a CI runner). Its search
    // is random, with a long tail (23.7 to 158.2 s on the reference laptop), so the middle of three runs must be in
    // time, and each must finish within the run's own limit; one run went past 15 minutes on a CI runner.
    const times: number[] = [];
    for (let i = 1; i <= 3; i++) {
      const r = await run(
        m.vm,
        `cd /tmp && rm -rf mc${i} && mkdir mc${i} && cd mc${i} && head -c 64 /dev/urandom > prefix.bin && md5collgen -p prefix.bin -o a.bin b.bin >/dev/null && md5sum a.bin b.bin && cmp -s a.bin b.bin; echo cmp=$?`,
        { timeoutMs: 600_000 * SLACK },
      );
      assert.equal(r.exitCode, 0, r.stderr);
      const sums = [...r.stdout.matchAll(/^([0-9a-f]{32})  /gm)].map((x) => x[1]);
      assert.equal(sums.length, 2, r.stdout);
      assert.equal(sums[0], sums[1], "the two files have the same md5");
      assert.match(r.stdout, /cmp=1/, "the two files differ");
      console.log(`md5collgen run ${i}: ${(r.ms / 1000).toFixed(1)} s`);
      times.push(r.ms);
    }
    record("s5", "md5collgen", { ms: times });
    const middle = [...times].sort((a, b) => a - b)[1];
    assert.ok(middle < 300_000 * SLACK, `md5collgen's middle run took ${Math.round(middle / 1000)} s`); // 5 minutes on the reference laptop
  });
});
