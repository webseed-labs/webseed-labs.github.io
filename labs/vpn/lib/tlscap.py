#!/usr/bin/env python3
"""Judge a capture of the VPN tunnel's packets (Check 03).

usage: tlscap.py PCAP PATTERN_HEX MIN_APP_BYTES

PCAP holds all IP packets seen on seednet while client pinged
192.168.60.5 with a random pad PATTERN (16 bytes, hex) and a random size. Exit 0 and a one-line
summary if what crossed is TLS; otherwise exit 1 and a hint of at most a few lines.

It passes only if
  - every packet between the two machines is TCP, and no ICMP echo crosses seednet at all,
  - every direction of every TCP connection that carries data parses, from some start, as a chain of
    TLS records (type 20 to 23, version 3.1 to 3.4, plausible length), whether or not the capture
    caught the handshake (the tunnel has been up before the Check starts),
  - both directions carry TLS records, and together at least MIN_APP_BYTES of application data,
  - the pad pattern and the private address 192.168.60.5 appear in no packet on seednet, whoever sent it, and
  - the bytes of the application data records are not skewed: almost every byte value occurs.
Records that carry the inner packets in the clear, or with a fixed XOR, fail the last three.
"""
import struct
import sys

CLIENT = bytes([10, 9, 0, 5])
SERVER = bytes([10, 9, 0, 11])
INNER = bytes([192, 168, 60, 5])


def dotted(a):
    return ".".join(str(b) for b in a)


def packets(path):
    with open(path, "rb") as f:
        data = f.read()
    if len(data) < 24:
        return
    magic = data[:4]
    if magic in (b"\xd4\xc3\xb2\xa1", b"\x4d\x3c\xb2\xa1"):
        end = "<"
    elif magic in (b"\xa1\xb2\xc3\xd4", b"\xa1\xb2\x3c\x4d"):
        end = ">"
    else:
        return
    link = struct.unpack(end + "I", data[20:24])[0]
    pos = 24
    while pos + 16 <= len(data):
        caplen = struct.unpack(end + "I", data[pos + 8 : pos + 12])[0]
        pkt = data[pos + 16 : pos + 16 + caplen]
        pos += 16 + caplen
        if link == 1:  # Ethernet
            if len(pkt) < 14:
                continue
            etype = struct.unpack(">H", pkt[12:14])[0]
            off = 14
            while etype in (0x8100, 0x88A8) and len(pkt) >= off + 4:
                etype = struct.unpack(">H", pkt[off + 2 : off + 4])[0]
                off += 4
            if etype != 0x0800:
                continue
            pkt = pkt[off:]
        elif link == 101:  # raw IP
            pass
        else:
            continue
        if len(pkt) < 20 or pkt[0] >> 4 != 4:
            continue
        ihl = (pkt[0] & 15) * 4
        total = struct.unpack(">H", pkt[2:4])[0]
        yield pkt[9], pkt[12:16], pkt[16:20], pkt[ihl : min(total, len(pkt))], pkt


def record_chain(buf, start):
    """Records of buf from start, as (type, body) pairs, or None if it stops being TLS. A last record
    cut off by the end of the capture is allowed."""
    recs = []
    i = start
    while i < len(buf):
        if len(buf) - i < 5:
            break
        typ, major, minor, length = buf[i], buf[i + 1], buf[i + 2], struct.unpack(">H", buf[i + 3 : i + 5])[0]
        if typ not in (20, 21, 22, 23) or major != 3 or minor not in (1, 2, 3, 4) or length == 0 or length > 16384 + 256:
            return None
        if i + 5 + length > len(buf):
            break
        recs.append((typ, buf[i + 5 : i + 5 + length]))
        i += 5 + length
    return recs if recs else None


def main():
    path, pattern_hex, min_app = sys.argv[1], sys.argv[2], int(sys.argv[3])
    pattern = bytes.fromhex(pattern_hex)
    flows = {}  # (src, sport, dst, dport) -> {seq: payload}
    count = 0
    for proto, src, dst, payload, whole in packets(path):
        if proto == 1 and len(payload) > 0 and payload[0] in (0, 8):
            print("An ICMP echo packet crossed seednet (from %s to %s) while client pinged 192.168.60.5; the ping must travel inside the tunnel." % (dotted(src), dotted(dst)))
            return 1
        if {src, dst} == {CLIENT, SERVER} and proto != 6:
            name = {1: "ICMP", 17: "UDP"}.get(proto, "IP protocol %d" % proto)
            print("Between 10.9.0.5 and 10.9.0.11 on seednet there is %s traffic, not only a TLS connection over TCP." % name)
            return 1
        # Whatever else is on seednet, from any address: the ping's pad and the inner address must not be in it.
        if pattern in whole:
            print("The data the ping carried is visible in a packet on seednet (from %s to %s), so the traffic is not encrypted." % (dotted(src), dotted(dst)))
            return 1
        if INNER in whole:
            print("The address 192.168.60.5 is visible in a packet on seednet (from %s to %s), so the traffic is not encrypted." % (dotted(src), dotted(dst)))
            return 1
        if {src, dst} != {CLIENT, SERVER}:
            continue
        count += 1
        if len(payload) < 20:
            continue
        sport, dport, seq = struct.unpack(">HHI", payload[:8])
        doff = (payload[12] >> 4) * 4
        body = payload[doff:]
        if body:
            flows.setdefault((src, sport, dst, dport), {})[seq] = body
    if count == 0:
        print("No packets between 10.9.0.5 and 10.9.0.11 appeared on seednet while client pinged 192.168.60.5.")
        return 1
    streams = []  # (source address, bytes): a run of contiguous data of one direction of a connection
    for (src, _sport, _dst, _dport), segs in flows.items():
        run = b""
        nxt = None
        for seq in sorted(segs):
            data = segs[seq]
            if nxt is None or seq == nxt:
                run += data
            elif seq < nxt and seq + len(data) > nxt:
                run += data[nxt - seq :]
            elif seq > nxt:
                streams.append((src, run))
                run = data
            else:
                continue
            nxt = seq + len(data)
        streams.append((src, run))
    streams = [(src, s) for src, s in streams if len(s) >= 5]
    if not streams:
        print("The tunnel's TCP connection carried no data while client pinged 192.168.60.5.")
        return 1
    for _src, s in streams:
        if pattern in s:
            print("The data the ping carried is visible in the packets between 10.9.0.5 and 10.9.0.11, so the tunnel's traffic is not encrypted.")
            return 1
        if INNER in s:
            print("The address 192.168.60.5 is visible in the packets between 10.9.0.5 and 10.9.0.11, so the tunnel's traffic is not encrypted.")
            return 1
    app = b""
    sides = set()
    for src, s in streams:
        recs = None
        for start in range(0, min(len(s), 4000)):
            recs = record_chain(s, start)
            if recs:
                break
        if not recs:
            print("The data of the tunnel's TCP connection does not parse as TLS records (type, version 3.x, length).")
            return 1
        for typ, body in recs:
            if typ == 23:
                app += body
                sides.add(src)
    if len(sides) < 2:
        print("TLS application data crossed seednet in only one direction while client pinged 192.168.60.5; the request and the reply both need to.")
        return 1
    if len(app) < min_app:
        print("The tunnel carried only %d bytes of TLS application data while client pinged; expected at least %d." % (len(app), min_app))
        return 1
    if len(set(app)) < 235:
        print("The TLS application data looks neither random nor encrypted: only %d of 256 byte values occur in %d bytes." % (len(set(app)), len(app)))
        return 1
    print("TLS: %d bytes of application data in %d TCP streams" % (len(app), len(streams)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
