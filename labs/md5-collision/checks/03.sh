#!/bin/bash
# Passes when two different ELF executables under ~/lab (up to 3 folders deep)
# have the same MD5 hash, and running them as seed (5 s each, no input) prints
# different output. The programs are run from a temporary copy, never as root.
exec python3 - <<'PY'
import hashlib, os, pwd, shutil, subprocess, sys, tempfile, time

LAB = "/home/seed/lab"
MAX_DEPTH = 3
RUN_S = 5
DEADLINE = time.monotonic() + 24
MAX_PER_GROUP = 4

seed = pwd.getpwnam("seed")
groups = {}  # md5 -> {sha256: path}
for d, dirs, files in os.walk(LAB):
    depth = os.path.relpath(d, LAB).count(os.sep) + (0 if d == LAB else 1)
    if depth >= MAX_DEPTH:
        dirs[:] = []
    for f in files:
        p = os.path.join(d, f)
        if os.path.islink(p) or not os.path.isfile(p):
            continue
        try:
            data = open(p, "rb").read()
        except OSError:
            continue
        if data[:4] != b"\x7fELF":
            continue
        groups.setdefault(hashlib.md5(data).hexdigest(), {}).setdefault(hashlib.sha256(data).hexdigest(), p)

pairs = [list(g.values())[:MAX_PER_GROUP] for g in groups.values() if len(g) >= 2]
if not pairs:
    print("No two different executables (ELF files) in ~/lab have the same MD5 hash yet.")
    sys.exit(1)

tmp = tempfile.mkdtemp(prefix="md5chk.", dir="/tmp")
os.chown(tmp, seed.pw_uid, seed.pw_gid)
os.chmod(tmp, 0o700)

def demote():
    os.setgroups([])
    os.setgid(seed.pw_gid)
    os.setuid(seed.pw_uid)

def run(i, path):
    dst = os.path.join(tmp, "p%d" % i)
    shutil.copyfile(path, dst)
    os.chown(dst, seed.pw_uid, seed.pw_gid)
    os.chmod(dst, 0o700)
    left = DEADLINE - time.monotonic()
    if left <= 0:
        return None
    env = {"PATH": "/usr/bin:/bin", "HOME": tmp, "LANG": "C"}
    try:
        r = subprocess.run([dst], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                           cwd=tmp, env=env, preexec_fn=demote, timeout=min(RUN_S, left))
        return r.stdout[:1 << 20]
    except subprocess.TimeoutExpired as e:
        return ("timeout", e.stdout[:1 << 20] if e.stdout else b"")
    except OSError:
        return None

ok = False
n = 0
try:
    for paths in pairs:
        outs = []
        for p in paths:
            n += 1
            o = run(n, p)
            if o is not None and not isinstance(o, tuple):
                outs.append(o)
        if len(set(outs)) >= 2:
            ok = True
            break
finally:
    subprocess.run(["pkill", "-9", "-u", str(seed.pw_uid), "-f", tmp], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.rmtree(tmp, ignore_errors=True)

if ok:
    print("Found two executables with the same MD5 hash that print different output.")
    sys.exit(0)
print("Found executables with the same MD5 hash, but running them (as seed, 5 seconds each, no input)")
print("does not print different output.")
sys.exit(1)
PY
