#!/usr/bin/env python3
# WebSeed: holds each DNS answer from example.com's stand-in server back for a fixed delay.
#
# SEED's lab slows the router's outgoing traffic with `tc qdisc ... netem delay 100ms`, so that a Scapy
# spoofer, which is slow in a container, still beats the real answer. This kernel has no netem, so the
# delay is here instead: the relay listens on example.com's server address, passes each query to
# the real named behind it, and sends the answer back once DELAY_MS have passed since the query arrived.
# Each query is handled in its own thread, so queries in flight at the same time are all delayed
# by the same amount.
#
# usage: relay.py LISTEN_ADDR BACKEND_ADDR DELAY_MS   (UDP port 53 on both)
import socket
import sys
import threading
import time

listen_addr, backend_addr, delay_ms = sys.argv[1], sys.argv[2], int(sys.argv[3])

front = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
front.bind((listen_addr, 53))


def handle(query, client, t0):
    back = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    back.settimeout(2)
    try:
        back.sendto(query, (backend_addr, 53))
        answer, _ = back.recvfrom(65535)
    except OSError:
        return
    finally:
        back.close()
    wait = t0 + delay_ms / 1000 - time.monotonic()
    if wait > 0:
        time.sleep(wait)
    front.sendto(answer, client)


while True:
    data, addr = front.recvfrom(65535)
    threading.Thread(target=handle, args=(data, addr, time.monotonic()), daemon=True).start()
