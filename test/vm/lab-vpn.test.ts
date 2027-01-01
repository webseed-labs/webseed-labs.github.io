import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { LABS_DIR, loadLab } from "../../src/lab/load.ts";
import { run, sh } from "../../src/vm/boot.ts";
import { runCheck, startLab, type LabVm } from "../../src/vm/lab.ts";

// A stand-in for traffic between client and server, used only to test how Check 03 judges a capture.
// It echoes messages and carries no tunnel: nothing is read from or written to a TUN device. Modes:
//   tls     a TLS connection (a throwaway self-signed certificate), an echo
//   plain   TLS-looking record headers (17 03 03 and a length) around the bytes in the clear
//   xor     the same headers around the bytes XORed with one fixed byte
//   junk    bytes in the clear with no record headers
//   udp     datagrams
const FIXTURE = String.raw`
import os, socket, ssl, struct, sys, time
mode, role, size, pat = sys.argv[1], sys.argv[2], int(sys.argv[3]), bytes.fromhex(sys.argv[4])
late = sys.argv[5] if len(sys.argv) > 5 else None
ADDR = ("10.9.0.11", 4443)
def message():
    return (os.urandom(8) + pat * (size // 16 + 1))[:size]
def recvn(s, n):
    d = b""
    while len(d) < n:
        c = s.recv(n - len(d))
        if not c:
            raise EOFError
        d += c
    return d
def put(s, b):
    if mode == "xor":
        b = bytes(x ^ 0x5A for x in b)
    if mode in ("plain", "xor"):
        b = b"\x17\x03\x03" + struct.pack(">H", len(b)) + b
    s.sendall(b)
def get(s):
    if mode in ("plain", "xor"):
        h = recvn(s, 5)
        return h + recvn(s, struct.unpack(">H", h[3:])[0])
    return s.recv(65536) if mode == "junk" else recvn(s, size)
if mode == "udp":
    if role == "server":
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.bind(("0.0.0.0", 4443))
        for _ in range(5):
            d, a = s.recvfrom(4000)
            s.sendto(d, a)
    else:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(3)
        for _ in range(5):
            s.sendto(message(), ADDR)
            s.recvfrom(4000)
    sys.exit(0)
if role == "server":
    l = socket.socket()
    l.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    l.bind(("0.0.0.0", 4443))
    l.listen(1)
    c, _ = l.accept()
    if mode == "tls":
        x = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        x.load_cert_chain("/tmp/fx/fx.crt", "/tmp/fx/fx.key")
        c = x.wrap_socket(c, server_side=True)
    c.settimeout(10)
    try:
        for _ in range(5):
            if mode in ("plain", "xor"):
                h = recvn(c, 5)
                c.sendall(h + recvn(c, struct.unpack(">H", h[3:])[0]))
            elif mode == "tls":
                c.sendall(recvn(c, size))
            else:
                c.sendall(c.recv(65536))
    except (EOFError, OSError):
        pass
else:
    s = socket.create_connection(ADDR, timeout=10)
    if mode == "tls":
        x = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        x.check_hostname = False
        x.verify_mode = ssl.CERT_NONE
        s = x.wrap_socket(s)
    for i in range(5):
        if i == 1 and late:
            open(late + ".up", "w").close()
            while not os.path.exists(late):
                time.sleep(0.1)
        put(s, message())
        get(s)
`;

const GO = String.raw`
# usage: go.sh MODE LATE(0|1) SIZE PATTERN: captures like Check 03 does, runs the stand-in, judges the capture.
mode=$1 late=$2 size=$3 pat=$4
cd /tmp/fx
rm -f cap.pcap go go.up cap.log srv.log cli.log
(ip netns exec server setsid timeout 20 python3 fx.py $mode server $size $pat > srv.log 2>&1 &)
for i in $(seq 50); do
	[ $mode = udp ] && break
	ip netns exec server ss -Hltn | awk '{n = split($4, a, ":"); if (a[n] == "4443") up = 1} END {exit !up}' && break
	sleep 0.1
done
startcap() {
	tcpdump --immediate-mode -U -n -Z root -i seednet -w cap.pcap "ip and host 10.9.0.5 and host 10.9.0.11" > cap.log 2>&1 &
	CAP=$!
	for i in $(seq 40); do grep -F listening cap.log >/dev/null && break; sleep 0.1; done
}
if [ "$late" = 1 ]; then
	(ip netns exec client timeout 20 python3 fx.py $mode client $size $pat /tmp/fx/go > cli.log 2>&1 &)
	for i in $(seq 100); do [ -e go.up ] && break; sleep 0.1; done
	startcap
	touch go
	sleep 2
else
	startcap
	ip netns exec client timeout 20 python3 fx.py $mode client $size $pat > cli.log 2>&1
	sleep 0.5
fi
kill $CAP; wait $CAP 2>/dev/null
python3 /opt/seed/lab/lib/tlscap.py cap.pcap $pat $((size * 4))
echo "rc=$?"
`;

describe("VPN lab", { timeout: 1_200_000 }, () => {
  let m: LabVm;
  before(async () => {
    m = await startLab(await loadLab(join(LABS_DIR, "vpn")));
    assert.equal(m.setup.exitCode, 0, m.setup.stdout + m.setup.stderr);
  });
  after(async () => {
    await m?.close();
  });

  const ns = (host: string, cmd: string) => `ip netns exec ${host} ${cmd}`;
  const ping = (host: string, dest: string) => sh(m.vm, `${ns(host, `ping -n -c 1 -W 2 ${dest}`)} >/dev/null 2>&1 && echo up || echo down`).then((s) => s.trim());
  const routes = (host: string) => sh(m.vm, ns(host, "ip route show"));
  const rules = () => sh(m.vm, ns("server", "iptables -S FORWARD"));
  const put = (path: string, text: string) => sh(m.vm, `cat > ${path}`, { input: text });
  const hexpat = () => [...Array(16)].map(() => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");

  test("SEED's sample programs are in /home/seed/lab/volumes and build with GCC 14", async () => {
    const out = await sh(m.vm, "ls -l /home/seed/lab/volumes; ip netns exec client ls /home/seed/lab/volumes");
    for (const f of ["hostname.c", "login.c", "pipe.c"]) assert.match(out, new RegExp(`-rw[-r]*[^\\n]*seed[^\\n]*${f.replace(".", "\\.")}`), out);
    assert.match(out, /^pipe\.c$/m, out);
    const r = await sh(
      m.vm,
      "cd $(mktemp -d) && cp /home/seed/lab/volumes/*.c . && gcc -o hostname hostname.c && gcc -o login login.c -lcrypt && gcc -o pipe pipe.c && ./pipe && ./login seed dees && ./login seed wrong; true",
    );
    assert.match(r, /Child process received string: Hello, world!/);
    assert.match(r, /Result: 1/);
    assert.match(r, /Result: -1/);
  });

  test("WebSeed's samples build without a warning: tun.c shows a packet, and tlsclient and tlsserver talk over TLS", async () => {
    const dir = "/tmp/samples";
    const build = await sh(
      m.vm,
      `mkdir ${dir} && cd ${dir} && cp /home/seed/lab/volumes/{tun,tlsclient,tlsserver}.c . && gcc -Wall -o tun tun.c 2>&1 && gcc -Wall -o tlsserver tlsserver.c -lssl -lcrypto 2>&1 && gcc -Wall -o tlsclient tlsclient.c -lssl -lcrypto 2>&1`,
      { timeoutMs: 120_000 },
    );
    assert.equal(build.trim(), "");
    await sh(m.vm, `cd ${dir} && openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj /CN=test -keyout server.key -out server.crt 2>/dev/null`, { timeoutMs: 60_000 });
    const tls = await sh(m.vm, `cd ${dir}; ip netns exec server timeout 10 ./tlsserver >server.log 2>&1 & sleep 2; cd ${dir}; ${ns("client", "./tlsclient 10.9.0.11")} 2>&1`, { timeoutMs: 30_000 });
    assert.match(tls, /Connected with TLS_\S+\nReceived: Hello/, tls);
    const tun = await sh(
      m.vm,
      `cd ${dir}; ip netns exec client timeout 6 stdbuf -oL ./tun >tun.log 2>&1 & sleep 1; ip netns exec client ifconfig tun0 192.168.53.5/24 up; ip netns exec client ping -c 1 -W 1 192.168.53.1 >/dev/null; sleep 6; cat ${dir}/tun.log`,
      { timeoutMs: 30_000 },
    );
    assert.match(tun, /^Interface: tun0\n84 bytes: 192\.168\.53\.5 --> 192\.168\.53\.1$/m, tun);
  });

  test("the machines are as the lab says", async () => {
    const hosts = await sh(m.vm, "seedhosts");
    for (const re of [/main\s+10\.9\.0\.1/, /client\s+10\.9\.0\.5/, /client2\s+10\.9\.0\.6/, /server\s+10\.9\.0\.11 192\.168\.60\.11/, /host-v\s+192\.168\.60\.5/]) assert.match(hosts, re, hosts);
    const fwd = (host: string) => sh(m.vm, ns(host, "sysctl -n net.ipv4.ip_forward")).then((s) => s.trim());
    assert.equal(await fwd("server"), "1");
    for (const h of ["client", "client2", "host-v"]) assert.equal(await fwd(h), "0", h);
    assert.equal((await sh(m.vm, "cat /proc/sys/net/ipv4/ip_forward")).trim(), "0", "the Internet's gateway does not forward");
    for (const h of ["client", "client2", "server"]) assert.match(await routes(h), /^default via 10\.9\.0\.1 /m, h);
    assert.match(await routes("host-v"), /^default via 192\.168\.60\.11 /m);
    const listening = await sh(m.vm, ns("host-v", "ss -Hltn | awk '{n = split($4, a, \":\"); if (a[n] == \"23\") up = 1} END {print up ? \"yes\" : \"no\"}'"));
    assert.equal(listening.trim(), "yes", "host-v listens on 23");
    assert.match(await sh(m.vm, "getent hosts server host-v client2"), /192\.168\.60\.5\s+host-v/);
  });

  test("Task 1: client reaches server, server reaches host-v, client cannot reach host-v", async () => {
    assert.equal(await ping("client", "10.9.0.11"), "up");
    assert.equal(await ping("client2", "10.9.0.11"), "up");
    assert.equal(await ping("client", "10.9.0.6"), "up");
    assert.equal(await ping("server", "192.168.60.5"), "up");
    assert.equal(await ping("client", "192.168.60.5"), "down");
    assert.equal(await ping("client2", "192.168.60.5"), "down");
    assert.equal(await ping("client", "192.168.60.11"), "down", "client cannot reach server's private side either");
  });

  test("a TUN device can be made in client and in server", async () => {
    const mk =
      "import fcntl,os,struct;f=os.open('/dev/net/tun',os.O_RDWR);r=fcntl.ioctl(f,0x400454ca,struct.pack('16sH',b'tun%d',0x1001));n=r[:16].split(b'\\0')[0].decode();print(n,open('/sys/class/net/'+n+'/tun_flags').read().strip())";
    for (const host of ["client", "client2", "server"]) {
      const out = await sh(m.vm, `${ns(host, `python3 -c "${mk}"`)}`);
      assert.match(out, /^tun0 0x1001$/m, `${host}: ${out}`);
    }
  });

  test("OpenSSL's headers and libraries link, and OpenSSL starts", async () => {
    await put(
      "/tmp/hello-ssl.c",
      `#include <stdio.h>
#include <openssl/ssl.h>
int main(void) {
  SSL_library_init();
  SSL_CTX *ctx = SSL_CTX_new(TLS_method());
  if (!ctx) { puts("SSL_CTX_new failed"); return 1; }
  printf("OpenSSL %s ready\\n", OpenSSL_version(OPENSSL_VERSION));
  SSL_CTX_free(ctx);
  return 0;
}
`,
    );
    const out = await sh(m.vm, "cd /tmp && gcc -o hello-ssl hello-ssl.c -lssl -lcrypto && ./hello-ssl", { user: "seed", timeoutMs: 120_000 });
    assert.match(out, /OpenSSL 3\.\d+\.\d+ .* ready/, out);
  });

  test("every Check fails on a fresh lab, within the budget, and leaves no rule behind", async () => {
    for (const id of ["02", "03"]) {
      const r = await runCheck(m, id);
      assert.equal(r.passed, false, `check ${id} passes on a fresh lab`);
      assert.ok(r.hint.length > 0 && r.hint.split("\n").length <= 20, `check ${id} has no usable hint`);
      assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
    }
    assert.equal((await rules()).trim(), "-P FORWARD ACCEPT");
  });

  test("a plain route does not pass, though it carries the traffic when forwarding is not blocked", async () => {
    try {
      await sh(m.vm, `${ns("client", "ip route add 192.168.60.0/24 via 10.9.0.11")}; ${ns("host-v", "ip route add 10.9.0.0/24 via 192.168.60.11")}`);
      assert.equal(await ping("client", "192.168.60.5"), "up", "the plain route works without the Check's block");
      for (const id of ["02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed with a plain route`);
        assert.match(r.hint, /TUN/, r.hint);
        assert.ok(r.ms < 5000, `check ${id} took ${r.ms} ms`);
      }
    } finally {
      await sh(m.vm, `${ns("client", "ip route del 192.168.60.0/24 via 10.9.0.11")}; ${ns("host-v", "ip route del 10.9.0.0/24 via 192.168.60.11")}; true`);
    }
  });

  test("a TUN route that plain routes bypass, or that nothing serves, does not pass", async () => {
    // Fixtures, no tunnel code: a TUN device nobody reads, a route to it that "ip route get" reports,
    // and policy rules that send ICMP and TCP by plain routes instead.
    try {
      await sh(
        m.vm,
        [
          "ip netns exec client ip tuntap add dev tunx mode tun",
          "ip netns exec client ip link set tunx up",
          "ip netns exec client ip route add 192.168.60.0/24 dev tunx",
        ].join("; "),
      );
      for (const id of ["02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed with a TUN nobody serves`);
        assert.doesNotMatch(r.hint, /TUN interface/, r.hint);
        assert.match(r.hint, /no reply/, r.hint);
      }
      await sh(
        m.vm,
        [
          "ip netns exec client ip route add 192.168.60.0/24 via 10.9.0.11 table 100",
          "ip netns exec client ip rule add ipproto icmp lookup 100",
          "ip netns exec host-v ip route add 10.9.0.0/24 via 192.168.60.11",
        ].join("; "),
      );
      assert.equal(await ping("client", "192.168.60.5"), "up", "the bypass works without the Check's block");
      for (const id of ["02", "03"]) {
        const r = await runCheck(m, id);
        assert.equal(r.passed, false, `check ${id} passed through a bypass`);
        assert.doesNotMatch(r.hint, /TUN interface/, `check ${id} should get past the TUN test: ${r.hint}`);
        assert.ok(r.ms < 10_000, `check ${id} took ${r.ms} ms`);
      }
      assert.equal((await rules()).trim(), "-P FORWARD ACCEPT");
    } finally {
      await sh(
        m.vm,
        [
          "ip netns exec client ip rule del ipproto icmp lookup 100",
          "ip netns exec client ip link del tunx",
          "ip netns exec client ip route flush table 100",
          "ip netns exec host-v ip route del 10.9.0.0/24 via 192.168.60.11",
        ]
          .map((c) => c + " || true")
          .join("; "),
      );
    }
  });

  test("a length sweep of echo requests from the server does not satisfy the witness", async () => {
    // No tunnel code: server, a root tab on the private LAN, sends an echo request of every length the
    // Checks can pick, with a pad of its own. The witness (host-v's filter) must not match any of them.
    const sweep = [
      "import socket, struct, time",
      "def ck(b):",
      "    if len(b) % 2: b += b'\\0'",
      "    s = sum(struct.unpack('!%dH' % (len(b) // 2), b))",
      "    s = (s >> 16) + (s & 0xffff); s += s >> 16",
      "    return ~s & 0xffff",
      "s = socket.socket(socket.AF_INET, socket.SOCK_RAW, socket.IPPROTO_ICMP)",
      "end = time.time() + 8",
      "while time.time() < end:",
      "    for n in range(100, 900):",
      "        h = struct.pack('!BBHHH', 8, 0, 0, 77, 1)",
      "        d = (b'\\0' * 16 + b'\\x5a' * n)[:n]",
      "        s.sendto(h[:2] + struct.pack('!H', ck(h + d)) + h[4:] + d, ('192.168.60.5', 0))",
    ].join("\n");
    try {
      await sh(m.vm, `cat >/tmp/sweep.py <<'PY'\n${sweep}\nPY`);
      await sh(m.vm, "(ip netns exec server setsid python3 /tmp/sweep.py >/dev/null 2>&1 </dev/null &); sleep 0.5");
      const out = await sh(
        m.vm,
        `bash -c '. /opt/seed/lab/lib/vpn.sh; f=$(mktemp); vpn_sniff_start "$f" 328 00112233445566778899aabbccddeeff; sleep 4; kill $VPN_SNIFFER 2>/dev/null; wait $VPN_SNIFFER 2>/dev/null; grep -c "ICMP echo request" "$f" || true'`,
        { timeoutMs: 60_000 },
      );
      assert.equal(out.trim().split("\n").pop(), "0", out);
      // Control: a request that does carry the pad (plain ping -p, not a Check passing) is seen, so the offset is right.
      const ctl = await sh(
        m.vm,
        `bash -c '. /opt/seed/lab/lib/vpn.sh; f=$(mktemp); vpn_sniff_start "$f" 328 00112233445566778899aabbccddeeff; ip netns exec server ping -n -c 1 -W 1 -s 300 -p 00112233445566778899aabbccddeeff 192.168.60.5 >/dev/null 2>&1; sleep 0.5; kill $VPN_SNIFFER 2>/dev/null; wait $VPN_SNIFFER 2>/dev/null; grep -c "ICMP echo request" "$f" || true'`,
        { timeoutMs: 60_000 },
      );
      assert.equal(ctl.trim().split("\n").pop(), "1", ctl);
    } finally {
      await sh(m.vm, "pkill -f 'python3 [/]tmp/sweep.py'; rm -f /tmp/sweep.py; true");
    }
  });

  test("a Check removes rules a killed Check left behind", async () => {
    await sh(m.vm, ns("server", "iptables -I FORWARD -i eth0 -o eth1 -m comment --comment webseed-vpn-1 -j DROP"));
    assert.match(await rules(), /webseed-vpn-1/);
    const r = await runCheck(m, "02");
    assert.equal(r.passed, false);
    assert.equal((await rules()).trim(), "-P FORWARD ACCEPT");
  });

  describe("how Check 03 judges what crosses seednet", () => {
    before(async () => {
      await sh(m.vm, "mkdir -p /tmp/fx && cd /tmp/fx && openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout fx.key -out fx.crt -subj /CN=fx -days 2 2>&1 | tail -1", { timeoutMs: 120_000 });
      await put("/tmp/fx/fx.py", FIXTURE);
      await put("/tmp/fx/go.sh", GO);
    });
    const judge = async (mode: string, late: boolean) => {
      const out = await sh(m.vm, `bash /tmp/fx/go.sh ${mode} ${late ? 1 : 0} ${400 + Math.floor(Math.random() * 300)} ${hexpat()}`, { timeoutMs: 90_000 });
      return { rc: /rc=(\d+)/.exec(out)?.[1], out };
    };

    test("TLS passes, with the handshake in the capture or without it", async () => {
      for (const late of [false, true]) {
        const r = await judge("tls", late);
        assert.equal(r.rc, "0", r.out);
        assert.match(r.out, /^TLS: \d+ bytes of application data/m);
      }
    });

    test("record headers around the bytes in the clear fail, because the ping's data shows", async () => {
      for (const late of [false, true]) {
        const r = await judge("plain", late);
        assert.equal(r.rc, "1", r.out);
        assert.match(r.out, /not encrypted/, r.out);
      }
    });

    test("record headers around the bytes XORed with a fixed byte fail, because the bytes are not random", async () => {
      const r = await judge("xor", false);
      assert.equal(r.rc, "1", r.out);
      assert.match(r.out, /neither random nor encrypted/, r.out);
    });

    test("bytes with no record headers, and UDP, fail", async () => {
      const junk = await judge("junk", false);
      assert.equal(junk.rc, "1", junk.out);
      assert.match(junk.out, /not encrypted/, junk.out);
      const udp = await judge("udp", false);
      assert.equal(udp.rc, "1", udp.out);
      assert.match(udp.out, /UDP/, udp.out);
    });

    test("ICMP between the two machines fails, and so does an empty capture", async () => {
      const out = await sh(
        m.vm,
        `cd /tmp/fx && (tcpdump --immediate-mode -U -n -Z root -i seednet -w icmp.pcap ip > icmp.log 2>&1 &) ; for i in $(seq 40); do grep -F listening icmp.log >/dev/null && break; sleep 0.1; done; ip netns exec client ping -n -c 2 -W 1 10.9.0.11 >/dev/null; sleep 0.5; pkill tcpdump; sleep 0.3; python3 /opt/seed/lab/lib/tlscap.py icmp.pcap 00112233445566778899aabbccddeeff 1000; echo rc=$?; python3 /opt/seed/lab/lib/tlscap.py /dev/null 00112233445566778899aabbccddeeff 1000; echo rc=$?`,
      );
      assert.match(out, /ICMP echo packet[^]*rc=1[^]*No packets between[^]*rc=1/, out);
    });
  });
});
