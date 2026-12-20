# Starts SEED's Flask app (the student's copy, from the current directory)
# unchanged, and adds one hook that logs every request for Check 03.
# Run from /home/seed/lab/image_flask/app, as root, by setup.sh and restart-server.
import html
import os
import sys

sys.path.insert(0, os.getcwd())

from flask import request
from www import create_app  # SEED's app, the student's copy

LOG = "/var/log/seed/hashlen-requests.log"
SECRET = os.path.join(os.getcwd(), "LabHome", "secret.txt")

app = create_app()


def _has_secret(body):
    """True when the response is SEED's page for a valid MAC and its "File Content"
    section holds every line of LabHome/secret.txt. Error replies that echo the
    uid have a prefix before the page, so they never start with the doctype."""
    marker = "<h3>File Content</h3>"
    if not body.startswith("<!DOCTYPE html>") or marker not in body:
        return False
    body = body.split(marker, 1)[1]
    try:
        with open(SECRET, encoding="utf-8", errors="replace") as f:
            lines = [ln.strip() for ln in f if ln.strip()]
    except OSError:
        return False
    return bool(lines) and all(ln in body or html.escape(ln) in body for ln in lines)


@app.after_request
def log_request(resp):
    try:
        # The raw query string, as it came on the wire: bytes above 0x7f and
        # control characters in it are written as \xNN.
        raw = bytes(request.environ.get("QUERY_STRING", ""), "latin-1", "replace")
        query = raw.decode("latin-1").encode("unicode_escape").decode("ascii")
        body = resp.get_data(as_text=True) if not resp.direct_passthrough else ""
        line = "{}\t{}\t{}\n".format(resp.status_code, int(_has_secret(body)), query)
        fd = os.open(LOG, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
        try:
            os.write(fd, line.encode("ascii"))
        finally:
            os.close(fd)
    except Exception as e:  # logging must never break the student's server
        print("hashlen log failed:", e, file=sys.stderr)
    return resp


if __name__ == "__main__":
    app.run(host="10.9.0.80", port=80, threaded=True, use_reloader=False)
