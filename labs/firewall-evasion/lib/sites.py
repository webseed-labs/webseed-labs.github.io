#!/usr/bin/env python3
# The Internet's stand-in web sites, served from the VM (the main namespace), which is the Internet's
# gateway. One small server answers on each site's address; the page depends on the Host header.
# Every request is recorded as "<source address> <path>" in a file only root can read: the Checks use
# it to see where a request really came from.
import http.server
import sys
import threading

SITES = {
    "www.example.com": "93.184.216.34",
    "www.example.net": "198.51.100.20",
    "www.example.org": "203.0.113.30",
}
LOG = "/var/lib/seed/evasion/requests.log"


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"

    def do_GET(self):
        host = (self.headers.get("Host") or "").split(":")[0].lower()
        name = host if host in SITES else "www.example.com"
        with LOCK:
            with open(LOG, "a") as f:
                f.write("%s %s\n" % (self.client_address[0], self.path))
        body = ("<!doctype html><html><head><title>%s</title></head><body><h1>%s</h1>"
                "<p>This is a stand-in for %s, served inside the lab.</p></body></html>\n" % (name, name, name)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


LOCK = threading.Lock()
servers = []
for addr in SITES.values():
    s = http.server.ThreadingHTTPServer((addr, 80), Handler)
    s.daemon_threads = True
    servers.append(s)
for s in servers[1:]:
    threading.Thread(target=s.serve_forever, daemon=True).start()
print("serving", ", ".join(SITES.values()), flush=True)
servers[0].serve_forever()
