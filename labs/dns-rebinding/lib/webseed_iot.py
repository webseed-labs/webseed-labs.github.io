"""WebSeed: SEED's IoT server (rebind_iot, unchanged, read-only in the lab's
bundle) with what Check 03 needs. setup.sh runs it as root in the host iot:

    cd /opt/seed/lab/lib && python3 -m flask --app webseed_iot run --host 0.0.0.0 --port 80

- Each request that comes with someone else's name in its Host header (not
  www.seediot32.com or 192.168.60.80), and each POST, is written to a log only
  root can read (LOG), one JSON object per line: when it came, the request
  line and the value it asked for, the Host header, the client's address, and
  the process that owns the client's end of the connection. A web page cannot
  choose the Host header of its requests (Firefox's devtools and privileged
  code can), so Check 03 does not rely on it alone: it also matches the entry
  to its victim tab's own request (below) and to local-dns's answers.
- Each logged request's reply carries a header with the log entry's id
  (X-WebSeed-Request): Check 03 matches it to the reply its victim's tab got.
- POST /webseed/reset, from inside this host only (127.0.0.1, which only root
  can reach, with ip netns exec), sets the temperature back to SEED's default
  and writes a mark into the log.
"""
import json
import os
import secrets
import socket
import sys
import time

from flask import abort, g, request

from rebind_iot import create_app

LOG = "/var/log/seed/iot-requests.log"
# The IoT device's own names: its own pages poll it every second, and are not logged.
OWN = {"www.seediot32.com", "192.168.60.80"}
HEADER = "X-WebSeed-Request"
# Where the student's Firefox and shells run: pid 1's network namespace (the lab machine itself).
MAIN_NET = "/proc/1/net/tcp"

app = create_app()


def _write(entry):
    line = (json.dumps(entry, separators=(",", ":")) + "\n").encode()
    fd = os.open(LOG, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    try:
        os.write(fd, line)
    finally:
        os.close(fd)


def _hex(addr, port):
    """An IPv4 address and port as /proc/net/tcp writes them (little-endian)."""
    return "%s:%04X" % (socket.inet_aton(addr)[::-1].hex().upper(), port)


def _inode(local, remote):
    """The inode of the socket from local to remote in the main namespace (0 if none)."""
    with open(MAIN_NET) as f:
        next(f)
        for line in f:
            p = line.split()
            if p[1] == local and p[2] == remote:
                return int(p[9])
    return 0


def _proc(pid):
    """(name, parent pid) of process pid."""
    with open(f"/proc/{pid}/stat") as f:
        s = f.read()
    name = s[s.find("(") + 1 : s.rfind(")")]
    return name, int(s[s.rfind(")") + 2 :].split()[1])


def _holds(pid, link):
    try:
        for fd in os.listdir(f"/proc/{pid}/fd"):
            try:
                if os.readlink(f"/proc/{pid}/fd/{fd}") == link:
                    return True
            except OSError:
                pass
    except OSError:
        pass
    return False


def owner(peer, server):
    """The process in the main namespace that owns the client's end of this
    connection: {"pid", "exe", "chain": [[pid, name], ...] up to pid 1}, or
    {} if none was found."""
    inode = _inode(_hex(*peer), _hex(*server))
    if not inode:
        return {}
    link = f"socket:[{inode}]"
    pids = [int(p) for p in os.listdir("/proc") if p.isdigit()]
    for pid in pids:
        if _holds(pid, link):
            chain, p = [], pid
            while p > 0 and len(chain) < 64:
                try:
                    name, parent = _proc(p)
                except (OSError, ValueError, IndexError):
                    break
                chain.append([p, name])
                p = parent
            try:
                exe = os.readlink(f"/proc/{pid}/exe")
            except OSError:
                exe = ""
            return {"pid": pid, "exe": exe, "chain": chain}
    return {}


@app.before_request
def _received():
    g.webseed_t = time.time()


@app.route("/webseed/reset", methods=("POST",))
def _reset():
    if request.remote_addr != "127.0.0.1":
        abort(404)
    app.temperature = app.config["DEFAULT_TEMPERATURE"]
    _write({"t": time.time(), "reset": request.args.get("mark", ""), "temperature": app.temperature})
    return "reset\n"


@app.after_request
def _log(resp):
    try:
        host = request.headers.get("Host", "")
        name = host.lower().rsplit(":", 1)[0] if host.count(":") == 1 else host.lower()
        if request.path == "/webseed/reset" or (request.method == "GET" and name in OWN):
            return resp
        t = time.monotonic()
        sock = request.environ.get("werkzeug.socket")
        server = sock.getsockname()[:2] if sock is not None else ("192.168.60.80", 80)
        peer = (request.remote_addr, int(request.environ.get("REMOTE_PORT", 0)))
        try:
            who = owner(peer, server)
        except (OSError, ValueError) as e:
            who = {"error": str(e)}
        rid = secrets.token_hex(8)
        resp.headers[HEADER] = rid
        _write({
            "t": g.webseed_t,
            "id": rid,
            "method": request.method,
            "path": request.path,
            "query": request.query_string.decode("latin-1"),
            "host": host,
            "peer": "%s:%d" % peer,
            "status": resp.status_code,
            # What the request asked for (SEED's server sets it on a 200); the server's temperature after
            # the request may already be another request's, since the server is threaded.
            "value": request.args.get("value"),
            "temperature": app.temperature,
            "owner": who,
            "lookup_ms": round((time.monotonic() - t) * 1000, 1),
        })
    except Exception as e:  # logging must never break SEED's server
        print("webseed: the request log failed:", e, file=sys.stderr)
    return resp
