#!/usr/bin/env python3
# TLS lab: stand-ins for the real web sites SEED's handout visits. Three HTTPS
# servers in one process, each on its own address and with its own certificate:
# www.example.com, www.example.org, and www.example.net (which has a login form).
# Every request is logged to stdout as "CLIENT-IP SITE-NAME METHOD PATH".
import ssl
import sys
from html import escape
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import parse_qs

DIR = sys.argv[1] if len(sys.argv) > 1 else "/srv/tls-sites"
SITES = [
    ("www.example.com", "10.8.0.11", "com"),
    ("www.example.org", "10.8.0.12", "org"),
    ("www.example.net", "10.8.0.13", "net"),
]

# A 1x1 PNG, for Task 1.d's image.
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489"
    "0000000d4944415478da63f8cfc0f01f0005000201a5f645400000000049454e44ae426082"
)

PAGES = {
    "www.example.com": "<h1>Example Domain</h1><p>This domain is for use in illustrative examples in documents.</p>"
    '<p><img src="/logo.png" alt="logo"></p>',
    "www.example.org": "<h1>Example Domain (org)</h1><p>This is the organisation's site. It has no login.</p>",
}

LOGIN = (
    "<h1>Example Net: log in</h1>"
    '<form method="POST" action="/login">'
    'User name: <input name="username"><br>'
    'Password: <input type="password" name="password"><br>'
    '<input type="submit" value="Log in"></form>'
)


def page(body):
    return ("<!DOCTYPE html><html><body>" + body + "</body></html>").encode()


def make_handler(name):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.0"
        server_version = "ExampleSite"

        def setup(self):
            # The TLS handshake happens here, in this connection's own thread, so a client that
            # connects and waits (SEED's handshake.py does) never blocks another client.
            self.request = self.server.tls.wrap_socket(self.request, server_side=True)
            super().setup()

        def log_message(self, fmt, *args):
            pass

        def send(self, code, ctype, body):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def note(self):
            print(f"{self.client_address[0]} {name} {self.command} {self.path.split('?')[0]}", flush=True)

        def do_GET(self):
            self.note()
            path = self.path.split("?")[0]
            if path == "/logo.png":
                self.send(200, "image/png", PNG)
            elif path == "/" and name == "www.example.net":
                self.send(200, "text/html", page(LOGIN))
            elif path == "/":
                self.send(200, "text/html", page(PAGES[name]))
            else:
                self.send(404, "text/html", page("<h1>Not found</h1>"))

        def do_POST(self):
            self.note()
            n = min(int(self.headers.get("Content-Length") or 0), 4096)
            form = parse_qs(self.rfile.read(n).decode("utf-8", "replace"))
            if name == "www.example.net" and self.path.split("?")[0] == "/login":
                user = escape(form.get("username", [""])[0])
                self.send(200, "text/html", page(f"<h1>Welcome, {user}</h1><p>You are logged in.</p>"))
            else:
                self.send(404, "text/html", page("<h1>Not found</h1>"))

        def finish(self):
            try:
                super().finish()
                self.request = self.request.unwrap()
            except OSError:
                pass

    return Handler


class Site(ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, request, client_address):
        pass  # a client that gives up in the handshake is not news


def main():
    servers = []
    for name, addr, tag in SITES:
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(f"{DIR}/{tag}.crt", f"{DIR}/{tag}.key")
        srv = Site((addr, 443), make_handler(name))
        srv.tls = ctx
        servers.append(srv)
    for srv in servers[1:]:
        Thread(target=srv.serve_forever, daemon=True).start()
    servers[0].serve_forever()


main()
