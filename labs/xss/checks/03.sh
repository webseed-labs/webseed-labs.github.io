#!/bin/bash
# Task 3: Alice, logged in, opens Samy's profile in a victim tab of the
# student's Firefox (victim.py); passes if, during that visit, a request that
# carries her Elgg session cookie reaches the attacker, 10.9.0.1:5555. The
# Check captures that traffic itself (tcpdump on lo, as root, for the visit
# only), so whatever listens there (the student's nc) sees it as usual. If
# nothing listens, the Check listens there itself during the visit, so that
# the request can be sent. The Check logs Alice in just before the visit, so
# the cookie's value is new: nothing sent beforehand can contain it. The
# Check ends within xss.BUDGET seconds of its start: its setup takes at most
# about 4 s, and stopping tcpdump at most about 1.5 s.
exec python3 -I - <<'PY'
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
sys.path.insert(0, "/opt/seed/lab/lib")
import xss  # first: the Check's time counts from here
from victim import Victim, VictimError

ATTACKER, PORT = "10.9.0.1", 5555


def listening():
    """True if something listens on PORT for ATTACKER's address."""
    try:
        out = subprocess.run(["ss", "-Hltn"], capture_output=True, text=True, timeout=1.5).stdout
    except subprocess.TimeoutExpired:
        return False
    for line in out.splitlines():
        f = line.split()
        if len(f) >= 4:
            addr, _, port = f[3].rpartition(":")
            if port == str(PORT) and addr.strip("[]") in ("0.0.0.0", "*", "::", ATTACKER, "::ffff:" + ATTACKER):
                return True
    return False


class Listener:
    """The Check's own listener on ATTACKER:PORT, for the visit: it reads each
    request and answers 204, so that the page does not wait for it."""

    def __init__(self):
        self.sock = socket.socket()
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind((ATTACKER, PORT))
        self.sock.listen(8)
        self.sock.settimeout(0.2)
        self.done = threading.Event()
        threading.Thread(target=self.run, daemon=True).start()

    def run(self):
        while not self.done.is_set():
            try:
                c, _ = self.sock.accept()
            except socket.timeout:
                continue
            except OSError:
                return
            threading.Thread(target=self.serve, args=(c,), daemon=True).start()

    def serve(self, c):
        c.settimeout(2)
        data = b""
        try:
            while b"\r\n\r\n" not in data and len(data) < 65536:
                chunk = c.recv(4096)
                if not chunk:
                    break
                data += chunk
            c.sendall(b"HTTP/1.1 204 No Content\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
        except OSError:
            pass
        finally:
            c.close()

    def close(self):
        self.done.set()
        self.sock.close()


tmp = tempfile.mkdtemp(prefix="xss-check-")  # root's, mode 700
pcap = os.path.join(tmp, "capture")


def captured():
    try:
        with open(pcap, "rb") as f:
            return f.read()
    except OSError:
        return b""


alice = xss.login_soon("alice")
dump = own = cookie = error = None
seen = False
try:
    # tcpdump stops by itself if this Check is killed (timeout, in its own
    # process group, so that the Check can stop both at once).
    dump = subprocess.Popen(["timeout", "-k", "1", "40", "tcpdump", "-i", "lo", "-n", "-U", "-s", "0", "-w", pcap,
                             f"tcp and dst host {ATTACKER} and dst port {PORT}"],
                            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                            start_new_session=True)
    ready = threading.Event()
    threading.Thread(target=lambda: (dump.stderr.readline(), ready.set()), daemon=True).start()
    if not listening():
        try:
            own = Listener()
        except OSError:
            own = None  # something started listening meanwhile
    if not ready.wait(2) or dump.poll() is not None:
        error = "The Check could not watch port 5555. Run the Check again."
    else:
        try:
            with Victim(deadline=xss.deadline(reserve=1.5)) as v:
                tab = v.tab()
                cookie = alice(v.left())
                tab.set_cookie(xss.HOST, "Elgg", cookie)
                arrived = lambda: cookie.encode() in captured()
                xss.load(tab, xss.SITE + "/profile/samy", v.left, stop=arrived)
                seen = xss.until(tab, arrived, 3, v.left)
                v.untouched()
        except (VictimError, RuntimeError) as e:
            error = e
finally:
    if own is not None:
        own.close()
    if dump is not None:
        dump.terminate()
        try:
            dump.wait(1)
        except subprocess.TimeoutExpired:
            try:
                os.killpg(dump.pid, signal.SIGKILL)
            except OSError:
                pass
            try:
                dump.wait(0.5)
            except subprocess.TimeoutExpired:
                pass
    data = captured()
    shutil.rmtree(tmp, ignore_errors=True)
# The capture first: a request with her cookie passes, whatever came after,
# if the student left the victim's tab alone.
if seen or (cookie is not None and cookie.encode() in data):
    try:
        v.untouched()  # also if the visit ended early: what its tab said
    except VictimError as e:
        print(e)
        sys.exit(1)
    sys.exit(0)
if error is not None:
    print(error)
    sys.exit(1)
if own is not None:
    print("Nothing was listening on port 5555 at 10.9.0.1, so the Check listened there itself while Alice, logged in, opened Samy's profile.")
else:
    print("Alice, logged in, opened Samy's profile.")
if b"HTTP/1." in data:
    print("A request reached 10.9.0.1:5555, but it did not carry her cookie.")
else:
    print("No request with her cookie reached 10.9.0.1:5555.")
sys.exit(1)
PY
